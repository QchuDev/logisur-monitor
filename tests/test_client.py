import httpx
import pytest

from monitor.client import BackendClient, BackendError


def make_client(handler) -> tuple[BackendClient, list[httpx.Request]]:
    requests: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return handler(request)

    return BackendClient("http://backend.test", transport=httpx.MockTransport(record)), requests


def test_shipments_with_and_without_a_status_filter():
    client, requests = make_client(lambda r: httpx.Response(200, json=[{"tracking_id": "AND1"}]))

    assert client.shipments() == [{"tracking_id": "AND1"}]
    client.shipments(status="EXCEPTION")

    assert str(requests[0].url) == "http://backend.test/shipments"
    assert requests[1].url.params["status"] == "EXCEPTION"


def test_refresh_is_a_post():
    client, requests = make_client(lambda r: httpx.Response(200, json={"checked": 3, "failed": 0}))

    assert client.refresh()["checked"] == 3
    assert (requests[0].method, requests[0].url.path) == ("POST", "/shipments/refresh")


def test_events_pass_the_type_and_the_limit():
    client, requests = make_client(lambda r: httpx.Response(200, json=[]))

    client.events(type="INVALID", limit=50)

    assert dict(requests[0].url.params) == {"type": "INVALID", "limit": "50"}


def test_submit_sends_the_notes_as_the_body():
    client, requests = make_client(lambda r: httpx.Response(200, json={"batch_id": "b1"}))

    assert client.submit([{"note_number": "R-1"}])["batch_id"] == "b1"
    assert requests[0].read() == b'[{"note_number":"R-1"}]'


def test_batch_by_id():
    client, requests = make_client(lambda r: httpx.Response(200, json={"batch_id": "b1"}))
    client.batch("b1")
    assert requests[0].url.path == "/batches/b1"


def test_an_error_status_becomes_a_backend_error_with_the_body():
    client, _ = make_client(lambda r: httpx.Response(422, text="bad body"))

    with pytest.raises(BackendError, match="422: bad body"):
        client.submit([])


def test_a_connection_error_becomes_a_backend_error():
    def handler(request):
        raise httpx.ConnectError("refused")

    client, _ = make_client(handler)

    with pytest.raises(BackendError, match="cannot reach"):
        client.shipments()


def test_is_up():
    up, _ = make_client(lambda r: httpx.Response(200, json=[]))
    down, _ = make_client(lambda r: httpx.Response(500, text="x"))
    assert up.is_up() is True
    assert down.is_up() is False
