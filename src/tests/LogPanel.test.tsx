import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LogEntry } from "../api/types";
import { labels } from "../labels";
import { LogPanel } from "../components/LogPanel";

const call = (id: number, extra: Partial<LogEntry> = {}) =>
  ({ id, batch_id: "b", operation: "refresh", created_at: "2026-11-28T12:00:00Z", note_number: "R-00000001",
    action: "status", http_status: 200, attempts: 1, tracking_id: "T", request: null, response: { status: "IN_TRANSIT" },
    error: null, ...extra }) as LogEntry;

let fetchMock: ReturnType<typeof vi.fn>;
const lastUrl = () => String(fetchMock.mock.calls.at(-1)![0]);

beforeEach(() => {
  fetchMock = vi.fn(async () => Response.json({ items: [call(1), call(2, { http_status: null, response: null, error: "connection_error" })], total: 2 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("without a fixed filter asks for every call", async () => {
  render(<LogPanel title="Registros" />);
  await screen.findAllByText(labels.log.actions.status);
  expect(lastUrl()).toMatch(/\/log\?limit=50&offset=0$/);
});

it("asks /log with the filter and asks again when the filter changes", async () => {
  const { rerender } = render(<LogPanel title="T" filter={{ note_number: "R-00000001", http_status: 422 }} />);
  await screen.findAllByText(labels.log.actions.status);
  expect(lastUrl()).toMatch(/\/log\?note_number=R-00000001&http_status=422&limit=50&offset=0$/);

  rerender(<LogPanel title="T" filter={{ batch_id: "abc" }} />);
  await vi.waitFor(() => expect(lastUrl()).toMatch(/\/log\?batch_id=abc&limit=50&offset=0$/));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("shows time, note, action, HTTP code and the response of each call", async () => {
  render(<LogPanel title="T" filter={{ batch_id: "b" }} />);
  await screen.findAllByText(labels.log.actions.status);
  expect(screen.getAllByText("28/11/2026, 09:00")).toHaveLength(2);
  expect(screen.getByRole("cell", { name: "200" })).toBeTruthy();
  expect(screen.getByText(labels.log.noResponse)).toBeTruthy();
  expect(screen.getByText(/"status": "IN_TRANSIT"/)).toBeTruthy(); // inside <details>
  expect(screen.getByText("connection_error")).toBeTruthy(); // no response: shows the error
});

it("shows a message when there are no calls and an error when they cannot be read", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  const { rerender } = render(<LogPanel title="T" filter={{ note_number: "R-1" }} />);
  expect(await screen.findByText(labels.log.empty)).toBeTruthy();

  fetchMock.mockResolvedValueOnce(Response.json({ detail: "x" }, { status: 500 }));
  rerender(<LogPanel title="T" filter={{ note_number: "R-2" }} />);
  expect((await screen.findByRole("alert")).textContent).toBe(labels.error.http(500, "x"));
});

it("goes back to the first page when the filter changes", async () => {
  fetchMock.mockImplementation(async () => Response.json({ items: [call(1)], total: 120 }));
  const { rerender } = render(<LogPanel title="T" filter={{ batch_id: "a" }} />);
  await screen.findByText(labels.pager.range(1, 50, 120));
  fireEvent.click(screen.getByRole("button", { name: labels.pager.next }));
  await vi.waitFor(() => expect(lastUrl()).toContain("offset=50"));

  rerender(<LogPanel title="T" filter={{ batch_id: "b" }} />);
  await vi.waitFor(() => expect(lastUrl()).toMatch(/batch_id=b&limit=50&offset=0$/));
});
