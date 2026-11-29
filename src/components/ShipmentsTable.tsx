import type { Shipment } from "../api/types";
import { formatDate } from "../format";
import { labels } from "../labels";
import { StatusBadge } from "./StatusBadge";

// The columns the server can sort by; the service is shown but cannot be sorted.
const columns = ["note_number", "recipient", "city", "province", "service", "status", "estimated_delivery"] as const;
const unsortable = ["service"];

interface Props {
  items: Shipment[];
  sort: string; // "-estimated_delivery": descending when it starts with "-"
  onSort: (column: string) => void;
  selected: string | null; // note number whose log is shown
  onSelect: (noteNumber: string) => void;
}

export function ShipmentsTable({ items, sort, onSort, selected, onSelect }: Props) {
  const sortedBy = sort.replace(/^-/, "");
  const direction = sort.startsWith("-") ? "descending" : "ascending";
  return (
    <div className="overflow-x-auto rounded border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-100">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" aria-sort={column === sortedBy ? direction : undefined} className="px-3 py-2">
                {unsortable.includes(column) ? (
                  labels.shipments.columns[column]
                ) : (
                  <button className="font-semibold hover:underline" onClick={() => onSort(column)}>
                    {labels.shipments.columns[column]}
                    {column === sortedBy && (direction === "ascending" ? " ▲" : " ▼")}
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr
              key={s.tracking_id}
              className={`border-t border-slate-100 ${s.note_number === selected ? "bg-slate-100" : ""}`}
            >
              <td className="px-3 py-2">
                <button
                  className="font-mono underline decoration-dotted hover:decoration-solid"
                  aria-pressed={s.note_number === selected}
                  onClick={() => onSelect(s.note_number)}
                >
                  {s.note_number}
                </button>
              </td>
              <td className="px-3 py-2">{s.recipient_name}</td>
              <td className="px-3 py-2">{s.city}</td>
              <td className="px-3 py-2">{s.province}</td>
              <td className="px-3 py-2">{labels.service[s.service] ?? s.service}</td>
              <td className="px-3 py-2">
                <StatusBadge status={s.status} />
              </td>
              <td className="px-3 py-2">
                {formatDate(s.estimated_delivery)}
                {s.late && <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{labels.shipments.late}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
