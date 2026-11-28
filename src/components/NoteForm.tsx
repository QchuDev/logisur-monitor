import { useState } from "react";
import { labels } from "../labels";
import { buildNote, emptyNote } from "../note";
import type { NoteValues } from "../note";

const text = labels.upload.form;

// The text fields of the form, in order. The rules (what is required, the formats) are the
// bridge's: it answers with what to fix, so the form does not repeat them.
const inputs: { key: Exclude<keyof NoteValues, "service">; type: string }[] = [
  { key: "note_number", type: "text" },
  { key: "note_date", type: "date" },
  { key: "customer", type: "text" },
  { key: "name", type: "text" },
  { key: "street", type: "text" },
  { key: "city", type: "text" },
  { key: "province", type: "text" },
  { key: "zip_code", type: "text" },
  { key: "phone", type: "tel" },
  { key: "packages", type: "text" },
  { key: "weight_kg", type: "text" },
  { key: "volume_m3", type: "text" },
  { key: "declared_value", type: "text" },
];

const field = "rounded border border-slate-300 bg-white px-2 py-1";

interface Props {
  disabled: boolean;
  onSubmit: (note: ReturnType<typeof buildNote>) => void;
}

export function NoteForm({ disabled, onSubmit }: Props) {
  const [values, setValues] = useState(emptyNote);
  const set = (key: keyof NoteValues, value: string) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(buildNote(values));
      }}
    >
      <h2 className="text-lg font-semibold">{text.title}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {inputs.map(({ key, type }) => (
          <label key={key} className="flex flex-col text-sm">
            {text.fields[key]}
            <input type={type} className={field} value={values[key]} onChange={(e) => set(key, e.target.value)} />
          </label>
        ))}
        <label className="flex flex-col text-sm">
          {text.fields.service}
          <select className={field} value={values.service} onChange={(e) => set("service", e.target.value)}>
            {Object.entries(text.services).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="submit"
        disabled={disabled}
        className="rounded bg-slate-900 px-4 py-2 text-white enabled:hover:bg-slate-700 disabled:opacity-50"
      >
        {text.send}
      </button>
    </form>
  );
}
