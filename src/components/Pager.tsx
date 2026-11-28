import { labels } from "../labels";

interface Props {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}

const button =
  "rounded border border-slate-300 bg-white px-3 py-1 enabled:hover:bg-slate-100 disabled:opacity-40";

export function Pager({ offset, limit, total, onChange }: Props) {
  if (total === 0) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-3 text-sm">
      <span>{labels.pager.range(offset + 1, Math.min(offset + limit, total), total)}</span>
      <button className={button} disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
        {labels.pager.previous}
      </button>
      <button className={button} disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>
        {labels.pager.next}
      </button>
    </div>
  );
}
