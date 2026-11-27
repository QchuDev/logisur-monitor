# logisur-monitor

Interfaz web para el equipo de operaciones de LogiSur. Muestra dónde está cada envío que se creó en Expreso Andino, qué remitos tuvieron problemas y por qué, y permite cargar remitos. Es la **Parte 2** del challenge y usa el backend del repositorio [logisur-bridge](https://github.com/QchuDev/logisur-bridge).

## Qué problema resuelve y para quién

**Para:** el equipo de operaciones de LogiSur.

**Problema:** hoy nadie sabe bien qué pasó con un envío: si no se cargó, si faltaba un dato o si está atrasado. Se enteran cuando llama el cliente. El puente ya registra todo lo que ocurre como eventos. Esta app los muestra para que operaciones vea el problema antes de que llame el cliente, y pueda cargar remitos sin tocar el portal de Expreso.

## Qué tiene

Un menú lateral con cuatro páginas. Todo está en español, con fechas en formato día/mes/año y hora de Argentina. En lugar de tablas, los envíos y los casos a revisar se muestran como tarjetas.

| Página | Qué muestra |
| --- | --- |
| **Inicio** | Lo que requiere atención, del más urgente al menos: envíos con problema según Expreso, remitos que no se enviaron (con el motivo en palabras simples, por ejemplo "Falta el código postal") y envíos atrasados. Arriba, un contador de cada caso. |
| **Envíos** | Un gráfico de barras por estado (Creado, En tránsito, Entregado, Con problema), un buscador, filtros y una tarjeta por envío con destinatario, ciudad, estado y fecha estimada. Un botón **actualiza los estados** consultando a Expreso. |
| **Cargar** | Subir el export del día, o cargar un remito con un formulario. Muestra cuántos se crearon y los que hay que corregir. |
| **Historial** | Cada carga y cada actualización de estados, con lo que pasó en cada paso, para quien necesite revisar. |

Un remito que falló y después se cargó bien deja de aparecer en Inicio. Un envío está **atrasado** si no fue entregado y ya pasó su fecha estimada. Con el export de ejemplo casi todos lo están, porque las fechas que devuelve la API de prueba son de octubre de 2026.

### Filtros de Envíos
Se combinan entre sí, y el gráfico y las tarjetas muestran solo lo que coincide.

- **Buscar:** remito, destinatario, ciudad o código postal (coincidencia parcial, sin distinguir mayúsculas).
- **Listas:** estado, provincia y servicio.
- **Más filtros:** rangos de bultos, peso, valor declarado y fecha estimada de entrega.

Los datos del destinatario y del paquete salen de lo que se envió a Expreso, que el backend guarda en cada evento. **No se puede filtrar por cliente, fecha del remito ni transportista,** porque no se envían a Expreso y por eso no quedan registrados. Los detalles se toman de los últimos 500 envíos que devuelve el backend.

Si el backend no responde, la página lo dice y se detiene, en vez de mostrar datos viejos.

## Cómo levantarlo

Esta app **no funciona sola**: lee los eventos de un backend. Ese backend es otro repositorio, [logisur-bridge](https://github.com/QchuDev/logisur-bridge), del que depende. Hay que clonar los dos en la misma carpeta:

```
git clone https://github.com/QchuDev/logisur-bridge.git
git clone https://github.com/QchuDev/logisur-monitor.git
```

### Con Docker (recomendado)
Requisitos: Docker con Compose 2.20 o superior.

```
cp logisur-bridge/.env.example logisur-bridge/.env   # y completar EXPRESO_API_KEY (ver logisur-bridge/docs/consigna/caso-expreso-kit/API.md)
cd logisur-monitor
docker compose up --build
```

Abrir `http://localhost:8501`. Un solo comando levanta los tres servicios, cada uno en su contenedor y en orden:

| Servicio | Qué es | Puerto |
| --- | --- | --- |
| `expreso` | La API de prueba de Expreso Andino, del kit del challenge | 9000 |
| `backend` | El backend de logisur-bridge | 8000 |
| `monitor` | Esta app | 8501 |

El `docker-compose.yml` de este repo incluye el de `../logisur-bridge`, así que el backend se puede levantar solo desde su repositorio con `docker compose up --build`.

- **Cada arranque empieza limpio:** la base del backend vive en memoria, igual que la API de prueba de Expreso, que olvida todo al apagarse.
- **Puertos ocupados:** se cambian con `MONITOR_PORT`, `BACKEND_PORT` y `EXPRESO_PORT` (por ejemplo, `MONITOR_PORT=18501 docker compose up`).
- **Para apagar:** `docker compose down`.

### Sin Docker
Se necesitan **tres terminales**.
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

**Primera vez:** la app arranca vacía. Ve a la página **Cargar**, sube el archivo `logisur-bridge/data/inbox/remitos_2026-09-30.json` y pulsa **Enviar a Expreso**. Después mira **Inicio**, **Envíos** e **Historial**.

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
app.py               el punto de entrada: arma el menú lateral (st.navigation)
views/               una página por archivo: inicio, envios, cargar, historial
monitor/ui.py        lo que comparten las páginas: el cliente, las tarjetas, el resultado de una carga
monitor/client.py    cliente HTTP del backend; todo fallo es un BackendError
monitor/summary.py   textos en español, fechas, motivos en palabras simples, filtros y qué requiere atención
tests/               el cliente, la lógica y cada página (con AppTest)
```

La lógica de presentación está en `summary.py`, sin Streamlit, para poder probarla. Las páginas solo dibujan.

## Qué dejé afuera y por qué

- **Autenticación:** la app y el backend son abiertos. Para una prueba local alcanza; en producción es lo primero que haría falta.
- **Actualización automática:** los estados se actualizan con un botón. Un refresco periódico o avisos de Expreso es el siguiente paso, y el backend ya registra la historia de cada cambio.
- **Historia de un envío:** el backend guarda todos los cambios de estado, pero la pantalla muestra solo el último.
- **Corregir y reenviar un remito inválido:** hoy se ve el motivo y se vuelve a cargar a mano. Un formulario que parta del remito con error sería lo más útil.
- **Capturas:** no incluí capturas de pantalla ni video.

## Cómo seguiría si fuera un producto

1. Alertas: avisar por correo o chat cuando un envío entra en `EXCEPTION` o se vence su fecha estimada, sin que alguien tenga que mirar la pantalla.
2. Reenvío con corrección desde la pantalla de problemas.
3. Historia de cada envío y filtros por cliente o por fecha.
4. Usuarios y permisos (quién puede cargar y quién solo mirar).
5. Pasar a una interfaz propia (por ejemplo React) si Streamlit se queda corto, sin tocar el backend.
