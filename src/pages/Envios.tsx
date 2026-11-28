import { useEffect, useRef, useState } from "react";
import { getOperations, getShipments, getSummary, refreshShipments } from "../api/client";
import type { ApiError } from "../api/client";
import type { Status } from "../api/types";
import { useApi } from "../api/useApi";
import { ErrorNotice } from "../components/ErrorNotice";
import { LogPanel } from "../components/LogPanel";
import type { LogFilter } from "../components/LogPanel";
import { Pager } from "../components/Pager";
import { ShipmentsTable } from "../components/ShipmentsTable";
import { AUTO_REFRESH_CHECK_MS, AUTO_REFRESH_MS, PAGE_SIZE } from "../config";
import { formatDateTime } from "../format";
import { labels } from "../labels";

const STATUSES: Status[] = ["CREATED", "IN_TRANSIT", "DELIVERED", "EXCEPTION"];
const SEARCH_DELAY_MS = 300;

const initialFilters = { status: "", province: "", service: "", late: false, q: "", sort: "-created", offset: 0 };
type Filters = typeof initialFilters;

const field = "rounded border border-slate-300 bg-white px-2 py-1";

interface CardProps {
  text: string;
  count: number | undefined;
  active: boolean;
  onClick: () => void;
}

function Card({ text, count, active, onClick }: CardProps) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      className={`rounded border p-3 text-left hover:border-slate-500 ${
        active ? "border-slate-900 bg-slate-100" : "border-slate-200 bg-white"
      }`}
    >
      <span className="block text-2xl font-semibold">{count ?? labels.none}</span>
      <span className="text-sm text-slate-600">{text}</span>
    </button>
  );
}

export function Envios() {
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0); // bumped to read everything again
  const [log, setLog] = useState<LogFilter | null>(null); // a shipment's calls, or the last refresh's
  const [lastRefresh, setLastRefresh] = useState<string | null>(null); // when the statuses were last asked
  const [refresh, setRefresh] = useState<{ running: boolean; message?: string; error?: ApiError }>({
    running: false,
  });

  // A change of filter goes back to the first page; changing the page keeps them.
  const update = (patch: Partial<Filters>) =>
    setFilters((current) => ({ ...current, offset: 0, ...patch }));

  useEffect(() => {
    const timer = setTimeout(() => update({ q: search.trim() }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const summary = useApi(getSummary, [version]);
  const shipments = useApi(
    () =>
      getShipments({
        status: filters.status,
        province: filters.province,
        service: filters.service,
        late: filters.late || undefined,
        q: filters.q,
        sort: filters.sort,
        limit: PAGE_SIZE,
        offset: filters.offset,
      }),
    [JSON.stringify(filters), version],
  );

  const sortedBy = filters.sort.replace(/^-/, "");
  const onSort = (column: string) =>
    update({ sort: column === sortedBy && !filters.sort.startsWith("-") ? `-${column}` : column });

  // One refresh at a time, whether it was asked for or it is the periodic one.
  const running = useRef(false);
  const refreshStatuses = async (asked: boolean) => {
    if (running.current) return;
    running.current = true;
    setRefresh({ running: true });
    try {
      const result = await refreshShipments();
      setLastRefresh(new Date().toISOString());
      setRefresh({ running: false, message: labels.shipments.refreshed(result.checked, result.failed) });
      if (asked) setLog({ batch_id: result.batch_id }); // the periodic one does not take the panel
    } catch (error) {
      setRefresh({ running: false, error: error as ApiError });
    }
    running.current = false;
    setVersion((v) => v + 1);
  };

  // The statuses are refreshed when the last refresh (of anyone, from any tab) is older than
  // AUTO_REFRESH_MS. It is checked when the screen opens and every minute while it is open.
  useEffect(() => {
    const check = async () => {
      try {
        const operations = await getOperations({ limit: PAGE_SIZE });
        const last = operations.items.find((operation) => operation.operation === "refresh");
        setLastRefresh(last?.ended_at ?? null);
        if ((await getSummary()).total === 0) return; // nothing to ask Expreso about
        if (!last || Date.now() - Date.parse(last.ended_at) >= AUTO_REFRESH_MS) refreshStatuses(false);
      } catch {
        // the bridge does not answer: the connection notice says so, try again on the next check
      }
    };
    check();
    const timer = setInterval(check, AUTO_REFRESH_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const filtered = Boolean(filters.status || filters.province || filters.service || filters.late || filters.q);
  const total = shipments.data?.total ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{labels.shipments.title}</h1>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span>
            {lastRefresh
              ? labels.shipments.lastRefresh(formatDateTime(lastRefresh), AUTO_REFRESH_MS / 60_000)
              : labels.shipments.neverRefreshed}
          </span>
          <button
            onClick={() => refreshStatuses(true)}
            disabled={refresh.running}
            className="rounded border border-slate-300 bg-white px-3 py-1 text-slate-900 enabled:hover:bg-slate-100 disabled:opacity-50"
          >
            {refresh.running ? labels.shipments.refreshing : labels.shipments.refresh}
          </button>
        </div>
      </div>
      {refresh.message && <p role="status" className="text-sm text-slate-700">{refresh.message}</p>}
      {refresh.error && <ErrorNotice error={refresh.error} />}

      {summary.error && <ErrorNotice error={summary.error} />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {STATUSES.map((status) => (
          <Card
            key={status}
            text={labels.status[status]}
            count={summary.data?.by_status[status]}
            active={filters.status === status}
            onClick={() => update({ status: filters.status === status ? "" : status })}
          />
        ))}
        <Card
          text={labels.shipments.cards.late}
          count={summary.data?.late}
          active={filters.late}
          onClick={() => update({ late: !filters.late })}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-sm">
          {labels.shipments.filters.search}
          <input
            type="search"
            className={`${field} w-72`}
            placeholder={labels.shipments.filters.searchHint}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="flex flex-col text-sm">
          {labels.shipments.filters.status}
          <select className={field} value={filters.status} onChange={(e) => update({ status: e.target.value })}>
            <option value="">{labels.shipments.filters.all}</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {labels.status[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          {labels.shipments.filters.province}
          <select className={field} value={filters.province} onChange={(e) => update({ province: e.target.value })}>
            <option value="">{labels.shipments.filters.all}</option>
            {summary.data?.provinces.map((province) => (
              <option key={province}>{province}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          {labels.shipments.filters.service}
          <select className={field} value={filters.service} onChange={(e) => update({ service: e.target.value })}>
            <option value="">{labels.shipments.filters.all}</option>
            {summary.data?.services.map((service) => (
              <option key={service} value={service}>
                {labels.service[service] ?? service}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shipments.error && <ErrorNotice error={shipments.error} />}
      {!shipments.error && !shipments.data && <p>{labels.loading}</p>}
      {shipments.data && total === 0 && (
        <p className="text-slate-600">{filtered ? labels.shipments.empty : labels.shipments.emptyAll}</p>
      )}
      {shipments.data && total > 0 && (
        <div aria-busy={shipments.loading}>
          <ShipmentsTable
            items={shipments.data.items}
            sort={filters.sort}
            onSort={onSort}
            selected={log?.note_number ?? null}
            onSelect={(note_number) => setLog({ note_number })}
          />
          <Pager
            offset={filters.offset}
            limit={PAGE_SIZE}
            total={total}
            onChange={(offset) => update({ offset })}
          />
        </div>
      )}

      <LogPanel
        title={
          log?.note_number
            ? labels.log.forNote(log.note_number)
            : log?.batch_id
              ? labels.log.forRefresh
              : labels.log.heading
        }
        filter={log ?? undefined}
        onShowAll={log ? () => setLog(null) : undefined}
      />
    </section>
  );
}
