import { useEffect, useRef, useState } from "react";
import { getLog } from "../api/client";
import { useApi } from "../api/useApi";
import { PAGE_SIZE } from "../config";
import { formatDateTime } from "../format";
import { labels } from "../labels";
import { ErrorNotice } from "./ErrorNotice";
import { Pager } from "./Pager";

// What to ask /log for. Those that are given must all match.
export interface LogFilter {
  note_number?: string;
  batch_id?: string;
  http_status?: number;
}

interface Props {
  title: string;
  filter: LogFilter | null; // null: nothing chosen yet, nothing is asked
}

const columns = labels.log.columns;

function Rows({ filter }: { filter: LogFilter }) {
  const [offset, setOffset] = useState(0);
  const { data, error, loading } = useApi(() => getLog({ ...filter, limit: PAGE_SIZE, offset }), [offset]);

  if (error) return <ErrorNotice error={error} />;
  if (!data) return <p>{labels.loading}</p>;
  if (data.total === 0) return <p className="text-slate-600">{labels.log.empty}</p>;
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
            {data.items.map((call) => (
              <tr key={call.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap px-3 py-2">{formatDateTime(call.created_at)}</td>
                <td className="px-3 py-2 font-mono">{call.note_number ?? labels.none}</td>
                <td className="px-3 py-2">{labels.log.actions[call.action] ?? call.action}</td>
                <td className="px-3 py-2">{call.http_status ?? labels.log.noResponse}</td>
                <td className="px-3 py-2">
                  <details>
                    <summary className="cursor-pointer">{labels.log.show}</summary>
                    <pre className="mt-1 max-w-xl overflow-x-auto rounded bg-slate-50 p-2 text-xs">
                      {call.response ? JSON.stringify(call.response, null, 2) : (call.error ?? labels.none)}
                    </pre>
                  </details>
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

// The calls made to Expreso, at the end of a page. A new filter starts again at the first page.
export function LogPanel({ title, filter }: Props) {
  const key = JSON.stringify(filter);
  const ref = useRef<HTMLElement>(null);

  // The panel is at the bottom of the page: bring it into view when something is chosen.
  useEffect(() => {
    if (filter) ref.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [key]);

  return (
    <section ref={ref} className="mt-8 space-y-2 border-t border-slate-200 pt-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {filter ? <Rows key={key} filter={filter} /> : <p className="text-slate-600">{labels.log.none}</p>}
    </section>
  );
}
