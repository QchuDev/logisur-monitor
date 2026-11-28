import { BACKEND_URL } from "../config";
import type {
  LogEntry,
  OperationSummary,
  Page,
  RefreshResult,
  Shipment,
  SubmitResult,
  Summary,
  UnsentNote,
} from "./types";

// `network`: the bridge did not answer. `http`: it answered with an error status.
export class ApiError extends Error {
  constructor(
    readonly kind: "network" | "http",
    readonly status: number | null = null,
    readonly detail: string | null = null,
  ) {
    super(kind === "network" ? "network error" : `HTTP ${status}`);
  }
}

export type Params = Record<string, string | number | boolean | string[] | null | undefined>;

// "?a=1&a=2": a list repeats the key. Empty values are left out.
export function buildQuery(params: Params = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== null && item !== "") query.append(key, String(item));
    }
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

async function request<T>(path: string, params?: Params, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BACKEND_URL + path + buildQuery(params), init);
  } catch {
    throw new ApiError("network");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError("http", response.status, typeof body?.detail === "string" ? body.detail : null);
  }
  return response.json();
}

export const getShipments = (params: Params) => request<Page<Shipment>>("/shipments", params);
export const getSummary = () => request<Summary>("/shipments/summary");
export const getUnsent = (params?: Params) => request<Page<UnsentNote>>("/unsent", params);
export const getLog = (params: Params) => request<Page<LogEntry>>("/log", params);
export const getOperations = (params?: Params) => request<Page<OperationSummary>>("/operations", params);

export const submitShipments = (notes: unknown[]) =>
  request<SubmitResult>("/shipments", undefined, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(notes),
  });

export const refreshShipments = () =>
  request<RefreshResult>("/shipments/refresh", undefined, { method: "POST" });
