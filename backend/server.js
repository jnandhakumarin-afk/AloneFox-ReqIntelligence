const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const analyzeRoutes = require('./routes/analyze');
const briefRoutes = require('./routes/brief');
const exportRoutes = require('./routes/export');
const projectsRoutes = require('./routes/projects');
const { errorHandler } = require('./utils/errorHandler');

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3000;

// Security headers (allow Google Fonts & local static scripts cleanly)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
      },
    },
  })
);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Rate limiting for AI/analysis API endpoints
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: true,
    message: 'Too many API requests from this client. Please wait a minute and try again.',
    status: 429,
  },
});

app.use('/api/', apiLimiter);

// Health endpoint (non-sensitive)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ALONE FOX Backend',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/analyze', analyzeRoutes);
app.use('/api/brief', briefRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/projects', projectsRoutes);

// Serve static frontend files
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// Fallback to index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Centralized safe error handler
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`ALONE FOX server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
