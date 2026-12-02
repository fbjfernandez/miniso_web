require('dotenv').config();

const { assertEnvironment } = require('./config/env');

assertEnvironment();

const createApp = require('./app');

const app = createApp();
const isProduction = process.env.NODE_ENV === 'production';

if (!isProduction) {
  const port = Number(process.env.PORT) || 3000;

  const server = app.listen(port, () => {
    console.log(`Servidor MINISO disponible en http://localhost:${port}`);
  });

  // Sin este manejador, un puerto ocupado o un fallo de red tumba el proceso sin un mensaje claro
  server.on('error', (error) => {
    const detalle = error.code === 'EADDRINUSE'
      ? `El puerto ${port} ya está en uso. Cierra el otro backend y vuelve a intentar.`
      : error.message;
    console.error(`[SERVER] No se pudo iniciar: ${detalle}`);
    process.exit(1);
  });

  process.on('unhandledRejection', (motivo) => {
    console.error('[SERVER] Promesa rechazada sin manejar:', motivo);
  });
}

module.exports = app;
