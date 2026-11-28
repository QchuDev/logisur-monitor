# logisur-monitor

Interfaz web para el equipo de operaciones de LogiSur: envíos, carga de remitos e historial de operaciones. Es la **Parte 2** del challenge y consume la API del repositorio [logisur-bridge](https://github.com/QchuDev/logisur-bridge) (rama `refactor/bridge-layers` hasta que se integre a `main`).

> En construcción (refactor a React). Por ahora están el esqueleto, las tres pantallas vacías y el aviso de conexión con el bridge. El README completo llega al cerrar el refactor.

## Cómo levantarlo

Clonar los dos repositorios en la misma carpeta, con el bridge en la rama `refactor/bridge-layers`, y desde `logisur-monitor`:

```
docker compose up --build
```

Abrir `http://localhost:5173`. Levanta la API de prueba de Expreso (9000), el bridge (8000) y el monitor (5173). El puerto 5173 es fijo: es el origen que el bridge permite por defecto (CORS).

## Desarrollo

```
npm ci
npm run dev        # http://localhost:5173, contra el bridge en http://localhost:8000
npm test           # Vitest
npm run typecheck  # tsc --noEmit
```

La URL del bridge se cambia con `VITE_BACKEND_URL` (se fija al construir).
