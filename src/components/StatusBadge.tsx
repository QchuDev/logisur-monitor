import type { Status } from "../api/types";
import { labels } from "../labels";

const colors: Record<Status | "unchecked", string> = {
  CREATED: "bg-slate-100 text-slate-700",
  IN_TRANSIT: "bg-blue-100 text-blue-800",
  DELIVERED: "bg-green-100 text-green-800",
  EXCEPTION: "bg-red-100 text-red-800",
  unchecked: "bg-slate-50 text-slate-500",
};

export function StatusBadge({ status }: { status: Status | null }) {
  const key = status ?? "unchecked";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${colors[key]}`}>{labels.status[key]}</span>;
}
