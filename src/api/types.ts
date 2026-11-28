// What the bridge answers (logisur-bridge, docs/modulos/01-api.md). Written by hand.
// Dates and timestamps arrive as ISO strings.

export type Status = "CREATED" | "IN_TRANSIT" | "DELIVERED" | "EXCEPTION";
export type Operation = "submit" | "refresh";
export type Outcome =
  | "ignored"
  | "invalid"
  | "duplicate"
  | "sent"
  | "already_existed"
  | "rejected"
  | "failed";

export interface Page<T> {
  items: T[];
  total: number;
}

export interface Shipment {
  note_number: string;
  tracking_id: string;
  recipient_name: string;
  city: string;
  province: string;
  zip_code: string;
  service: "standard" | "express";
  packages: number;
  weight_kg: number;
  declared_value: number;
  status: Status | null; // empty until Expreso answers a status check
  estimated_delivery: string | null;
  checked_at: string | null;
  created_at: string;
  late: boolean;
}

export interface Summary {
  total: number;
  by_status: Record<Status | "unchecked", number>;
  late: number;
  attention: number; // in EXCEPTION or late
  provinces: string[];
  services: string[];
}

export interface FieldError {
  field: string; // in English, e.g. "recipient.zip_code"
  code: string;
  message: string;
}

export interface UnsentNote {
  note_number: string;
  recipient_name: string | null;
  batch_id: string;
  last_attempt_at: string;
  http_status: number | null;
  attempts: number;
  reason: string | null;
  errors: FieldError[];
}

export interface LogEntry {
  id: number;
  batch_id: string;
  operation: Operation;
  created_at: string;
  note_number: string | null;
  action: "provinces" | "create" | "status";
  http_status: number | null;
  attempts: number;
  tracking_id: string | null;
  request: Record<string, unknown> | null;
  response: Record<string, unknown> | null;
  error: string | null;
}

export interface OperationSummary {
  batch_id: string;
  operation: Operation;
  started_at: string;
  ended_at: string;
  calls: number;
  notes: number;
  by_http_status: Record<string, number>; // "no_response" when there was none
}

export interface NoteResult {
  position: number; // in the submitted list, from 0
  note_number: string | null;
  outcome: Outcome;
  tracking_id: string | null;
  http_status: number | null;
  errors: FieldError[];
  reason: string | null;
}

export interface SubmitResult {
  batch_id: string;
  received: number;
  ignored: number;
  invalid: number;
  duplicates: number;
  sent: number;
  already_existed: number;
  rejected: number;
  failed: number;
  results: NoteResult[];
}

export interface RefreshResult {
  batch_id: string;
  checked: number;
  failed: number;
}
