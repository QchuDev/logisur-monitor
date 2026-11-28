# Remitos Monitor - Logisur 

Interfaz web para el equipo de operaciones de LogiSur. Muestra dónde está cada envío creado en Expreso Andino, permite cargar remitos (el export del día o uno a mano) y deja revisar cada llamada que se hizo a Expreso. Es la **Parte 2** del challenge y consume la API del repositorio [logisur-bridge](https://github.com/QchuDev/logisur-bridge).

## Qué problema resuelve y para quién

**Para:** el equipo de operaciones de LogiSur.

**Problema:** hoy nadie sabe bien qué pasó con un envío: si no se cargó, si faltaba un dato o si está atrasado. Se enteran cuando llama el cliente. El bridge guarda cada llamada a Expreso. Esta app lo muestra para que operaciones vea el problema antes de que llame el cliente y pueda cargar remitos sin entrar al portal de Expreso.

## Qué tiene

Una barra lateral fija con tres pantallas. Todo está en español, con fechas en formato día/mes/año y hora de Argentina. Arriba a la derecha, un aviso dice si el bridge responde (se comprueba al abrir y cada 15 segundos).

| Pantalla | Qué hace |
| --- | --- |
| **Envíos** | Tarjetas con la cantidad por estado (Creado, En tránsito, Entregado, Con problema) y de **Atrasados**. Cada tarjeta filtra la tabla. Filtros por estado, provincia, servicio y búsqueda (remito, destinatario, ciudad o código postal). La tabla se ordena por columna y se pagina. **Los estados se actualizan solos:** al abrir la pantalla y cada minuto mientras está abierta, si la última actualización (de cualquier usuario) tiene más de 5 minutos, se le vuelve a preguntar a Expreso. Arriba se ve cuándo fue la última, y el botón **Actualizar ahora** la fuerza. |
| **Cargar** | Subir un archivo `.json` con una lista de remitos (con el botón o arrastrándolo; se comprueba que sea una lista) o completar el formulario de un remito. El formulario agrupa los campos en Remito, Destinatario y Paquete; el número de remito ya trae `R-` y solo se escriben los 8 dígitos, y la provincia se elige de la lista que acepta Expreso. Después de enviar, muestra qué pasó con cada remito (creado, ya existía, datos incompletos, rechazado, no se pudo enviar, repetido, otro transportista), con los motivos a corregir en palabras simples. |
| **Historial** | Lista de cargas y actualizaciones de estados, con la cantidad de llamadas, de remitos y de respuestas por código HTTP. Al elegir una fila (con el mouse o con Tab y Enter), el panel de registros muestra sus llamadas. |

**Panel de registros:** al final de las pantallas Envíos, Cargar e Historial. Lista cada llamada a Expreso con hora, remito, acción, código HTTP y la respuesta, que se expande. Tiene su propia búsqueda y filtros: remito (completo o solo los dígitos), código de seguimiento, acción (consulta de provincias, creación, consulta de estado) y código HTTP, y se combinan entre sí. Sin nada elegido muestra todas las llamadas. En Envíos, al elegir un envío (el número de remito de la tabla es un botón) muestra solo las suyas, y al actualizar a mano, las de esa actualización. En Cargar, las de esa carga. En Historial, las de la operación elegida. **Ver todas las llamadas** vuelve al registro completo.

Un envío está **atrasado** si sigue en Creado o En tránsito y su fecha estimada ya pasó (el día de la fecha no cuenta). Con el export de ejemplo casi todos lo están, porque las fechas que devuelve la API de prueba son de octubre de 2026.

## Cómo levantarlo

Esta app **no funciona sola**: es solo la interfaz, y todos los datos los da el bridge. Hay que clonar los dos repositorios en la misma carpeta, con el bridge en la rama `refactor/bridge-layers` hasta que se integre a `main`:

```
git clone https://github.com/QchuDev/logisur-bridge.git
git clone https://github.com/QchuDev/logisur-monitor.git
git -C logisur-bridge checkout refactor/bridge-layers
```

### Con Docker (recomendado)
Requisitos: Docker con Compose 2.20 o superior.

```
cd logisur-monitor
docker compose up --build
```

Abrir `http://localhost:5173`. No hace falta ningún `.env`. Un solo comando levanta tres servicios:

| Servicio | Qué es | Puerto |
| --- | --- | --- |
| `expreso` | La API de prueba de Expreso Andino, del kit del challenge | 9000 |
| `backend` | El bridge (logisur-bridge) | 8000 |
| `monitor` | Esta app, como archivos estáticos en nginx | 5173 |

- **El monitor usa siempre el puerto 5173** y el bridge el 8000. El navegador llama al bridge directo, y el bridge solo acepta por defecto el origen `http://localhost:5173` (CORS). El `docker-compose.yml` de este repo incluye el del bridge, y un `include` no puede cambiar las variables de los servicios que incluye, por eso el puerto es fijo.
- **Si el 5173 o el 8000 están ocupados**, hay que liberarlos o cambiar los dos extremos a la vez: `BACKEND_PORT` para el puerto del bridge, `VITE_BACKEND_URL` para decirle al monitor dónde está (por ejemplo, `env BACKEND_PORT=18000 VITE_BACKEND_URL=http://localhost:18000 docker compose up --build`), y `CORS_ORIGINS` si el monitor deja de estar en el 5173.
- **Cada arranque empieza limpio:** la base del bridge vive en memoria y la API de prueba de Expreso olvida todo al apagarse.
- **Si ya levantaste una versión anterior**, usa `--build` para reconstruir la imagen del monitor. Sin eso, Compose reutiliza la que ya existe.
- **Para apagar:** `docker compose down`.

**Primera vez:** la app arranca vacía. Ve a **Cargar**, sube `logisur-bridge/data/inbox/remitos_2026-09-30.json` y pulsa **Enviar a Expreso**. Después mira **Envíos** (los estados se consultan solos al abrirla) y revisa **Historial**.

### Sin Docker, para desarrollar
Con el bridge y Expreso ya levantados (ver el README del bridge) y Node 22.12 o superior:

```
npm ci
npm run dev        # http://localhost:5173, contra el bridge en http://localhost:8000
```

### Comandos
```
npm run dev         servidor de desarrollo
npm run build       tsc --noEmit y build de producción en dist/
npm run typecheck   tsc --noEmit
npm test            Vitest
```

## Configuración

Lo que cambia con el despliegue está en `src/config.ts`; los textos, en `src/labels.ts`. Los componentes no tienen textos ni valores fijos.

| Dónde | Qué | Por defecto |
| --- | --- | --- |
| `VITE_BACKEND_URL` | URL del bridge. Se fija **al construir** (argumento de build en Docker, variable de entorno con `npm`) | `http://localhost:8000` |
| `config.ts` | Zona horaria de las fechas, tamaño de página, cada cuánto se comprueba la conexión, cada cuánto se actualizan los estados y cada cuánto se mira, transportista del formulario, prefijo y dígitos del número de remito, provincias que acepta Expreso, códigos HTTP del filtro de registros | `America/Argentina/Buenos_Aires`, 50, 15 s, 5 min y 1 min, `Expreso Andino`, `R-` y 8, las 24 de `GET /v1/provinces`, los que responde Expreso |

## Cómo está armado

```
src/main.tsx, App.tsx       entrada, rutas y layout (barra lateral y encabezado)
src/pages/                  Envios, Cargar, Historial: una pantalla por archivo
src/components/             piezas compartidas: LogPanel, ShipmentsTable,
                            NoteForm, SubmitResultView, Pager, StatusBadge, ErrorNotice,
                            ConnectionStatus
src/api/types.ts            los tipos de la API, escritos a mano
src/api/client.ts           el cliente fetch tipado (ApiError: de red o de HTTP)
src/api/useApi.ts           hook que pide datos y da carga, error y resultado
src/note.ts                 arma un remito con las claves del export desde el formulario
src/config.ts, labels.ts    configuración y textos en español (incluye la traducción de los códigos de error)
src/format.ts               fechas con Intl, en hora de Argentina
src/tests/                  pruebas (Vitest y Testing Library)
Dockerfile, nginx.conf      build en dos etapas y servidor estático
```

El stack es React, Vite, TypeScript, Tailwind, react-router y Vitest con Testing Library, y nada más. Los tipos de la API se escriben a mano (son pocos) y no hay librerías de estado, de tablas, de fechas ni de gráficos: el bridge filtra, ordena y pagina, y el monitor no une ni deriva datos.

## Qué endpoints del bridge usa

`GET /shipments`, `GET /shipments/summary`, `GET /log`, `GET /operations`, `POST /shipments` y `POST /shipments/refresh`. Están descritos en `docs/modulos/01-api.md` del repositorio del bridge. El monitor envía los remitos con las claves del export de LogiSur (`nro_remito`, `destinatario`, `bultos`…).

## Límites

- **Sin autenticación:** la app y el bridge son abiertos. Para una prueba local alcanza; en producción es lo primero que haría falta.
- **CORS con una lista de orígenes:** el bridge solo acepta los orígenes de `CORS_ORIGINS` (por defecto `http://localhost:5173`).
- **La actualización periódica la hace el navegador:** solo ocurre mientras alguien tiene abierta la pantalla Envíos. Varias pestañas no se pisan, porque cada una mira antes cuándo fue la última, pero si nadie mira no se actualiza. Para encontrar la última se lee la primera página de `GET /operations` (50 operaciones): con más de 50 cargas seguidas sin una actualización, se haría una de más.
- **La búsqueda en los registros es exacta:** `GET /log` compara el remito y el seguimiento completos, sin coincidencias parciales.
- **Los remitos que no se crearon** (inválidos, rechazados o sin respuesta de Expreso) se ven en el resultado de la carga y, los que llegaron a Expreso, en el historial. No hay una lista aparte de pendientes.
- **Sin corregir y reenviar desde la pantalla:** el motivo se ve, pero hay que volver a cargar el remito (a mano o en el archivo).
- **Sin autocompletado de direcciones:** ciudad, dirección y código postal se escriben a mano; solo la provincia se elige de una lista.
- **Sin pruebas de extremo a extremo:** las pruebas de Vitest simulan las respuestas del bridge. El recorrido completo se probó a mano con Docker.

## Cómo seguiría si fuera un producto

1. Que la actualización periódica de estados la haga el bridge (una tarea programada en el servidor), así ocurre aunque nadie tenga el monitor abierto y una sola vez por intervalo.
2. Alertas por correo o chat cuando un envío entra en Con problema o se vence su fecha estimada.
3. Autocompletado de direcciones en el formulario con un servicio de ubicaciones (por ejemplo Google Places, o la API Georef de Argentina), que complete ciudad, provincia y código postal a partir de la dirección. Necesita una clave, una dependencia nueva y mapear los nombres a los que acepta Expreso.
4. Corregir y reenviar un remito desde el resultado de la carga.
5. Historia de estados de cada envío, y filtros por cliente o por fecha.
6. Usuarios y permisos (quién puede cargar y quién solo mirar).
7. Volver a mostrar los remitos que no se pudieron crear como lista aparte (el bridge ya los da en `GET /unsent`), si operaciones lo necesita.
