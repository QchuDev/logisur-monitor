import { useState } from "react";
import { getUnsent } from "../api/client";
import { useApi } from "../api/useApi";
import { PAGE_SIZE } from "../config";
import { formatDateTime } from "../format";
import { describeError, describeReason, labels } from "../labels";
import { ErrorNotice } from "./ErrorNotice";
import { Pager } from "./Pager";

const columns = labels.unsent.columns;

// The notes Expreso refused or could not be reached for, with what to fix.
export function UnsentTable() {
  const [offset, setOffset] = useState(0);
  const { data, error, loading } = useApi(() => getUnsent({ limit: PAGE_SIZE, offset }), [offset]);

  if (error) return <ErrorNotice error={error} />;
  if (!data) return <p>{labels.loading}</p>;
  if (data.total === 0) return <p className="text-slate-600">{labels.unsent.empty}</p>;
  return (
    <div aria-busy={loading}>
      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {Object.values(columns).map((text) => (
                <th key={text} scope="col" className="px-3 py-2">
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((note) => (
              <tr key={note.note_number} className="border-t border-slate-100 align-top">
                <td className="px-3 py-2 font-mono">{note.note_number}</td>
                <td className="px-3 py-2">{note.recipient_name ?? labels.none}</td>
                <td className="px-3 py-2">{formatDateTime(note.last_attempt_at)}</td>
                <td className="px-3 py-2">{note.attempts}</td>
                <td className="px-3 py-2">
                  {note.errors.length > 0
                    ? note.errors.map((e) => <p key={e.field + e.code}>{describeError(e)}</p>)
                    : note.reason
                      ? describeReason(note.reason)
                      : labels.none}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager offset={offset} limit={PAGE_SIZE} total={data.total} onChange={setOffset} />
    </div>
  );
}
