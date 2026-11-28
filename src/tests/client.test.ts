import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, buildQuery, getShipments, submitShipments } from "../api/client";

const reply = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("buildQuery", () => {
  it("repeats lists and skips empty values", () => {
    const params = { status: ["CREATED", "EXCEPTION"], q: "", late: false, offset: 0, sort: undefined };
    expect(buildQuery(params)).toBe("?status=CREATED&status=EXCEPTION&late=false&offset=0");
    expect(buildQuery({})).toBe("");
  });
});

describe("request", () => {
  it("returns the JSON and sends the filters in the URL", async () => {
    const fetchMock = reply(200, { items: [], total: 0 });
    vi.stubGlobal("fetch", fetchMock);
    expect(await getShipments({ q: "perez", limit: 50 })).toEqual({ items: [], total: 0 });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/shipments\?q=perez&limit=50$/);
  });

  it("fails with kind network when the bridge does not answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(getShipments({})).rejects.toMatchObject({ kind: "network", status: null });
  });

  it("fails with kind http and the status, with the detail when it is text", async () => {
    vi.stubGlobal("fetch", reply(422, { detail: "bad sort" }));
    const error = await getShipments({}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "http", status: 422, detail: "bad sort" });
  });

  it("keeps the status when the error body is not JSON or the detail is a list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("boom", { status: 500 })));
    await expect(getShipments({})).rejects.toMatchObject({ kind: "http", status: 500, detail: null });
    vi.stubGlobal("fetch", reply(422, { detail: [{ msg: "x" }] }));
    await expect(getShipments({})).rejects.toMatchObject({ status: 422, detail: null });
  });

  it("posts the notes as a JSON list", async () => {
    const fetchMock = reply(200, { batch_id: "b", results: [] });
    vi.stubGlobal("fetch", fetchMock);
    await submitShipments([{ note_number: "R-1" }]);
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe("POST");
    expect(init.body).toBe('[{"note_number":"R-1"}]');
  });
});
