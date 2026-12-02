const { AppError } = require('../errors');

// Errores de negocio lanzados por los triggers y funciones SQL (raise exception ... errcode)
const ERRORES_DE_NEGOCIO = {
  MN001: 409, // stock insuficiente
  MN002: 400, // dato inválido
  MN003: 409, // estado o regla de negocio
  MN004: 404, // no encontrado
  P0001: 409, // raise exception sin código propio
};

// Violaciones de restricciones y datos mal formados
const ERRORES_DE_DATOS = new Set(['23514', '22P02', '23502', '22001', '22003']);

// Fallos de red o tiempo de espera agotado al hablar con Supabase
const FALLO_DE_RED = /abort|timeout|timed out|fetch failed|econnreset|econnrefused|enotfound|network/i;

// Convierte un error de Supabase/Postgres en un AppError con el status correcto.
// Si recibe un error siempre lanza; si recibe null/undefined no hace nada.
function fail(error) {
  if (!error) return;
  if (error instanceof AppError) throw error;

  const status = ERRORES_DE_NEGOCIO[error.code];
  if (status) throw new AppError(error.message, status);

  if (error.code === '23505') throw new AppError('Ya existe un registro con esos datos (valor duplicado)', 409);
  if (error.code === '23503') throw new AppError('El registro está relacionado con otros datos o la referencia no existe', 409);
  if (ERRORES_DE_DATOS.has(error.code)) throw new AppError(`Datos inválidos: ${error.message}`, 400);
  if (error.code === 'PGRST116') throw new AppError('Registro no encontrado', 404);

  if (FALLO_DE_RED.test(String(error.message || ''))) {
    console.error('[DB] Sin conexión con la base de datos:', error.message);
    throw new AppError('El servicio de base de datos no responde. Intente nuevamente en unos segundos', 503);
  }

  console.error('[DB]', error);
  throw new AppError('Error interno de base de datos', 500);
}

// Devuelve siempre un arreglo (Supabase puede entregar null cuando no hay filas)
const filas = (data) => (Array.isArray(data) ? data : []);

module.exports = { fail, filas };
