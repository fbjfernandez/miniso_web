const { AppError } = require('../errors');

function notFoundHandler(req, res) {
  res.status(404).json({ ok: false, error: 'Ruta no encontrada' });
}

// Manejador central: toda respuesta de error es JSON { ok: false, error }
function errorHandler(err, req, res, next) {
  // Si ya se empezó a responder, Express debe cerrar la conexión
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return res.status(err.status).json({ ok: false, error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ ok: false, error: 'JSON inválido' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ ok: false, error: 'El cuerpo de la petición es demasiado grande' });
  }

  // Otros errores 4xx generados por Express o sus middlewares (no son fallos del servidor)
  const status = err.status ?? err.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res.status(status).json({ ok: false, error: 'Solicitud inválida' });
  }

   const metodoSeguro = String(req.method || '').replace(/[\r\n]/g, '');
   const urlSegura = String(req.originalUrl || '').replace(/[\r\n]/g, '');
   console.error(`[ERROR] ${metodoSeguro} ${urlSegura}`, err);
   return res.status(500).json({ ok: false, error: 'Error interno del servidor' });

}

module.exports = { errorHandler, notFoundHandler };
