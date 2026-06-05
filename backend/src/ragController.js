const { v4: uuidv4 } = require('uuid');
const { getDb } = require('./db');
const { searchAuthorizedChunks } = require('./retriever');

function buildAnswer(question, chunks) {
  if (!chunks || chunks.length === 0) {
    return {
      answer: 'I do not have enough authorized information to answer this question.',
      citations: []
    };
  }

  const context = chunks.map(chunk => chunk.chunk_text).join('\n\n');

  const answer = `Based on the authorized company documents, here is the relevant information:\n\n${context}`;

  const citations = [...new Set(chunks.map(chunk => chunk.source_title))];

  return {
    answer,
    citations
  };
}

function ragChat(req, res) {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({
        error: 'Question is required'
      });
    }

    const user = req.user;
    const db = getDb();

    const chunks = searchAuthorizedChunks(question, user.role);
    const result = buildAnswer(question, chunks);

    db.prepare(`
      INSERT INTO audit_logs
      (id, user_id, user_role, query, response, accessed_sources, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      user.id,
      user.role,
      question,
      result.answer,
      JSON.stringify(result.citations),
      new Date().toISOString()
    );

    return res.json({
      question,
      user: {
        name: user.name,
        role: user.role
      },
      answer: result.answer,
      citations: result.citations,
      retrievedChunks: chunks.length
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message
    });
  }
}

function getAuditLogs(req, res) {
  try {
    const db = getDb();

    const logs = db.prepare(`
      SELECT *
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT 50
    `).all();

    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({
      error: err.message
    });
  }
}

module.exports = {
  ragChat,
  getAuditLogs
};