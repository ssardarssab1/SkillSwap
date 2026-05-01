const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Course = require('../models/Course');
const mongoose = require('mongoose');
const { protect } = require('../middleware/authMiddleware');
const path = require('path');
const fs = require('fs');
const { env } = require('../config/env');
const { profileImageUpload } = require('../config/profileMulter');

const getProfileImageDir = (userId) => path.join(env.uploadsDir, 'profile-images', String(userId));

const findLatestProfileImage = (userId) => {
  const dir = getProfileImageDir(userId);
  if (!fs.existsSync(dir)) return null;

  const candidates = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith('profile.') || name === 'profile');

  if (candidates.length === 0) return null;

  const withStats = candidates
    .map((name) => {
      const full = path.join(dir, name);
      try {
        return { name, full, mtimeMs: fs.statSync(full).mtimeMs };
      } catch (_e) {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return withStats[0]?.full || null;
};

const safeCleanupOtherProfileImages = (userId, keepFilePath) => {
  const dir = getProfileImageDir(userId);
  if (!fs.existsSync(dir)) return;
  const keepResolved = keepFilePath ? path.resolve(keepFilePath) : '';

  for (const name of fs.readdirSync(dir)) {
    if (!(name.startsWith('profile.') || name === 'profile')) continue;
    const full = path.join(dir, name);
    try {
      if (keepResolved && path.resolve(full) === keepResolved) continue;
      fs.unlinkSync(full);
    } catch (_e) {
      // best-effort cleanup
    }
  }
};

// GET current user's profile (protected)
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('name email role expertise bio profileImage experience');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(user);
  } catch (err) {
    console.error('GET /api/users/profile error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Update mentor profile fields (protected)
router.put('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.role !== 'mentor') {
      return res.status(403).json({ message: 'Only mentors can update mentor profiles' });
    }

    const bio = typeof req.body?.bio === 'string' ? req.body.bio : undefined;
    const profileImage = typeof req.body?.profileImage === 'string' ? req.body.profileImage : undefined;
    const experience = typeof req.body?.experience === 'string' ? req.body.experience : undefined;

    if (bio !== undefined) user.bio = bio;
    if (profileImage !== undefined) user.profileImage = profileImage;
    if (experience !== undefined) user.experience = experience;

    await user.save();

    const updated = await User.findById(user._id).select('name email role expertise bio profileImage experience');
    return res.json(updated);
  } catch (err) {
    console.error('PUT /api/users/profile error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Upload mentor profile image (protected)
router.post('/profile/image', protect, profileImageUpload.single('image'), async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.role !== 'mentor') {
      return res.status(403).json({ message: 'Only mentors can upload mentor profile images' });
    }

    if (!req.file?.path) {
      return res.status(400).json({ message: 'No image uploaded' });
    }

    safeCleanupOtherProfileImages(user._id, req.file.path);

    user.profileImage = `/api/users/profile-image/${user._id}`;
    await user.save();

    const updated = await User.findById(user._id).select('name email role expertise bio profileImage experience');
    return res.json(updated);
  } catch (err) {
    console.error('POST /api/users/profile/image error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Public: serve a mentor's profile image
router.get('/profile-image/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findById(id).select('role');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role !== 'mentor') return res.status(404).json({ message: 'Image not found' });

    const filePath = findLatestProfileImage(id);
    if (!filePath) return res.status(404).json({ message: 'Image not found' });

    return res.sendFile(path.resolve(filePath));
  } catch (err) {
    console.error('GET /api/users/profile-image/:id error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET all mentors (public)
// Returns: name, expertise, bio, profileImage, experience, courseCount
router.get('/mentors', async (_req, res) => {
  try {
    const mentors = await User.aggregate([
      { $match: { role: 'mentor' } },
      {
        $lookup: {
          from: 'courses',
          localField: '_id',
          foreignField: 'createdBy',
          as: 'courses'
        }
      },
      { $addFields: { courseCount: { $size: '$courses' } } },
      {
        $project: {
          name: 1,
          expertise: 1,
          bio: 1,
          profileImage: 1,
          experience: 1,
          courseCount: 1
        }
      },
      { $sort: { courseCount: -1, name: 1 } }
    ]);

    res.json(mentors);
  } catch (err) {
    console.error('GET /api/users/mentors error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET mentor profile + courses (public)
router.get('/mentor/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid mentor id' });
    }

    const mentor = await User.findOne({ _id: id, role: 'mentor' })
      .select('name expertise bio profileImage experience');

    if (!mentor) {
      return res.status(404).json({ message: 'Mentor not found' });
    }

    const courses = await Course.find({ createdBy: mentor._id })
      .sort({ createdAt: -1 })
      .select('title description category level price thumbnail createdAt updatedAt createdBy')
      .populate('createdBy', 'name');

    const mappedCourses = courses.map((course) => {
      const obj = course.toObject({ virtuals: false });
      return {
        ...obj,
        thumbnailUrl: obj.thumbnail ? `/api/courses/${obj._id}/thumbnail` : ''
      };
    });

    return res.json({
      mentor,
      courses: mappedCourses
    });
  } catch (err) {
    console.error('GET /api/users/mentor/:id error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET all students
router.get('/students', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }
    const students = await User.find({ role: 'student' }).select('-password');
    res.json(students);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
