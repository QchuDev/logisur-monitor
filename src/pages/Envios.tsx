import { useEffect, useState } from "react";
import { getShipments, getSummary, getUnsent, refreshShipments } from "../api/client";
import type { ApiError } from "../api/client";
import type { Status } from "../api/types";
import { useApi } from "../api/useApi";
import { ErrorNotice } from "../components/ErrorNotice";
import { LogPanel } from "../components/LogPanel";
import type { LogFilter } from "../components/LogPanel";
import { Pager } from "../components/Pager";
import { ShipmentsTable } from "../components/ShipmentsTable";
import { UnsentTable } from "../components/UnsentTable";
import { PAGE_SIZE } from "../config";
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
  const [showUnsent, setShowUnsent] = useState(false);
  const [version, setVersion] = useState(0); // bumped to read everything again
  const [log, setLog] = useState<LogFilter | null>(null); // a shipment's calls, or the last refresh's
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
  const unsent = useApi(() => getUnsent({ limit: 1 }), [version]);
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

  const refreshStatuses = async () => {
    setRefresh({ running: true });
    try {
      const result = await refreshShipments();
      setRefresh({ running: false, message: labels.shipments.refreshed(result.checked, result.failed) });
      setLog({ batch_id: result.batch_id });
    } catch (error) {
      setRefresh({ running: false, error: error as ApiError });
    }
    setVersion((v) => v + 1);
  };

  const filtered = Boolean(filters.status || filters.province || filters.service || filters.late || filters.q);
  const total = shipments.data?.total ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{labels.shipments.title}</h1>
        <button
          onClick={refreshStatuses}
          disabled={refresh.running}
          className="rounded bg-slate-900 px-4 py-2 text-white enabled:hover:bg-slate-700 disabled:opacity-50"
        >
          {refresh.running ? labels.shipments.refreshing : labels.shipments.refresh}
        </button>
      </div>
      {refresh.message && <p role="status" className="text-sm text-slate-700">{refresh.message}</p>}
      {refresh.error && <ErrorNotice error={refresh.error} />}

      {summary.error && <ErrorNotice error={summary.error} />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {STATUSES.map((status) => (
          <Card
            key={status}
            text={labels.status[status]}
            count={summary.data?.by_status[status]}
            active={!showUnsent && filters.status === status}
            onClick={() => {
              setShowUnsent(false);
              update({ status: filters.status === status ? "" : status });
            }}
          />
        ))}
        <Card
          text={labels.shipments.cards.late}
          count={summary.data?.late}
          active={!showUnsent && filters.late}
          onClick={() => {
            setShowUnsent(false);
            update({ late: !filters.late });
          }}
        />
        <Card
          text={labels.shipments.cards.unsent}
          count={unsent.data?.total}
          active={showUnsent}
          onClick={() => setShowUnsent(!showUnsent)}
        />
      </div>

      {showUnsent ? (
        <>
          <h2 className="text-lg font-semibold">{labels.unsent.title}</h2>
          <UnsentTable key={version} />
        </>
      ) : (
        <>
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
        </>
      )}

      <LogPanel
        title={
          log?.note_number
            ? labels.log.forNote(log.note_number)
            : log?.batch_id
              ? labels.log.forRefresh
              : labels.log.heading
        }
        filter={log}
      />
    </section>
  );
}
