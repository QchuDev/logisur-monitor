// What changes with the deployment. The URL is fixed at build time (VITE_BACKEND_URL).
export const BACKEND_URL: string = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

// The business day is the Argentine one; dates are shown in this zone.
export const TIME_ZONE = "America/Argentina/Buenos_Aires";

export const PAGE_SIZE = 50;

// The only carrier the monitor loads; the form sends it, the bridge filters by it.
export const CARRIER = "Expreso Andino";

// A note number is "R-" and 8 digits; the form shows the prefix and takes only the digits.
export const NOTE_PREFIX = "R-";
export const NOTE_DIGITS = 8;

// The provinces Expreso accepts, spelled exactly as its GET /v1/provinces lists them.
export const PROVINCES = [
  "Buenos Aires",
  "Ciudad Autónoma de Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
];

// How often the header checks that the bridge answers.
export const CONNECTION_CHECK_MS = 15_000;

// Shipments screen: the statuses are asked to Expreso again when the last refresh is older
// than this. It is checked when the screen opens and every minute while it stays open.
export const AUTO_REFRESH_MS = 5 * 60_000;
export const AUTO_REFRESH_CHECK_MS = 60_000;

// The HTTP codes the log can be filtered by: the ones the Expreso API answers with.
export const LOG_HTTP_CODES = [200, 201, 400, 401, 404, 409, 422, 500, 503];
