// Every text the user reads, in Spanish. Components import from here and have no literals.
// Labels of the upload and history screens are added with them.

import type { FieldError, Outcome, Status } from "./api/types";

export const labels = {
  app: "Remitos Monitor - Logisur",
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
  history: {
    title: "Historial",
    empty: "Todavía no hay operaciones.",
    columns: { started_at: "Hora", operation: "Operación", calls: "Llamadas", notes: "Remitos", http: "Respuestas HTTP" },
    operations: { submit: "Carga de remitos", refresh: "Actualización de estados" } as Record<string, string>,
    noResponse: "Sin respuesta",
    logTitle: (when: string) => `Llamadas a Expreso de la operación del ${when}`,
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
    cards: { late: "Atrasados" },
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
    refresh: "Actualizar ahora",
    refreshing: "Actualizando…",
    lastRefresh: (when: string, minutes: number) =>
      `Estados actualizados el ${when}. Se actualizan solos cada ${minutes} minutos.`,
    neverRefreshed: "Los estados todavía no se consultaron.",
    refreshed: (checked: number, failed: number) =>
      `Estados actualizados: ${checked} consultados, ${failed} con error.`,
  },
  upload: {
    title: "Cargar remitos",
    file: {
      title: "Subir un archivo",
      drop: "Sube tu archivo .json",
      hint: "Una lista de remitos. Puedes arrastrarlo hasta aquí.",
      choose: "Elegir archivo",
      notJson: "El archivo no es un JSON válido.",
      notList: "El archivo tiene que ser una lista de remitos.",
      ready: (name: string, count: number) => `${name}: ${count} remitos.`,
      send: "Enviar a Expreso",
    },
    form: {
      title: "Cargar un remito",
      groups: { note: "Remito", recipient: "Destinatario", parcel: "Paquete" },
      fields: {
        note_number: "Número de remito",
        note_date: "Fecha del remito",
        customer: "Cliente",
        name: "Destinatario",
        street: "Dirección",
        city: "Ciudad",
        province: "Provincia",
        zip_code: "Código postal",
        phone: "Teléfono (opcional)",
        packages: "Bultos",
        weight_kg: "Peso (kg)",
        volume_m3: "Volumen (m³)",
        declared_value: "Valor declarado ($)",
        service: "Servicio",
      },
      noteNumberHint: (digits: number) => `${digits} dígitos`,
      choose: "Elegir…",
      services: { NORMAL: "Normal", URGENTE: "Urgente" },
      send: "Enviar remito",
    },
    sending: "Enviando…",
    result: {
      title: "Resultado de la carga",
      counts: {
        received: "Recibidos",
        sent: "Creados en Expreso",
        already_existed: "Ya estaban en Expreso",
        invalid: "Con datos incompletos",
        rejected: "Rechazados por Expreso",
        failed: "No se pudieron enviar",
        duplicates: "Repetidos",
        ignored: "De otro transportista",
      },
      columns: { note_number: "Remito", outcome: "Resultado", detail: "Detalle" },
      outcomes: {
        ignored: "Otro transportista",
        invalid: "Datos incompletos",
        duplicate: "Repetido",
        sent: "Creado en Expreso",
        already_existed: "Ya estaba en Expreso",
        rejected: "Rechazado por Expreso",
        failed: "No se pudo enviar",
      } satisfies Record<Outcome, string>,
      noNumber: (position: number) => `Sin número (n.º ${position} de la lista)`,
      tracking: (id: string) => `Seguimiento ${id}`,
      retry: "Se puede volver a cargar.",
      log: "Llamadas a Expreso de esta carga",
    },
  },
  log: {
    heading: "Registros de llamadas a Expreso",
    empty: "No hay llamadas registradas con estos filtros.",
    filters: {
      note: "Remito",
      noteHint: "R-10000657 o solo los dígitos",
      tracking: "Seguimiento",
      trackingHint: "Código exacto",
      action: "Acción",
      http: "Código HTTP",
      all: "Todos",
      clear: "Limpiar filtros",
    },
    showAll: "Ver todas las llamadas",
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
  recipient: "el destinatario",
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
  const limit = message.match(/(\d+(?:\.\d+)?)\s*$/)?.[1]; // "...greater than or equal to 1"
  if (code === "not_an_object") return "El remito no es un objeto JSON";
  if (code === "unknown_province") return "Expreso no reconoce la provincia";
  if (code === "rejected_by_expreso") return `Expreso rechazó ${what}: ${message}`;
  if (code === "missing" || code === "string_too_short") return `Falta ${what}`;
  if (code === "greater_than_equal" && limit) return `${capitalize(what)} debe ser al menos ${limit}`;
  if (code === "greater_than" && limit) return `${capitalize(what)} debe ser mayor a ${limit}`;
  if (code === "string_pattern_mismatch") return `${capitalize(what)} no tiene el formato esperado`;
  if (code === "enum") return `${capitalize(what)} no es una opción válida`;
  if (code.startsWith("date")) return `${capitalize(what)} no es una fecha válida`;
  if (code.startsWith("int_")) return `${capitalize(what)} debe ser un número entero`;
  if (code.startsWith("decimal_")) return `${capitalize(what)} debe ser un número`;
  return `${capitalize(what)}: ${message}`;
}

// Why Expreso could not be reached, as the bridge names it (it can come inside a longer text,
// like "provinces_unavailable: connection_error").
const reasons: Record<string, string> = {
  connection_error: "Expreso no respondió",
  service_unavailable: "Expreso no estaba disponible",
  provinces_unavailable: "No se pudo leer la lista de provincias de Expreso",
};

export const describeReason = (reason: string) =>
  Object.entries(reasons).find(([key]) => reason.includes(key))?.[1] ?? reason;
