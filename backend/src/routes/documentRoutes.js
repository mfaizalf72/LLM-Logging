const express = require('express');
const { upload, uploadDocument } = require('../upload');
const { requireAuth } = require('../auth');

const router = express.Router();

router.post('/upload', requireAuth, upload.single('file'), uploadDocument);

module.exports = router;