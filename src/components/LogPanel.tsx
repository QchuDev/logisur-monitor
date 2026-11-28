import { useEffect, useRef, useState } from "react";
import { getLog } from "../api/client";
import type { LogEntry } from "../api/types";
import { useApi } from "../api/useApi";
import { LOG_HTTP_CODES, NOTE_PREFIX, PAGE_SIZE } from "../config";
import { formatDateTime } from "../format";
import { labels } from "../labels";
import { ErrorNotice } from "./ErrorNotice";
import { Pager } from "./Pager";

// What to ask /log for. Those that are given must all match (the bridge compares them exactly).
export interface LogFilter {
  note_number?: string;
  tracking_id?: string;
  batch_id?: string;
  http_status?: number;
  action?: LogEntry["action"];
}

interface Props {
  title: string;
  filter?: LogFilter; // what the screen fixes (a shipment, a batch); the user filters the rest
  httpCodes?: number[]; // the codes to offer; by default every code Expreso answers with
  onShowAll?: () => void; // drops what the screen fixes, to see every call
}

const text = labels.log;
const columns = text.columns;
const SEARCH_DELAY_MS = 300;
const field = "rounded border border-slate-300 bg-white px-2 py-1";
const empty = { note: "", tracking: "", action: "", http: "" };

// "10000657" -> "R-10000657": the digits alone are enough to look for a note.
const noteNumber = (input: string) => (/^\d+$/.test(input) ? NOTE_PREFIX + input : input);

function Rows({ filter }: { filter: LogFilter }) {
  const [offset, setOffset] = useState(0);
  const { data, error, loading } = useApi(() => getLog({ ...filter, limit: PAGE_SIZE, offset }), [offset]);

  if (error) return <ErrorNotice error={error} />;
  if (!data) return <p>{labels.loading}</p>;
  if (data.total === 0) return <p className="text-slate-600">{text.empty}</p>;
  return (
    <div aria-busy={loading}>
      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {Object.values(columns).map((column) => (
                <th key={column} scope="col" className="px-3 py-2">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((call) => (
              <tr key={call.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap px-3 py-2">{formatDateTime(call.created_at)}</td>
                <td className="px-3 py-2 font-mono">{call.note_number ?? labels.none}</td>
                <td className="px-3 py-2">{text.actions[call.action] ?? call.action}</td>
                <td className="px-3 py-2">{call.http_status ?? text.noResponse}</td>
                <td className="px-3 py-2">
                  <details>
                    <summary className="cursor-pointer">{text.show}</summary>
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

// The calls made to Expreso, at the end of a page, with a search and filters of their own.
// Without a fixed filter it shows every call. A change of filter starts again at the first page.
export function LogPanel({ title, filter = {}, httpCodes = LOG_HTTP_CODES, onShowAll }: Props) {
  const fixed = JSON.stringify(filter);
  const ref = useRef<HTMLElement>(null);
  const [inputs, setInputs] = useState(empty); // what the user typed and chose
  const [typed, setTyped] = useState({ note: "", tracking: "" }); // the text fields, after a pause
  const set = (key: keyof typeof empty, value: string) => setInputs((current) => ({ ...current, [key]: value }));

  // Another shipment or batch starts without the filters of the previous one, and is brought
  // into view: the panel is at the bottom of the page.
  useEffect(() => {
    setInputs(empty);
    setTyped({ note: "", tracking: "" });
    if (fixed !== "{}") ref.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [fixed]);

  useEffect(() => {
    const timer = setTimeout(
      () => setTyped({ note: noteNumber(inputs.note.trim()), tracking: inputs.tracking.trim() }),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [inputs.note, inputs.tracking]);

  const query: LogFilter = {
    note_number: typed.note || undefined,
    tracking_id: typed.tracking || undefined,
    action: (inputs.action || undefined) as LogFilter["action"],
    http_status: inputs.http ? Number(inputs.http) : undefined,
    ...filter, // what the screen fixes wins
  };
  const filtered = Object.values(inputs).some(Boolean);

  return (
    <section ref={ref} className="mt-8 space-y-3 border-t border-slate-200 pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {onShowAll && (
          <button className="text-sm underline hover:no-underline" onClick={onShowAll}>
            {text.showAll}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {!filter.note_number && (
          <label className="flex flex-col text-sm">
            {text.filters.note}
            <input
              type="search"
              className={`${field} w-56`}
              placeholder={text.filters.noteHint}
              value={inputs.note}
              onChange={(e) => set("note", e.target.value)}
            />
          </label>
        )}
        {!filter.tracking_id && (
          <label className="flex flex-col text-sm">
            {text.filters.tracking}
            <input
              type="search"
              className={`${field} w-40`}
              placeholder={text.filters.trackingHint}
              value={inputs.tracking}
              onChange={(e) => set("tracking", e.target.value)}
            />
          </label>
        )}
        {!filter.action && (
          <label className="flex flex-col text-sm">
            {text.filters.action}
            <select className={field} value={inputs.action} onChange={(e) => set("action", e.target.value)}>
              <option value="">{text.filters.all}</option>
              {Object.entries(text.actions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {!filter.http_status && (
          <label className="flex flex-col text-sm">
            {text.filters.http}
            <select className={field} value={inputs.http} onChange={(e) => set("http", e.target.value)}>
              <option value="">{text.filters.all}</option>
              {httpCodes.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
        )}
        {filtered && (
          <button
            className="rounded border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100"
            onClick={() => setInputs(empty)}
          >
            {text.filters.clear}
          </button>
        )}
      </div>
      <Rows key={JSON.stringify(query)} filter={query} />
    </section>
  );
}
