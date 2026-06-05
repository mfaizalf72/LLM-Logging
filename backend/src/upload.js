const multer = require('multer');
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('./db');
const { chunkText } = require('./chunker');

const uploadDir = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

async function extractTextFromFile(filePath, mimetype) {
  const buffer = fs.readFileSync(filePath);

  if (mimetype === 'application/pdf') {
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (
    mimetype === 'text/plain' ||
    mimetype === 'text/csv' ||
    mimetype === 'application/json'
  ) {
    return buffer.toString('utf-8');
  }

  return buffer.toString('utf-8');
}

function getAllowedRolesForDepartment(department) {
  const map = {
    general: ['admin', 'hr', 'finance', 'engineering', 'compliance', 'employee'],
    hr: ['admin', 'hr'],
    finance: ['admin', 'finance'],
    engineering: ['admin', 'engineering'],
    compliance: ['admin', 'compliance'],
  };

  return map[department] || ['admin'];
}

async function uploadDocument(req, res) {
  try {
    const { title, department, sensitivity_level } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'File is required' });
    }

    if (!title || !department) {
      return res.status(400).json({
        error: 'Title and department are required',
      });
    }

    const db = getDb();
    const now = new Date().toISOString();

    const documentId = uuidv4();
    const filePath = req.file.path;
    const sourceType = req.file.mimetype;
    const allowedRoles = getAllowedRolesForDepartment(department);

    const text = await extractTextFromFile(filePath, req.file.mimetype);
    const chunks = chunkText(text);

    db.prepare(
      `INSERT INTO documents 
      (id, title, filename, source_type, department, allowed_roles, sensitivity_level, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      documentId,
      title,
      req.file.filename,
      sourceType,
      department,
      JSON.stringify(allowedRoles),
      sensitivity_level || 'internal',
      now
    );

    chunks.forEach((chunk, index) => {
      db.prepare(
        `INSERT INTO document_chunks
        (id, document_id, chunk_text, chunk_index, department, allowed_roles, source_title, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        uuidv4(),
        documentId,
        chunk,
        index,
        department,
        JSON.stringify(allowedRoles),
        title,
        now
      );
    });

    return res.status(201).json({
      message: 'Document uploaded and indexed successfully',
      document: {
        id: documentId,
        title,
        department,
        chunks: chunks.length,
        allowedRoles,
      },
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message,
    });
  }
}

module.exports = {
  upload,
  uploadDocument,
};