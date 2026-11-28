import { useEffect, useState } from "react";
import { getOperations } from "../api/client";
import type { OperationSummary } from "../api/types";
import { useApi } from "../api/useApi";
import { ErrorNotice } from "../components/ErrorNotice";
import { LogPanel } from "../components/LogPanel";
import { Pager } from "../components/Pager";
import { PAGE_SIZE } from "../config";
import { formatDateTime } from "../format";
import { labels } from "../labels";

const text = labels.history;
const SEARCH_DELAY_MS = 300;
const NO_RESPONSE = "no_response"; // key of the calls that got no HTTP answer
const field = "rounded border border-slate-300 bg-white px-2 py-1";

export function Historial() {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<OperationSummary | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const { data, error, loading } = useApi(() => getOperations({ limit: PAGE_SIZE, offset }), [offset]);

  useEffect(() => {
    const timer = setTimeout(() => setNote(noteInput.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [noteInput]);

  // Another operation starts without the filters of the previous one.
  const select = (operation: OperationSummary) => {
    setSelected(operation);
    setNoteInput("");
    setNote("");
    setCode("");
  };

  // Only the codes this operation got can be chosen, "no response" cannot be asked for.
  const codes = Object.keys(selected?.by_http_status ?? {}).filter((key) => key !== NO_RESPONSE);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{text.title}</h1>

      {error && <ErrorNotice error={error} />}
      {!error && !data && <p>{labels.loading}</p>}
      {data && data.total === 0 && <p className="text-slate-600">{text.empty}</p>}
      {data && data.total > 0 && (
        <div aria-busy={loading}>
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
                {data.items.map((operation) => {
                  const current = operation.batch_id === selected?.batch_id;
                  return (
                    <tr
                      key={operation.batch_id}
                      tabIndex={0}
                      aria-current={current || undefined}
                      onClick={() => select(operation)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          select(operation);
                        }
                      }}
                      className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900 ${
                        current ? "bg-slate-100" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2">{formatDateTime(operation.started_at)}</td>
                      <td className="px-3 py-2">{text.operations[operation.operation] ?? operation.operation}</td>
                      <td className="px-3 py-2">{operation.calls}</td>
                      <td className="px-3 py-2">{operation.notes}</td>
                      <td className="px-3 py-2">
                        {Object.entries(operation.by_http_status).map(([status, count]) => (
                          <span key={status} className="mr-2 whitespace-nowrap">
                            {status === NO_RESPONSE ? text.noResponse : status}: {count}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager offset={offset} limit={PAGE_SIZE} total={data.total} onChange={setOffset} />
        </div>
      )}

      {selected ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col text-sm">
              {text.filters.note}
              <input
                type="search"
                className={field}
                placeholder={text.filters.noteHint}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
              />
            </label>
            <label className="flex flex-col text-sm">
              {text.filters.http}
              <select className={field} value={code} onChange={(e) => setCode(e.target.value)}>
                <option value="">{text.filters.all}</option>
                {codes.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>
          <LogPanel
            title={text.logTitle(formatDateTime(selected.started_at))}
            filter={{
              batch_id: selected.batch_id,
              note_number: note || undefined,
              http_status: code ? Number(code) : undefined,
            }}
          />
        </>
      ) : (
        data && data.total > 0 && <p className="mt-8 text-slate-600">{text.pick}</p>
      )}
    </section>
  );
}
