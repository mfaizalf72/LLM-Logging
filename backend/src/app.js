const express = require('express');
const cors = require('cors');
const requestLogger = require('./middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Existing Routes
const conversationsRouter = require('./routes/conversations');
const chatRouter = require('./routes/chat');
const ingestRouter = require('./routes/ingest');
const metricsRouter = require('./routes/metrics');

// New Auth Route
const authRouter = require('./routes/authRoutes');
const documentRouter = require('./routes/documentRoutes');
const ragRouter = require('./routes/ragRoutes');

function createApp() {
  const app = express();

  // CORS
  app.use(
    cors({
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true,
    })
  );

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logging
  app.use(requestLogger);

  // Health check
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    });
  });

  // API routes
  app.use('/api/auth', authRouter);

  app.use('/api/conversations', conversationsRouter);
  app.use('/api/messages', require('./routes/messages'));
  app.use('/api/chat', chatRouter);
  app.use('/api/ingest', ingestRouter);
  app.use('/api/logs', require('./routes/logs'));
  app.use('/api/metrics', metricsRouter);

  app.use('/api/documents', documentRouter);
  app.use('/api/rag', ragRouter);

  // 404 + error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;