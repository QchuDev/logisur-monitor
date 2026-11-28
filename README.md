# Remitos Monitor - Logisur

Solución al caso Expreso Andino. Son dos repositorios:
- [logisur-bridge](https://github.com/QchuDev/logisur-bridge): el puente que lleva los remitos de LogiSur a la API de Expreso Andino y guarda cada llamada.
- **logisur-monitor** (este): la interfaz web para el equipo de operaciones.

<!-- TODO: revisar rutas cuando el resumen y las capturas estén dentro del repo -->
Entregables: [resumen de una corrida](docs/resumen-de-corrida.md) · [capturas](docs/capturas/)

## Cómo correr todo

Clonar los dos repositorios en la misma carpeta y, desde `logisur-monitor`:

```
docker compose up --build
```

Abrir `http://localhost:5173`. Levanta la API de prueba de Expreso (puerto 9000), el bridge (8000) y el monitor (5173), sin `.env`. Requiere Docker con Compose 2.20 o superior. Para probarlo, ir a **Cargar** y subir `logisur-bridge/data/inbox/remitos_2026-09-30.json`.

## Supuestos

<!-- TODO: elegir y ajustar; el detalle de cada uno está en logisur-bridge/docs/supuestos/ -->
- **Transportista:** solo se envían los remitos de Expreso Andino. El nombre llega con variantes (`EXPRESO ANDINO `, `Exp. Andino`) y se compara por palabras.
- **Mismo remito, mismo envío:** un `nro_remito` repetido en el export se envía una vez, y si Expreso ya lo tiene (`409`) se toma su `tracking_id` sin comparar los datos.
- **Datos del export:** el peso con coma decimal se acepta, y las provincias abreviadas o sin tilde (`BA`, `CABA`, `Cba`, `Tucuman`) se traducen al nombre que pide Expreso. Lo que no se reconoce no se adivina: el remito queda con el motivo para corregirlo.
- **Atrasado:** un envío que sigue en Creado o En tránsito y cuya fecha estimada ya pasó, según el día en Argentina.
- **Estados:** se consultan a Expreso cada 5 minutos mientras alguien tiene abierta la pantalla Envíos.

## Qué cambiaría para producción

<!-- TODO: recortar a lo más importante -->
- **Autenticación** en el bridge y en el monitor, y la API key en un gestor de secretos.
- **Actualización de estados en el servidor:** una tarea programada en el bridge (o avisos de Expreso), no el navegador.
- **Base de datos:** PostgreSQL con migraciones en vez de SQLite, y datos persistentes (hoy cada arranque empieza limpio).
- **Envíos grandes en segundo plano:** una cola con un worker y paralelismo limitado, en vez de una petición síncrona.
- **Entrada automática del export** desde el sistema de LogiSur, sin subirlo a mano.
- **Observabilidad:** logs estructurados, métricas y alertas cuando un envío entra en Con problema o se atrasa.

## Mi solución

<!-- TODO: completar con tus palabras -->
**Para quién:** el equipo de operaciones de LogiSur.

**Qué problema resuelve:** hoy se enteran de que un envío no salió, tenía un dato mal o está atrasado cuando llama el cliente. El monitor lo muestra antes y permite cargar remitos sin entrar al portal de Expreso.

**Qué hace:**
- **Envíos:** tarjetas por estado y de atrasados que filtran la tabla, búsqueda, filtros y orden.
- **Cargar:** subir el export o un remito con un formulario guiado, y ver qué pasó con cada uno, con el motivo en palabras simples.
- **Historial:** cada carga y actualización, con sus llamadas a Expreso. Al pie de cada pantalla, un panel con las llamadas a Expreso y la respuesta de cada una, con búsqueda y filtros.

**Qué dejé afuera:** autenticación, corregir y reenviar un remito desde la pantalla, el autocompletado de direcciones y la historia de estados de cada envío.
