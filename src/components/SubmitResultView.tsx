import type { NoteResult, Outcome, SubmitResult } from "../api/types";
import { describeError, describeReason, labels } from "../labels";

const text = labels.upload.result;

const colors: Record<Outcome, string> = {
  sent: "bg-green-100 text-green-800",
  already_existed: "bg-blue-100 text-blue-800",
  invalid: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
  duplicate: "bg-slate-100 text-slate-700",
  ignored: "bg-slate-50 text-slate-500",
};

const countKeys = Object.keys(text.counts) as (keyof typeof text.counts)[];

// What to tell about a note: what to fix, why Expreso failed, or the tracking id.
function Detail({ note }: { note: NoteResult }) {
  return (
    <>
      {note.errors.map((e) => (
        <p key={e.field + e.code}>{describeError(e)}</p>
      ))}
      {note.reason && (
        <p>
          {describeReason(note.reason)}. {note.outcome === "failed" && text.retry}
        </p>
      )}
      {note.tracking_id && <p className="font-mono text-slate-600">{text.tracking(note.tracking_id)}</p>}
    </>
  );
}

export function SubmitResultView({ result }: { result: SubmitResult }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{text.title}</h2>
      <dl className="flex flex-wrap gap-2">
        {countKeys
          .filter((key) => key === "received" || result[key] > 0)
          .map((key) => (
            <div key={key} className="rounded border border-slate-200 bg-white px-3 py-2">
              <dd className="text-xl font-semibold">{result[key]}</dd>
              <dt className="text-sm text-slate-600">{text.counts[key]}</dt>
            </div>
          ))}
      </dl>
      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {Object.values(text.columns).map((column) => (
                <th key={column} scope="col" className="px-3 py-2">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.results.map((note) => (
              <tr key={note.position} className="border-t border-slate-100 align-top">
                <td className="px-3 py-2 font-mono">{note.note_number || text.noNumber(note.position + 1)}</td>
                <td className="px-3 py-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${colors[note.outcome]}`}>
                    {text.outcomes[note.outcome]}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <Detail note={note} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
