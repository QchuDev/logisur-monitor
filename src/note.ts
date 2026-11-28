import { CARRIER, NOTE_PREFIX } from "./config";

// What the form of one note holds: everything is text until the note is built.
export interface NoteValues {
  note_number: string; // only the digits; the prefix is added when the note is built
  note_date: string; // "2026-09-30"
  customer: string;
  name: string;
  street: string;
  city: string;
  province: string;
  zip_code: string;
  phone: string;
  packages: string;
  weight_kg: string;
  volume_m3: string;
  declared_value: string;
  service: "NORMAL" | "URGENTE";
}

export const emptyNote: NoteValues = {
  note_number: "",
  note_date: "",
  customer: "",
  name: "",
  street: "",
  city: "",
  province: "",
  zip_code: "",
  phone: "",
  packages: "",
  weight_kg: "",
  volume_m3: "",
  declared_value: "",
  service: "NORMAL",
};

// "12,5" -> 12.5. Empty stays out of the note so the bridge reports it as missing, and
// text that is not a number goes as null so it reports that too: the rules live in the bridge.
const toNumber = (text: string) => (text.trim() === "" ? undefined : Number(text.trim().replace(",", ".")));

// One note with the keys of the LogiSur export, which is what the bridge reads.
export function buildNote(v: NoteValues) {
  return {
    nro_remito: NOTE_PREFIX + v.note_number.trim(),
    fecha_remito: v.note_date || undefined,
    cliente: v.customer.trim(),
    destinatario: {
      razon_social: v.name.trim(),
      direccion: v.street.trim(),
      localidad: v.city.trim(),
      provincia: v.province.trim(),
      codigo_postal: v.zip_code.trim(),
      telefono: v.phone.trim() || null,
    },
    bultos: toNumber(v.packages),
    peso_kg: toNumber(v.weight_kg),
    volumen_m3: toNumber(v.volume_m3),
    valor_declarado: toNumber(v.declared_value),
    transportista: CARRIER,
    servicio: v.service,
    observaciones: "",
  };
}
