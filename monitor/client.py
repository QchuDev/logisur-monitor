"""HTTP client of the LogiSur bridge backend. Returns plain dicts, as the API sends them."""
import httpx


class BackendError(Exception):
    """The backend could not be reached or answered with an error."""


class BackendClient:
    def __init__(
        self,
        base_url: str,
        transport: httpx.BaseTransport | None = None,
        timeout: float = 120.0,  # a submission calls Expreso once or twice per note
    ):
        self._http = httpx.Client(base_url=base_url, timeout=timeout, transport=transport)

    def _request(self, method: str, path: str, **kwargs):
        try:
            response = self._http.request(method, path, **kwargs)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as exc:
            raise BackendError(f"{exc.response.status_code}: {exc.response.text[:300]}") from exc
        except (httpx.HTTPError, ValueError) as exc:
            raise BackendError(f"cannot reach the backend: {exc}") from exc

    def is_up(self) -> bool:
        try:
            self._request("GET", "/batches", params={"limit": 1})
            return True
        except BackendError:
            return False

    def shipments(self, status: str | None = None) -> list[dict]:
        params = {"status": status} if status else None
        return self._request("GET", "/shipments", params=params)

    def refresh(self) -> dict:
        return self._request("POST", "/shipments/refresh")

    def events(self, type: str | None = None, limit: int = 200) -> list[dict]:
        params = {"limit": limit, **({"type": type} if type else {})}
        return self._request("GET", "/events", params=params)

    def batches(self, limit: int = 50) -> list[dict]:
        return self._request("GET", "/batches", params={"limit": limit})

    def batch(self, batch_id: str) -> dict:
        return self._request("GET", f"/batches/{batch_id}")

    def submit(self, notes: list[dict]) -> dict:
        return self._request("POST", "/shipments", json=notes)
