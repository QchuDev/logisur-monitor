import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { labels } from "../labels";
import { ConnectionStatus } from "../components/ConnectionStatus";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows connected when the bridge answers", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
  render(<ConnectionStatus />);
  expect(screen.getByRole("status").textContent).toBe(labels.connection.checking);
  expect(await screen.findByText(labels.connection.online)).toBeTruthy();
});

it("warns when the bridge does not answer", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  render(<ConnectionStatus />);
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("Sin conexión");
});

it("warns when the bridge answers with an error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
  render(<ConnectionStatus />);
  expect(await screen.findByRole("alert")).toBeTruthy();
});
