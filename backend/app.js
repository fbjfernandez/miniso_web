const express = require('express');
const cors = require('cors');

const apiRoutes = require('./routes/api');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { buildCorsOptions } = require('./utils/cors');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors(buildCorsOptions));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', runtime: 'vercel-serverless' });
  });

  app.get('/', (req, res) => {
    res.json({ mensaje: 'Servidor MINISO funcionando ✅', version: '2.0.0' });
  });

  app.use('/api', apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
