# logisur-monitor

Interfaz web para el equipo de operaciones de LogiSur. Muestra dónde está cada envío que se creó en Expreso Andino, qué remitos tuvieron problemas y por qué, y permite cargar remitos. Es la **Parte 2** del challenge y usa el backend del repositorio [logisur-bridge](https://github.com/QchuDev/logisur-bridge).

## Qué problema resuelve y para quién

**Para:** el equipo de operaciones de LogiSur.

**Problema:** hoy nadie sabe bien qué pasó con un envío: si no se cargó, si faltaba un dato o si está atrasado. Se enteran cuando llama el cliente. El puente ya registra todo lo que ocurre como eventos. Esta app los muestra para que operaciones vea el problema antes de que llame el cliente, y pueda cargar remitos sin tocar el portal de Expreso.

## Qué tiene

Un menú vertical a la izquierda con las secciones, y a la derecha el contenido de la que se elige.

| Sección | Qué muestra |
| --- | --- |
| **Shipments** | Un gráfico de barras con la cantidad de envíos por estado (`CREATED`, `IN_TRANSIT`, `DELIVERED`, `EXCEPTION`), los envíos en excepción resaltados, filtros y la tabla. Un botón **actualiza los estados** consultando a Expreso. |
| **Problems** | Los remitos que no se enviaron o fallaron (`INVALID`, `REJECTED`, `FAILED`, `STATUS_CHECK_FAILED`), cada uno con el motivo en una línea. |
| **Load** | Subir un export JSON de LogiSur, o cargar un solo remito con un formulario. Muestra el resultado y los problemas de ese envío. |
| **Batches** | Los lotes procesados con sus conteos, y el log completo de cada uno. |

### Filtros de Shipments
Se combinan entre sí, y el gráfico, los contadores y la tabla muestran solo lo que coincide.

| Tipo | Campos |
| --- | --- |
| Texto (coincidencia parcial, sin distinguir mayúsculas) | Número de remito, `tracking_id`, destinatario, código postal, ciudad |
| Lista para elegir | Estado, provincia, servicio (`standard` o `express`) |
| Rango | Bultos, peso, valor declarado, fecha estimada de entrega |

Los datos del destinatario y del paquete salen de lo que se envió a Expreso, que el backend guarda en cada evento. **No se puede filtrar por cliente, fecha del remito ni transportista,** porque no se envían a Expreso y por eso no quedan registrados. Los detalles se toman de los últimos 500 envíos que devuelve el backend.

Si el backend no responde, la página lo dice y se detiene, en vez de mostrar datos viejos.

## Cómo levantarlo

Esta app **no funciona sola**: lee los eventos de un backend. Ese backend es otro repositorio, [logisur-bridge](https://github.com/QchuDev/logisur-bridge), del que depende. Hay que tenerlo clonado y levantado antes de abrir la app. La app no lo arranca por su cuenta.

Requisitos: [uv](https://docs.astral.sh/uv/) (instala Python 3.12 si falta) y acceso a los dos repositorios.

Se necesitan **tres terminales**. Los comandos asumen que clonaste los dos repositorios en la misma carpeta:

```
git clone https://github.com/QchuDev/logisur-bridge.git
git clone https://github.com/QchuDev/logisur-monitor.git
```

**Terminal 1: la API de prueba de Expreso Andino** (viene en el kit del challenge, dentro del backend)
```
cd logisur-bridge
python3 docs/consigna/caso-expreso-kit/expreso_api.py 9000
```

**Terminal 2: el backend**
```
cd logisur-bridge
cp .env.example .env     # y completar EXPRESO_API_KEY (la del kit: docs/consigna/caso-expreso-kit/API.md)
uv sync
rm -f data/logisur.db data/logisur.db-wal data/logisur.db-shm
uv run uvicorn app.main:app
```
Queda en `http://localhost:8000`. El `rm` borra una base de una corrida anterior: la API de prueba de Expreso olvida todo al apagarse, y los envíos viejos de esa base ya no existirían ahí. Más detalles en el [README del backend](https://github.com/QchuDev/logisur-bridge#cómo-correrlo).

**Terminal 3: esta app**
```
cd logisur-monitor
uv sync
uv run streamlit run app.py
```
Se abre en `http://localhost:8501`.

**Primera vez:** la app arranca vacía. Ve a la sección **Load**, sube el archivo `logisur-bridge/data/inbox/remitos_2026-09-30.json` y pulsa **Send export to Expreso**. Después mira **Shipments**, **Problems** y **Batches**.

Si el backend no está levantado, la página lo avisa con un mensaje y no muestra nada más.

### Si el backend está en otro lugar
La URL se cambia con la variable `BACKEND_URL` (por defecto `http://localhost:8000`):

```
BACKEND_URL=http://otro-host:8000 uv run streamlit run app.py
```

### Tests
`uv run pytest`. Usan un cliente que responde desde memoria y no necesitan el backend.

### Qué endpoints del backend usa
`GET /shipments`, `POST /shipments/refresh`, `POST /shipments`, `GET /events`, `GET /batches` y `GET /batches/{batch_id}`. Están documentados en el [README del backend](https://github.com/QchuDev/logisur-bridge#parte-2) y en su `docs/modulos/01-api.md`.

## Cómo está armado

```
app.py               la página (Streamlit)
monitor/client.py    cliente HTTP del backend; todo fallo es un BackendError
monitor/summary.py   convierte lo que devuelve el backend en filas, conteos y motivos
tests/               el cliente, el armado de datos y la página (con AppTest)
```

La lógica de presentación está en `summary.py`, sin Streamlit, para poder probarla. La página solo dibuja.

## Qué dejé afuera y por qué

- **Autenticación:** la app y el backend son abiertos. Para una prueba local alcanza; en producción es lo primero que haría falta.
- **Actualización automática:** los estados se actualizan con un botón. Un refresco periódico o avisos de Expreso es el siguiente paso, y el backend ya registra la historia de cada cambio.
- **Historia de un envío:** el backend guarda todos los cambios de estado, pero la pantalla muestra solo el último.
- **Corregir y reenviar un remito inválido:** hoy se ve el motivo y se vuelve a cargar a mano. Un formulario que parta del remito con error sería lo más útil.
- **Atrasos:** se ve la fecha estimada, pero no se marcan los envíos vencidos.
- **Idioma:** la interfaz está en inglés.
- **Capturas:** no incluí capturas de pantalla ni video.

## Cómo seguiría si fuera un producto

1. Alertas: avisar por correo o chat cuando un envío entra en `EXCEPTION` o se vence su fecha estimada, sin que alguien tenga que mirar la pantalla.
2. Reenvío con corrección desde la pantalla de problemas.
3. Historia de cada envío y filtros por cliente o por fecha.
4. Usuarios y permisos (quién puede cargar y quién solo mirar).
5. Pasar a una interfaz propia (por ejemplo React) si Streamlit se queda corto, sin tocar el backend.
