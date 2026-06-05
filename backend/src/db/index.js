const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

let db = null;
let dbPath = null;
let saveTimer = null;

function saveDb() {
  if (!db || !dbPath) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const data = db.export();
      fs.writeFileSync(dbPath, Buffer.from(data));
    } catch (err) {
      logger.error(`Failed to persist database: ${err.message}`);
    }
  }, 150);
}

function wrapDb() {
  return {
    prepare: (sql) => {
      const writeOps = /^\s*(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)/i;
      const isWrite = writeOps.test(sql);
      const stmt = db.prepare(sql);
      return {
        run: (...params) => {
          const flat = params.flat();
          try { stmt.run(flat); } finally { stmt.reset(); }
          if (isWrite) saveDb();
          return { changes: db.getRowsModified() };
        },
        get: (...params) => {
          const flat = params.flat();
          stmt.bind(flat);
          const found = stmt.step();
          const result = found ? stmt.getAsObject() : undefined;
          stmt.reset();
          return result;
        },
        all: (...params) => {
          const flat = params.flat();
          const results = [];
          stmt.bind(flat);
          while (stmt.step()) results.push(stmt.getAsObject());
          stmt.reset();
          return results;
        },
      };
    },
    close: () => { saveDb(); db.close(); db = null; },
  };
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return wrapDb();
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'New Conversation',
  status TEXT NOT NULL DEFAULT 'active',
  provider TEXT,
  model TEXT,
  message_count INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inference_logs (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  conversation_id TEXT,
  message_id TEXT,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  total_tokens INTEGER,
  input_preview TEXT,
  output_preview TEXT,
  error_message TEXT,
  error_code TEXT,
  pii_redacted INTEGER NOT NULL DEFAULT 0,
  metadata TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS provider_configs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  config TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_request_id ON inference_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_logs_conv ON inference_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_logs_created ON inference_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_logs_provider ON inference_logs(provider);
CREATE INDEX IF NOT EXISTS idx_logs_status ON inference_logs(status);
CREATE INDEX IF NOT EXISTS idx_conv_status ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conv_created ON conversations(created_at);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  source_type TEXT NOT NULL,
  department TEXT NOT NULL,
  allowed_roles TEXT NOT NULL,
  sensitivity_level TEXT DEFAULT 'internal',
  uploaded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  department TEXT NOT NULL,
  allowed_roles TEXT NOT NULL,
  source_title TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_role TEXT NOT NULL,
  query TEXT NOT NULL,
  response TEXT NOT NULL,
  accessed_sources TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_department ON documents(department);
CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_department ON document_chunks(department);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;

async function initDb() {
  const rawPath = process.env.DATABASE_PATH || './data/llm_logger.db';
  dbPath = path.resolve(rawPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  logger.info(`Initializing database at: ${dbPath}`);
  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    db = new SQL.Database(fs.readFileSync(dbPath));
    logger.info('Loaded existing database');
  } else {
    db = new SQL.Database();
    logger.info('Created new database');
  }

  db.run('PRAGMA foreign_keys=ON;');

  // Run schema
  const statements = SCHEMA.split(';').map(s => s.trim()).filter(s => s.length > 0);
  for (const stmt of statements) {
    try { db.run(stmt + ';'); } catch (err) {
      if (!err.message.includes('already exists')) logger.warn(`Schema: ${err.message.substring(0,80)}`);
    }
  }

  runMigrations();

  seedProviderConfigs();
  seedDemoUsers();
  saveDb();
  logger.info('Database initialized successfully');
}

function seedDemoUsers() {
  try {
    const { v4: uuidv4 } = require('uuid');
    const now = new Date().toISOString();

    const users = [
      ['Admin User', 'admin@company.com', 'admin123', 'admin'],
      ['Finance User', 'finance@company.com', 'finance123', 'finance'],
      ['HR User', 'hr@company.com', 'hr123', 'hr'],
      ['Engineering User', 'engineering@company.com', 'eng123', 'engineering'],
      ['Employee User', 'employee@company.com', 'employee123', 'employee'],
    ];

    for (const [name, email, password, role] of users) {
      const stmt = db.prepare('SELECT id FROM users WHERE email = ?');
      stmt.bind([email]);
      const exists = stmt.step();
      stmt.free();

      if (!exists) {
        db.run(
          'INSERT INTO users VALUES (?,?,?,?,?,?)',
          [uuidv4(), name, email, password, role, now]
        );
      }
    }
  } catch (err) {
    logger.warn(`User seed: ${err.message}`);
  }
}

function runMigrations() {
  try {
    db.run('ALTER TABLE inference_logs ADD COLUMN pii_redacted INTEGER NOT NULL DEFAULT 0;');
  } catch (err) {
    if (!err.message.includes('duplicate column name')) {
      logger.warn(`Migration: ${err.message.substring(0, 80)}`);
    }
  }
}

function seedProviderConfigs() {
  try {
    const { v4: uuidv4 } = require('uuid');
    const now = new Date().toISOString();
    const configs = [
      ['mock', 'mock-llm'],
      ['anthropic', 'claude-haiku-4-5-20251001'],
      ['openai', 'gpt-4.1-mini'],
    ];

    for (const [provider, model] of configs) {
      const stmt = db.prepare('SELECT id FROM provider_configs WHERE provider = ?');
      stmt.bind([provider]);
      const exists = stmt.step();
      stmt.free();
      if (!exists) {
        db.run('INSERT INTO provider_configs VALUES (?,?,?,1,NULL,?,?)', [uuidv4(), provider, model, now, now]);
      }
    }
  } catch (err) { logger.warn(`Seed: ${err.message}`); }
}

function closeDb() {
  if (db) {
    clearTimeout(saveTimer);
    try {
      const data = db.export();
      if (dbPath) fs.writeFileSync(dbPath, Buffer.from(data));
    } catch(e) {}
    db.close(); db = null;
    logger.info('Database closed');
  }
}

module.exports = { initDb, getDb, closeDb };
