const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  authorizeProjectFileAccess,
  findProjectFileById
} = require('../services/fileAccessService');

const router = express.Router();

router.get('/:fileId', protect, async (req, res) => {
  try {
    const { fileId } = req.params;
    const { project, file, absolutePath } = await findProjectFileById(fileId);

    authorizeProjectFileAccess(project, req.user);

    const inline = req.query.mode === 'inline';

    console.log('[files] request received', {
      fileId,
      projectId: project._id.toString(),
      userId: req.user.id,
      mode: inline ? 'inline' : 'download'
    });
    console.log('[files] resolved path', {
      fileId,
      absolutePath
    });

    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${file.fileName || 'download'}"`
    );
    res.setHeader('Content-Type', file.fileType || 'application/octet-stream');

    return res.sendFile(absolutePath, (err) => {
      if (!err) return;

      console.error('[files] sendFile failed', {
        fileId,
        projectId: project._id.toString(),
        userId: req.user.id,
        absolutePath,
        message: err.message
      });

      if (res.headersSent) {
        return;
      }

      res.status(err.statusCode || 500).json({
        message: 'File download failed'
      });
    });
  } catch (error) {
    console.error('[files] request failed', {
      fileId: req.params.fileId,
      message: error.message
    });
    return res.status(error.status || 500).json({
      message: error.status ? error.message : 'Server error'
    });
  }
});

module.exports = router;
