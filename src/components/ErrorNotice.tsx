import type { ApiError } from "../api/client";
import { labels } from "../labels";

export function ErrorNotice({ error }: { error: ApiError }) {
  const text =
    error.kind === "network" ? labels.error.network : labels.error.http(error.status, error.detail);
  return (
    <p role="alert" className="rounded bg-red-50 px-3 py-2 text-red-800">
      {text}
    </p>
  );
}
