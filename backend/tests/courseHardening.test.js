const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const Course = require('../models/Course');
const Message = require('../models/Message');
const User = require('../models/User');

const createUserWithToken = async (role, overrides = {}) => {
  const user = await User.create({
    name: overrides.name || `${role} user`,
    email: overrides.email || `${role}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@test.local`,
    password: overrides.password || 'password',
    role,
    expertise: overrides.expertise || []
  });

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);
  return { user, token };
};

describe('Course hardening', () => {
  test('buy updates an existing student payment entry instead of creating duplicates', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Secure Paid Course',
      description: 'Course payment dedupe',
      category: 'Security',
      level: 'Beginner',
      price: 2500,
      createdBy: mentor._id,
      payments: [
        { studentId: student._id, status: 'failed', transactionId: 'txn-1' },
        { studentId: student._id, status: 'failed', transactionId: 'txn-2' }
      ]
    });

    const res = await request(app)
      .post(`/api/courses/${course._id}/buy`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.paymentStatus).toBe('pending');

    const updatedCourse = await Course.findById(course._id).lean();
    const studentPayments = updatedCourse.payments.filter((entry) => String(entry.studentId) === String(student._id));
    expect(studentPayments).toHaveLength(1);
    expect(studentPayments[0].status).toBe('pending');
    expect(studentPayments[0].transactionId).toBeTruthy();
    expect(studentPayments[0].confirmedAt).toBeNull();
    expect(updatedCourse.enrolledStudents).toHaveLength(0);
    expect(updatedCourse.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userId: expect.anything(),
          message: 'New course payment received',
          type: 'payment'
        })
      ])
    );
  });

  test('mentor confirmation keeps a single payment and a single enrollment entry', async () => {
    const { user: mentor, token: mentorToken } = await createUserWithToken('mentor');
    const { user: student } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Mentor Confirmation Course',
      description: 'Enrollment hardening',
      category: 'Backend',
      level: 'Intermediate',
      price: 1800,
      createdBy: mentor._id,
      payments: [
        { studentId: student._id, status: 'paid', transactionId: 'paid-1' },
        { studentId: student._id, status: 'pending', transactionId: 'pending-1' }
      ],
      enrolledStudents: [{ studentId: student._id }, { studentId: student._id }]
    });

    const res = await request(app)
      .post(`/api/courses/${course._id}/confirm-payment`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ studentId: String(student._id) });

    expect(res.status).toBe(200);
    expect(res.body.paymentStatus).toBe('confirmed');

    const updatedCourse = await Course.findById(course._id).lean();
    const studentPayments = updatedCourse.payments.filter((entry) => String(entry.studentId) === String(student._id));
    const enrollments = updatedCourse.enrolledStudents.filter((entry) => String(entry.studentId || entry) === String(student._id));

    expect(studentPayments).toHaveLength(1);
    expect(studentPayments[0].status).toBe('confirmed');
    expect(studentPayments[0].confirmedAt).toBeTruthy();
    expect(enrollments).toHaveLength(1);
    expect(updatedCourse.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Your payment has been confirmed',
          type: 'payment'
        })
      ])
    );
  });

  test('student cannot enroll in a paid course until payment is confirmed', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Pending Payment Course',
      description: 'Enroll guard',
      category: 'Testing',
      level: 'Beginner',
      price: 1200,
      createdBy: mentor._id,
      payments: [{ studentId: student._id, status: 'pending', transactionId: 'pending-only' }]
    });

    const res = await request(app)
      .post(`/api/courses/${course._id}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Waiting for mentor approval');

    const updatedCourse = await Course.findById(course._id).lean();
    const enrollments = updatedCourse.enrolledStudents.filter((entry) => String(entry.studentId || entry) === String(student._id));
    expect(enrollments).toHaveLength(0);
  });

  test('mentor cannot confirm payment for a course they do not own', async () => {
    const { user: ownerMentor } = await createUserWithToken('mentor');
    const { user: otherMentor, token: otherMentorToken } = await createUserWithToken('mentor');
    const { user: student } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Mentor Ownership Guard',
      description: 'Ownership guard',
      category: 'Authorization',
      level: 'Advanced',
      price: 2200,
      createdBy: ownerMentor._id,
      payments: [{ studentId: student._id, status: 'pending', transactionId: 'mentor-check' }]
    });

    const res = await request(app)
      .post(`/api/courses/${course._id}/confirm-payment`)
      .set('Authorization', `Bearer ${otherMentorToken}`)
      .send({ studentId: String(student._id) });

    expect(res.status).toBe(403);
  });

  test('student cannot access course progress unless enrolled', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Content Access Guard',
      description: 'Learning access guard',
      category: 'Frontend',
      level: 'Beginner',
      price: 0,
      createdBy: mentor._id,
      lectures: [{ title: 'Intro', order: 1 }]
    });

    const res = await request(app)
      .get(`/api/courses/${course._id}/progress`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/please enroll/i);
  });

  test('student cannot access paid course progress until mentor confirms payment', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Paid Course Access Guard',
      description: 'Pending approval access guard',
      category: 'Frontend',
      level: 'Beginner',
      price: 1500,
      createdBy: mentor._id,
      lectures: [{ title: 'Intro', order: 1 }],
      payments: [{ studentId: student._id, status: 'pending', transactionId: 'txn-pending' }]
    });

    const res = await request(app)
      .get(`/api/courses/${course._id}/progress`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Waiting for mentor approval');
  });

  test('course private chat works for a paid student waiting for mentor approval', async () => {
    const { user: mentor } = await createUserWithToken('mentor');
    const { user: student, token: studentToken } = await createUserWithToken('student');

    const course = await Course.create({
      title: 'Pending Chat Course',
      description: 'Chat before confirmation',
      category: 'Messaging',
      level: 'Intermediate',
      price: 900,
      createdBy: mentor._id,
      payments: [{ studentId: student._id, status: 'pending', transactionId: 'chat-txn' }]
    });

    const res = await request(app)
      .post(`/api/messages/course/${course._id}/${mentor._id}/send`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ message: 'I have completed the payment.' });

    expect(res.status).toBe(200);
    expect(res.body.messages).toHaveLength(1);

    const savedChat = await Message.findOne({ courseId: course._id, chatType: 'private' }).lean();
    expect(savedChat).toBeTruthy();
    expect(savedChat.messages[0].message).toBe('I have completed the payment.');
  });
});
