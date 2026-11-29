import { useState } from "react";
import type { ReactNode } from "react";
import { NOTE_DIGITS, NOTE_PREFIX, PROVINCES } from "../config";
import { labels } from "../labels";
import { buildNote, emptyNote } from "../note";
import type { NoteValues } from "../note";

const text = labels.upload.form;
const field = "w-full rounded border border-slate-300 bg-white px-2 py-1";

type Key = keyof NoteValues;
type Set = (key: Key, value: string) => void;

// The rules (what is required, the formats) are the bridge's: it answers with what to fix,
// so the form only helps with the shape of each field and does not repeat them.

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${wide ? "md:col-span-2" : ""}`}>
      {label}
      {children}
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded border border-slate-200 bg-white p-4">
      <legend className="px-1 font-semibold">{title}</legend>
      <div className="grid gap-3 md:grid-cols-4">{children}</div>
    </fieldset>
  );
}

interface InputProps {
  name: Exclude<Key, "service">;
  values: NoteValues;
  set: Set;
  type?: string;
  step?: string;
  wide?: boolean;
}

function Input({ name, values, set, type = "text", step, wide }: InputProps) {
  return (
    <Field label={text.fields[name]} wide={wide}>
      <input
        type={type}
        step={step}
        min={type === "number" ? 0 : undefined}
        className={field}
        value={values[name]}
        onChange={(e) => set(name, e.target.value)}
      />
    </Field>
  );
}

interface Props {
  disabled: boolean;
  onSubmit: (note: ReturnType<typeof buildNote>) => void;
}

export function NoteForm({ disabled, onSubmit }: Props) {
  const [values, setValues] = useState(emptyNote);
  const set: Set = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const common = { values, set };

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(buildNote(values));
      }}
    >
      <h2 className="text-lg font-semibold">{text.title}</h2>

      <Group title={text.groups.note}>
        <Field label={text.fields.note_number}>
          <span className="flex">
            <span className="rounded-l border border-r-0 border-slate-300 bg-slate-100 px-2 py-1 font-mono text-slate-600">
              {NOTE_PREFIX}
            </span>
            <input
              inputMode="numeric"
              maxLength={NOTE_DIGITS}
              placeholder={"0".repeat(NOTE_DIGITS)}
              aria-description={text.noteNumberHint(NOTE_DIGITS)}
              className={`${field} rounded-l-none font-mono`}
              value={values.note_number}
              onChange={(e) => set("note_number", e.target.value.replace(/\D/g, "").slice(0, NOTE_DIGITS))}
            />
          </span>
        </Field>
        <Input name="note_date" type="date" {...common} />
        <Input name="customer" {...common} />
        <Field label={text.fields.service}>
          <select className={field} value={values.service} onChange={(e) => set("service", e.target.value)}>
            {Object.entries(text.services).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </Group>

      <Group title={text.groups.recipient}>
        <Input name="name" wide {...common} />
        <Input name="street" wide {...common} />
        <Input name="city" {...common} />
        <Field label={text.fields.province}>
          <select className={field} value={values.province} onChange={(e) => set("province", e.target.value)}>
            <option value="">{text.choose}</option>
            {PROVINCES.map((province) => (
              <option key={province}>{province}</option>
            ))}
          </select>
        </Field>
        <Input name="zip_code" {...common} />
        <Input name="phone" type="tel" {...common} />
      </Group>

      <Group title={text.groups.parcel}>
        <Input name="packages" type="number" step="1" {...common} />
        <Input name="weight_kg" type="number" step="0.01" {...common} />
        <Input name="volume_m3" type="number" step="0.01" {...common} />
        <Input name="declared_value" type="number" step="0.01" {...common} />
      </Group>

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
