// Manejo de errores de la API: traducción de errores de BD, manejador central y autenticación.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-prueba-1234567890';
const test = require('node:test');
const assert = require('node:assert');

const { fail, filas } = require('../utils/db');
const { AppError } = require('../errors');
const { errorHandler, notFoundHandler } = require('../middleware/errorHandler');
const { autenticar } = require('../middleware/auth');

function respuestaFalsa({ headersSent = false } = {}) {
  const r = { headersSent, status: 200, cuerpo: null };
  r.status = (c) => { r.codigo = c; return r; };
  r.json = (o) => { r.cuerpo = o; return r; };
  return r;
}
const peticion = { method: 'GET', originalUrl: '/api/x', headers: {} };
const silenciar = (fn) => { const o = console.error; console.error = () => {}; try { return fn(); } finally { console.error = o; } };

test('fail(): sin error no hace nada y con error siempre lanza', () => {
  assert.doesNotThrow(() => fail(null));
  assert.doesNotThrow(() => fail(undefined));
  assert.throws(() => silenciar(() => fail({ code: 'XX', message: 'raro' })), (e) => e instanceof AppError && e.status === 500);
});

test('fail(): códigos de negocio MN001..MN004 y violaciones de datos', () => {
  const caso = (code) => { try { fail({ code, message: 'msg' }); } catch (e) { return e.status; } };
  assert.deepStrictEqual(['MN001', 'MN002', 'MN003', 'MN004', 'P0001'].map(caso), [409, 400, 409, 404, 409]);
  assert.deepStrictEqual(['23505', '23503', '23514', '22P02', '22001', 'PGRST116'].map(caso), [409, 409, 400, 400, 400, 404]);
});

test('fail(): caída de red o tiempo agotado responde 503 (no 500)', () => {
  for (const message of ['TypeError: fetch failed', 'AbortError: The operation was aborted due to timeout', 'ECONNRESET']) {
    assert.throws(() => silenciar(() => fail({ code: '', message })), (e) => e.status === 503);
  }
});

test('fail(): un AppError ya construido se relanza tal cual', () => {
  const original = new AppError('ya listo', 418);
  assert.throws(() => fail(original), (e) => e === original);
});

test('filas(): nunca devuelve null', () => {
  assert.deepStrictEqual(filas(null), []);
  assert.deepStrictEqual(filas(undefined), []);
  assert.deepStrictEqual(filas([1]), [1]);
});

test('errorHandler: AppError, JSON inválido, cuerpo grande y 4xx de Express', () => {
  const r1 = respuestaFalsa(); errorHandler(new AppError('no', 409), peticion, r1, () => {});
  assert.deepStrictEqual([r1.codigo, r1.cuerpo.error], [409, 'no']);
  const r2 = respuestaFalsa(); errorHandler({ type: 'entity.parse.failed' }, peticion, r2, () => {});
  assert.strictEqual(r2.codigo, 400);
  const r3 = respuestaFalsa(); errorHandler({ type: 'entity.too.large' }, peticion, r3, () => {});
  assert.strictEqual(r3.codigo, 413);
  const r4 = respuestaFalsa(); errorHandler({ status: 404 }, peticion, r4, () => {});
  assert.strictEqual(r4.codigo, 404);
});

test('errorHandler: error desconocido → 500 sin filtrar detalles internos', () => {
  const r = respuestaFalsa();
  silenciar(() => errorHandler(new Error('clave secreta abc123'), peticion, r, () => {}));
  assert.strictEqual(r.codigo, 500);
  assert.strictEqual(r.cuerpo.error, 'Error interno del servidor');
  assert.ok(!JSON.stringify(r.cuerpo).includes('abc123'));
});

test('errorHandler: si ya se envió la respuesta, delega en Express', () => {
  const r = respuestaFalsa({ headersSent: true });
  let delegado = null;
  errorHandler(new Error('tarde'), peticion, r, (e) => { delegado = e; });
  assert.ok(delegado instanceof Error);
  assert.strictEqual(r.codigo, undefined);
});

test('notFoundHandler responde 404 en JSON', () => {
  const r = respuestaFalsa(); notFoundHandler(peticion, r);
  assert.deepStrictEqual([r.codigo, r.cuerpo.ok], [404, false]);
});

test('autenticar: sin JWT_SECRET es un error del servidor, no un 401', () => {
  const anterior = process.env.JWT_SECRET;   // se define al inicio del archivo
  delete process.env.JWT_SECRET;
  try {
    const r = respuestaFalsa();
    assert.throws(() => autenticar({ headers: { authorization: 'Bearer abc.def.ghi' } }, r, () => {}), /JWT_SECRET/);
    assert.strictEqual(r.codigo, undefined);
  } finally {
    process.env.JWT_SECRET = anterior;
  }
});

test('autenticar: token inválido responde 401', () => {
  const r = respuestaFalsa();
  autenticar({ headers: { authorization: 'Bearer falso.falso.falso' } }, r, () => assert.fail('no debe continuar'));
  assert.strictEqual(r.codigo, 401);
});
