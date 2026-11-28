// Every text the user reads, in Spanish. Components import from here and have no literals.
// Labels of the upload and history screens are added with them.

import type { FieldError, Status } from "./api/types";

export const labels = {
  app: "LogiSur",
  none: "—",
  nav: {
    shipments: "Envíos",
    upload: "Cargar",
    history: "Historial",
  },
  connection: {
    checking: "Conectando con el bridge…",
    online: "Conectado al bridge",
    offline: (url: string) => `Sin conexión con el bridge (${url})`,
  },
  empty: {
    upload: "Acá se cargan los remitos.",
    history: "Todavía no hay operaciones.",
  },
  status: {
    CREATED: "Creado",
    IN_TRANSIT: "En tránsito",
    DELIVERED: "Entregado",
    EXCEPTION: "Con problema",
    unchecked: "Sin consultar",
  } satisfies Record<Status | "unchecked", string>,
  service: { standard: "Normal", express: "Urgente" } as Record<string, string>,
  loading: "Cargando…",
  error: {
    network: "No se pudo conectar con el bridge.",
    http: (status: number | null, detail: string | null) =>
      `El bridge respondió con un error (${status ?? "?"})${detail ? `: ${detail}` : ""}.`,
  },
  pager: {
    previous: "Anterior",
    next: "Siguiente",
    range: (from: number, to: number, total: number) => `${from}–${to} de ${total}`,
  },
  shipments: {
    title: "Envíos",
    cards: { late: "Atrasados", unsent: "Sin enviar" },
    filters: {
      search: "Buscar",
      searchHint: "Remito, destinatario, ciudad o código postal",
      status: "Estado",
      province: "Provincia",
      service: "Servicio",
      all: "Todos",
    },
    columns: {
      note_number: "Remito",
      recipient: "Destinatario",
      city: "Ciudad",
      province: "Provincia",
      service: "Servicio",
      status: "Estado",
      estimated_delivery: "Fecha estimada",
    },
    late: "Atrasado",
    empty: "No hay envíos con estos filtros.",
    emptyAll: "Todavía no hay envíos. Carga remitos desde la pantalla Cargar.",
    refresh: "Actualizar estados",
    refreshing: "Actualizando…",
    refreshed: (checked: number, failed: number) =>
      `Estados actualizados: ${checked} consultados, ${failed} con error.`,
  },
  unsent: {
    title: "Remitos sin enviar",
    empty: "No hay remitos sin enviar.",
    columns: {
      note_number: "Remito",
      recipient: "Destinatario",
      last_attempt_at: "Último intento",
      attempts: "Intentos",
      reason: "Motivo",
    },
  },
  log: {
    heading: "Registros",
    none: "Elige un envío o actualiza los estados para ver las llamadas a Expreso.",
    empty: "No hay llamadas registradas con este filtro.",
    forNote: (note: string) => `Llamadas a Expreso del remito ${note}`,
    forRefresh: "Llamadas a Expreso de la última actualización de estados",
    columns: { created_at: "Hora", note_number: "Remito", action: "Acción", http_status: "HTTP", response: "Respuesta" },
    actions: {
      provinces: "Consulta de provincias",
      create: "Creación del envío",
      status: "Consulta de estado",
    } as Record<string, string>,
    noResponse: "Sin respuesta",
    show: "Ver",
  },
};

// A field of a note, as it reads in a sentence.
const fields: Record<string, string> = {
  "recipient.zip_code": "el código postal",
  "recipient.street": "la dirección",
  "recipient.city": "la ciudad",
  "recipient.province": "la provincia",
  "recipient.name": "el destinatario",
  packages: "la cantidad de bultos",
  weight_kg: "el peso",
  volume_m3: "el volumen",
  declared_value: "el valor declarado",
  note_number: "el número de remito",
  note_date: "la fecha",
  service: "el servicio",
  customer: "el cliente",
  carrier: "el transportista",
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// What to fix in a note, read from the stable `code` of the error. A code that is not
// known here shows the bridge's own message, so nothing is lost.
export function describeError({ field, code, message }: FieldError): string {
  const what = fields[field] ?? field;
  switch (code) {
    case "unknown_province":
      return "Expreso no reconoce la provincia";
    case "rejected_by_expreso":
      return `Expreso rechazó ${what}: ${message}`;
    default:
      return `${capitalize(what)}: ${message}`;
  }
}

// Why Expreso could not be reached, as the bridge names it.
const reasons: Record<string, string> = {
  connection_error: "Expreso no respondió",
  service_unavailable: "Expreso no estaba disponible",
};

export const describeReason = (reason: string) => reasons[reason] ?? reason;
