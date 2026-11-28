import { useState } from "react";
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
const NO_RESPONSE = "no_response"; // key of the calls that got no HTTP answer

export function Historial() {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<OperationSummary | null>(null);
  const { data, error, loading } = useApi(() => getOperations({ limit: PAGE_SIZE, offset }), [offset]);

  // Only the codes this operation got are offered; "no response" cannot be asked for.
  const codes = Object.keys(selected?.by_http_status ?? {})
    .filter((key) => key !== NO_RESPONSE)
    .map(Number);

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
                      onClick={() => setSelected(operation)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(operation);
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
        <LogPanel
          title={text.logTitle(formatDateTime(selected.started_at))}
          filter={{ batch_id: selected.batch_id }}
          httpCodes={codes}
          onShowAll={() => setSelected(null)}
        />
      ) : (
        <LogPanel title={labels.log.heading} />
      )}
    </section>
  );
}
