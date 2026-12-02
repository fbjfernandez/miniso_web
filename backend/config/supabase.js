require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Faltan SUPABASE_URL o SUPABASE_KEY: revisa backend/.env o las variables de Vercel');
}

// Tiempo máximo de espera por consulta: evita que una petición quede colgada en el servidor
const TIEMPO_LIMITE_MS = Number(process.env.SUPABASE_TIMEOUT_MS) || 15000;

function fetchConTiempoLimite(url, options = {}) {
  return fetch(url, { ...options, signal: options.signal ?? AbortSignal.timeout(TIEMPO_LIMITE_MS) });
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  // Cliente de servidor: no guarda sesiones ni intenta renovarlas
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: fetchConTiempoLimite },
});

module.exports = supabase;
