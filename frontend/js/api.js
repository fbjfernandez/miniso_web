const API_URL = window.MINISO_API_URL || '/api';

// El servidor serverless puede tardar en "despertar": se espera hasta 30 s antes de rendirse
const TIEMPO_LIMITE_MS = 30000;
// Solo las lecturas (GET) se reintentan: repetir un POST/PUT podría duplicar una venta u orden
const REINTENTOS_LECTURA = 1;
const ESTADOS_REINTENTABLES = [502, 503, 504];

// Error de la API con el código HTTP; "silencioso" evita mostrar un aviso duplicado (ej. sesión expirada)
class ApiError extends Error {
  constructor(message, { status = 0, silencioso = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.silencioso = silencioso;
  }
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchConTiempoLimite(url, options) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_LIMITE_MS);
  try {
    return await fetch(url, { ...options, signal: control.signal });
  } finally {
    clearTimeout(temporizador);
  }
}

// Lee el cuerpo solo si es JSON (una página de error HTML de Vercel o un proxy no debe romper la app)
async function leerJson(res) {
  const tipo = res.headers.get('content-type') || '';
  if (!tipo.includes('application/json')) return null;
  try {
    return await res.json();
  } catch (error) {
    console.warn('[API] La respuesta no es un JSON válido:', error.message);
    return null;
  }
}

function mensajePorEstado(status) {
  if (status === 403) return 'No tienes permisos para realizar esta acción';
  if (status === 404) return 'El recurso solicitado no existe';
  if (status === 413) return 'Los datos enviados son demasiado grandes';
  if (status >= 500) return `El servidor no pudo procesar la solicitud (${status}). Intenta nuevamente.`;
  return `Error en el servidor (${status})`;
}

function errorDeConexion(causa) {
  console.error('[API] Fallo de conexión:', causa);
  if (causa && causa.name === 'AbortError') {
    return new ApiError('El servidor tardó demasiado en responder. Intenta nuevamente.');
  }
  return new ApiError('No se pudo conectar con el servidor. Verifica tu conexión.');
}

async function procesarRespuesta(res, endpoint) {
  const json = await leerJson(res);

  // Sesión vencida o inválida (excepto en el propio login)
  if (res.status === 401 && endpoint !== '/login' && typeof APP !== 'undefined' && APP.currentUser) {
    logout();
    showToast('Tu sesión expiró. Inicia sesión nuevamente.', 'warning');
    throw new ApiError('Sesión expirada', { status: 401, silencioso: true });
  }

  if (!res.ok || !json || json.ok !== true) {
    throw new ApiError((json && json.error) || mensajePorEstado(res.status), { status: res.status });
  }
  return json.data;
}

async function request(method, endpoint, body = null) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (typeof APP !== 'undefined' && APP.currentUser && APP.currentUser.token) {
    headers['Authorization'] = 'Bearer ' + APP.currentUser.token;
  }

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const intentos = method === 'GET' ? 1 + REINTENTOS_LECTURA : 1;
  let ultimoFallo = null;

  for (let intento = 1; intento <= intentos; intento++) {
    try {
      const res = await fetchConTiempoLimite(`${API_URL}${endpoint}`, options);
      if (ESTADOS_REINTENTABLES.includes(res.status) && intento < intentos) {
        await esperar(800 * intento);
        continue;
      }
      return await procesarRespuesta(res, endpoint);
    } catch (error) {
      if (error instanceof ApiError) throw error;   // respuesta del servidor: no se reintenta
      ultimoFallo = error;                           // red caída o tiempo agotado
      if (intento < intentos) await esperar(800 * intento);
    }
  }
  throw errorDeConexion(ultimoFallo);
}

const get  = (endpoint)       => request('GET',  endpoint);
const post = (endpoint, body) => request('POST', endpoint, body);
const put  = (endpoint, body) => request('PUT',  endpoint, body);

const API = {
  login: (username, password) => post('/login', { username, password }),

  // ── USUARIOS ──
  getUsuarios:   ()         => get('/usuarios'),
  createUsuario: (data)     => post('/usuarios', data),
  updateUsuario: (id, data) => put(`/usuarios/${id}`, data),

  // ── CLIENTES ──
  getClientes:   ()         => get('/clientes'),
  createCliente: (data)     => post('/clientes', data),
  updateCliente: (id, data) => put(`/clientes/${id}`, data),

  // ── PRODUCTOS ──
  getProductos:      ()         => get('/productos'),
  getProductosBajos: ()         => get('/productos/stock-bajo'),
  createProducto:    (data)     => post('/productos', data),
  updateProducto:    (id, data) => put(`/productos/${id}`, data),

  // ── PROVEEDORES ──
  getProveedores:   ()         => get('/proveedores'),
  createProveedor:  (data)     => post('/proveedores', data),
  updateProveedor:  (id, data) => put(`/proveedores/${id}`, data),

  // ── VENTAS ──
  getVentas:           ()           => get('/ventas'),
  createVenta:         (data)       => post('/ventas', data),
  registrarDevolucion: (id, data)   => put(`/ventas/${id}/devolucion`, data),
  getDetalleVenta:     (id)         => get(`/ventas/${id}/detalle`),

  // ── ÓRDENES DE COMPRA ──
  getOrdenes:        ()             => get('/ordenes-compra'),
  getDetalleOrden:   (id)           => get(`/ordenes-compra/${id}/detalle`),
  createOrden:       (data)         => post('/ordenes-compra', data),
  updateOrdenEstado: (id, estado)   => put(`/ordenes-compra/${id}/estado`, { estado }),

  // ── ENTRADAS ──
  getEntradas:   ()     => get('/entradas'),
  createEntrada: (data) => post('/entradas', data),

  // ── REPORTES ──
  getReporteVentas:     () => get('/reportes/ventas'),
  getReporteInventario: () => get('/reportes/inventario'),
};
