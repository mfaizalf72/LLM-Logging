const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const logger = require('../utils/logger');

// Maximum messages to retain in context window
const CONTEXT_WINDOW = 10;

/**
 * Creates a new conversation.
 */
function createConversation({ title, provider, model } = {}) {
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO conversations (id, title, provider, model, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'active', ?, ?)
  `).run(
    id,
    title || 'New Conversation',
    provider || process.env.DEFAULT_PROVIDER || 'mock',
    model || process.env.DEFAULT_MODEL || 'mock-llm',
    now,
    now
  );

  return getConversationById(id);
}

/**
 * Gets all conversations ordered by updated_at desc.
 */
function getAllConversations({ limit = 50, offset = 0 } = {}) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT 
      c.*,
      COUNT(m.id) as message_count
    FROM conversations c
    LEFT JOIN messages m ON m.conversation_id = c.id
    GROUP BY c.id
    ORDER BY c.updated_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  return rows;
}

/**
 * Gets a single conversation by ID with its messages.
 */
function getConversationById(id) {
  const db = getDb();
  const conversation = db.prepare(`
    SELECT c.*, COUNT(m.id) as message_count
    FROM conversations c
    LEFT JOIN messages m ON m.conversation_id = c.id
    WHERE c.id = ?
    GROUP BY c.id
  `).get(id);

  if (!conversation) return null;

  const messages = db.prepare(`
    SELECT * FROM messages 
    WHERE conversation_id = ? 
    ORDER BY created_at ASC
  `).all(id);

  return { ...conversation, messages };
}

/**
 * Adds a message to a conversation.
 */
function addMessage({ conversationId, role, content }) {
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO messages (id, conversation_id, role, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, conversationId, role, content, now);

  // Update conversation updated_at and message_count
  db.prepare(`
    UPDATE conversations 
    SET updated_at = ?, message_count = (
      SELECT COUNT(*) FROM messages WHERE conversation_id = ?
    )
    WHERE id = ?
  `).run(now, conversationId, conversationId);

  return db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
}

function refreshConversationMessageCount(conversationId) {
  const db = getDb();
  db.prepare(`
    UPDATE conversations
    SET message_count = (
      SELECT COUNT(*) FROM messages WHERE conversation_id = ?
    ), updated_at = ?
    WHERE id = ?
  `).run(conversationId, new Date().toISOString(), conversationId);
}

/**
 * Deletes a single message and refreshes the parent conversation count.
 */
function deleteMessage(messageId) {
  const db = getDb();
  const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
  if (!message) return null;

  db.prepare('UPDATE inference_logs SET message_id = NULL WHERE message_id = ?').run(messageId);
  const result = db.prepare('DELETE FROM messages WHERE id = ?').run(messageId);
  if (result.changes === 0) return null;

  refreshConversationMessageCount(message.conversation_id);

  return {
    id: messageId,
    conversationId: message.conversation_id,
    deleted: true,
  };
}

/**
 * Gets the last N messages for building LLM context.
 */
function getContextMessages(conversationId, limit = CONTEXT_WINDOW) {
  const db = getDb();
  const messages = db.prepare(`
    SELECT role, content FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at DESC
    LIMIT ?
  `).all(conversationId, limit);

  // Return in chronological order (oldest first)
  return messages.reverse();
}

/**
 * Cancels a conversation.
 */
function cancelConversation(id) {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = getConversationById(id);
  if (!existing) return null;
  if (existing.status === 'cancelled') return existing;

  const result = db.prepare(`
    UPDATE conversations 
    SET status = 'cancelled', updated_at = ?
    WHERE id = ? AND status = 'active'
  `).run(now, id);

  if (result.changes === 0) return getConversationById(id);
  return getConversationById(id);
}

/**
 * Archives/deletes a conversation.
 */
function archiveConversation(id) {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE conversations SET status = 'archived', updated_at = ? WHERE id = ?
  `).run(now, id);
  return getConversationById(id);
}

/**
 * Resumes a cancelled conversation. Archived conversations must be unarchived first.
 */
function resumeConversation(id) {
  const db = getDb();
  const existing = getConversationById(id);
  if (!existing) return null;
  if (existing.status === 'archived') {
    throw Object.assign(new Error('Archived conversations must be unarchived first'), { statusCode: 400 });
  }
  if (existing.status === 'active') return existing;

  db.prepare(`
    UPDATE conversations SET status = 'active', updated_at = ? WHERE id = ?
  `).run(new Date().toISOString(), id);
  return getConversationById(id);
}

/**
 * Restores an archived conversation to active. Active/cancelled conversations are returned unchanged.
 */
function unarchiveConversation(id) {
  const db = getDb();
  const existing = getConversationById(id);
  if (!existing) return null;
  if (existing.status !== 'archived') return existing;

  db.prepare(`
    UPDATE conversations SET status = 'active', updated_at = ? WHERE id = ?
  `).run(new Date().toISOString(), id);
  return getConversationById(id);
}

/**
 * Permanently deletes a conversation and its messages.
 * Inference logs are retained for dashboard integrity and detached from the conversation.
 */
function deleteConversation(id) {
  const db = getDb();
  const existing = getConversationById(id);
  if (!existing) return null;

  db.prepare('UPDATE inference_logs SET conversation_id = NULL, message_id = NULL WHERE conversation_id = ?').run(id);
  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
  const result = db.prepare('DELETE FROM conversations WHERE id = ?').run(id);

  if (result.changes === 0) return null;

  return {
    id,
    deleted: true,
  };
}

/**
 * Updates conversation title (auto-titled from first message).
 */
function updateConversationTitle(id, title) {
  const db = getDb();
  db.prepare(`UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?`)
    .run(title, new Date().toISOString(), id);
}

module.exports = {
  createConversation,
  getAllConversations,
  getConversationById,
  addMessage,
  deleteMessage,
  getContextMessages,
  cancelConversation,
  archiveConversation,
  resumeConversation,
  unarchiveConversation,
  deleteConversation,
  updateConversationTitle,
};
