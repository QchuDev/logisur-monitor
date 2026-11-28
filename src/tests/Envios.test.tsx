import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Shipment } from "../api/types";
import { labels } from "../labels";
import { Envios } from "../pages/Envios";

const summary = {
  total: 120,
  by_status: { CREATED: 5, IN_TRANSIT: 6, DELIVERED: 7, EXCEPTION: 2, unchecked: 0 },
  late: 3,
  attention: 5,
  provinces: ["Córdoba", "Mendoza"],
  services: ["express", "standard"],
};
const shipment = { note_number: "R-00000001", tracking_id: "T1", recipient_name: "Ana", city: "Rosario",
  province: "Santa Fe", service: "standard", status: "CREATED", estimated_delivery: "2026-10-02", late: true } as Shipment;

let shipmentsReply: () => Response;
let fetchMock: ReturnType<typeof vi.fn>;

// The URLs asked of /shipments, as text after the host.
const shipmentUrls = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((u) => /\/shipments\?/.test(u));
const lastShipmentUrl = () => shipmentUrls().at(-1)!;

beforeEach(() => {
  shipmentsReply = () => Response.json({ items: [shipment], total: 120 });
  fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/shipments/summary")) return Response.json(summary);
    if (url.includes("/unsent")) return Response.json({ items: [], total: 4 });
    return shipmentsReply();
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("asks for the first page, newest first, and shows the counters", async () => {
  render(<Envios />);
  expect(await screen.findByText("Ana")).toBeTruthy();
  expect(lastShipmentUrl()).toMatch(/\/shipments\?sort=-created&limit=50&offset=0$/);
  expect(screen.getByRole("button", { name: /Atrasados/ }).textContent).toContain("3");
  expect((await screen.findByRole("button", { name: /Sin enviar/ })).textContent).toContain("4");
  expect(screen.getByText("02/10/2026")).toBeTruthy();
});

it("asks with the filter when a select changes, and goes back to the first page", async () => {
  render(<Envios />);
  await screen.findByText("Ana");
  fireEvent.click(screen.getByRole("button", { name: labels.pager.next }));
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("offset=50"));

  fireEvent.change(screen.getByLabelText(labels.shipments.filters.province), { target: { value: "Córdoba" } });
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("province=C%C3%B3rdoba"));
  expect(lastShipmentUrl()).toContain("offset=0");

  fireEvent.change(screen.getByLabelText(labels.shipments.filters.service), { target: { value: "express" } });
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("service=express"));
  expect(lastShipmentUrl()).toContain("province=C%C3%B3rdoba");
});

it("filters by a card, and clears the filter when it is clicked again", async () => {
  render(<Envios />);
  await screen.findByText("Ana");
  const problem = screen.getByRole("button", { name: new RegExp(labels.status.EXCEPTION) });
  fireEvent.click(problem);
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("status=EXCEPTION"));
  expect(problem.getAttribute("aria-pressed")).toBe("true");

  fireEvent.click(screen.getByRole("button", { name: new RegExp(labels.shipments.cards.late) }));
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("late=true"));

  fireEvent.click(problem);
  await vi.waitFor(() => expect(lastShipmentUrl()).not.toContain("status="));
});

it("searches after a pause, and sorts by a column in both directions", async () => {
  render(<Envios />);
  await screen.findByText("Ana");
  fireEvent.change(screen.getByLabelText(labels.shipments.filters.search), { target: { value: "perez" } });
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("q=perez"));

  const header = labels.shipments.columns.city;
  fireEvent.click(screen.getByRole("button", { name: header }));
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("sort=city&"));
  expect(screen.getByRole("columnheader", { name: new RegExp(header) }).getAttribute("aria-sort")).toBe("ascending");
  fireEvent.click(screen.getByRole("button", { name: new RegExp(header) }));
  await vi.waitFor(() => expect(lastShipmentUrl()).toContain("sort=-city&"));
});

it("shows a message when there are no shipments, and another when a filter leaves none", async () => {
  shipmentsReply = () => Response.json({ items: [], total: 0 });
  render(<Envios />);
  expect(await screen.findByText(labels.shipments.emptyAll)).toBeTruthy();
  fireEvent.change(screen.getByLabelText(labels.shipments.filters.status), { target: { value: "DELIVERED" } });
  expect(await screen.findByText(labels.shipments.empty)).toBeTruthy();
});

it("shows an error when the shipments cannot be read", async () => {
  shipmentsReply = () => Response.json({ detail: "boom" }, { status: 500 });
  render(<Envios />);
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe(labels.error.http(500, "boom"));
});

it("refreshes the statuses and reads everything again", async () => {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") return Response.json({ batch_id: "b", checked: 9, failed: 1 });
    if (url.includes("/shipments/summary")) return Response.json(summary);
    if (url.includes("/unsent")) return Response.json({ items: [], total: 0 });
    if (url.includes("/log")) return Response.json({ items: [], total: 0 });
    return shipmentsReply();
  });
  render(<Envios />);
  await screen.findByText("Ana");
  const before = shipmentUrls().length;
  fireEvent.click(screen.getByRole("button", { name: labels.shipments.refresh }));
  expect(await screen.findByText(labels.shipments.refreshed(9, 1))).toBeTruthy();
  await vi.waitFor(() => expect(shipmentUrls().length).toBeGreaterThan(before));
  // the panel shows the calls of that refresh
  expect(await screen.findByText(labels.log.forRefresh)).toBeTruthy();
  await vi.waitFor(() => expect(String(fetchMock.mock.calls.map(([u]) => u).filter((u) => /\/log\?/.test(u)).at(-1))).toMatch(/\/log\?batch_id=b&/));
});

it("shows the calls of the chosen shipment at the end of the page", async () => {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("/shipments/summary")) return Response.json(summary);
    if (url.includes("/unsent")) return Response.json({ items: [], total: 0 });
    if (url.includes("/log")) return Response.json({ items: [], total: 0 });
    return shipmentsReply();
  });
  render(<Envios />);
  expect(await screen.findByText(labels.log.none)).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "R-00000001" }));
  expect(await screen.findByText(labels.log.forNote("R-00000001"))).toBeTruthy();
  await vi.waitFor(() => expect(fetchMock.mock.calls.map(([u]) => String(u)).some((u) => /\/log\?note_number=R-00000001&limit=50/.test(u))).toBe(true));
});

it("lists the unsent notes with the reason in Spanish", async () => {
  const note = { note_number: "R-00000009", recipient_name: "Luis", batch_id: "b", last_attempt_at: "2026-11-28T12:00:00Z",
    http_status: 422, attempts: 1, reason: "bad", errors: [{ field: "recipient.zip_code", code: "rejected_by_expreso", message: "must be 4 digits" }] };
  const other = { ...note, note_number: "R-00000010", http_status: null, errors: [], reason: "connection_error" };
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("/shipments/summary")) return Response.json(summary);
    if (url.includes("/unsent")) return Response.json({ items: [note, other], total: 2 });
    return shipmentsReply();
  });
  render(<Envios />);
  fireEvent.click(await screen.findByRole("button", { name: /Sin enviar/ }));
  expect(await screen.findByText("Expreso rechazó el código postal: must be 4 digits")).toBeTruthy();
  expect(screen.getByText("Expreso no respondió")).toBeTruthy();
  expect(screen.getAllByText("28/11/2026, 09:00")).toHaveLength(2);
});
