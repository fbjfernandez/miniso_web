# Mejoras de confiabilidad: APIs y manejo de errores

Se reforzó el código que SonarQube/SonarCloud suele marcar como *bug* (Fiabilidad): referencias a `null`,
errores ignorados, promesas sin manejar y llamadas a la API sin control de fallos.

## Backend
| Archivo | Cambio |
|---|---|
| `middleware/errorHandler.js` (nuevo) | Manejador central: respeta `res.headersSent`, responde 413 (cuerpo grande), 4xx de Express y 500 sin filtrar detalles internos |
| `middleware/auth.js` | Falta de `JWT_SECRET` ahora es error de servidor (500) y no un 401 engañoso; `catch` sin variable sin uso |
| `utils/db.js` | Tabla de códigos (MN001–MN004, 23xxx…), caída de red/timeout → 503, `filas()` evita `null.map` |
| `config/supabase.js` | Valida variables al iniciar, timeout de 15 s por consulta, cliente sin sesión persistente |
| `dao/UsuarioDAO.js` | Ya no se ignora el error al reiniciar el contador de intentos |
| `dao/*`, `service/*`, `routes/api.js` | `data.map(...)` → `filas(data).map(...)`; se valida la respuesta de `registrar_venta` |
| `server.js` | Manejo de `error` al escuchar (puerto ocupado) y de promesas rechazadas |
| `test/errores.test.js` (nuevo) | 11 pruebas del manejo de errores (total: 37) |

## Frontend
| Archivo | Cambio |
|---|---|
| `js/api.js` | `ApiError`, timeout de 30 s, 1 reintento solo en lecturas (GET) ante 502/503/504 o caída de red, lectura segura del JSON, mensajes claros por código |
| `js/app.js` | `elemento()` y `usuarioActual()` (sin `null`), `renderApp()` espera y captura cada vista, manejadores globales `unhandledrejection`/`error`, `notificarError()`, el `<style>` de los avisos ya no se duplica |
| `js/pages.js` | 61 accesos `document.getElementById(...).x` pasan por `elemento()`; avisos de error sin duplicados; sin `async` innecesario |
