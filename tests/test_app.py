"""Smoke tests of the Streamlit page, with a backend client that answers from memory."""
from pathlib import Path

import pytest
from streamlit.testing.v1 import AppTest

from monitor.client import BackendClient, BackendError

APP = str(Path(__file__).resolve().parent.parent / "app.py")


def shipment(status, number) -> dict:
    return {
        "note_number": number, "tracking_id": f"AND-{number}", "status": status,
        "estimated_delivery": "2026-10-02", "checked_at": "2026-11-27T12:00:00+00:00",
    }


def event(id_, type_, number, **detail) -> dict:
    return {
        "id": id_, "batch_id": "0123456789abcdef", "occurred_at": "2026-11-27T12:00:00+00:00",
        "type": type_, "note_number": number, "tracking_id": None,
        "shipment_status": None, "detail": detail,
    }


@pytest.fixture
def backend(monkeypatch):
    """Patches the client; `calls` records what the page asked for."""
    calls: list[tuple] = []
    shipments = [
        shipment("IN_TRANSIT", "R-1"), shipment("IN_TRANSIT", "R-2"),
        shipment("DELIVERED", "R-3"), shipment("EXCEPTION", "R-4"),
    ]
    problems = {
        "INVALID": [event(5, "INVALID", "R-9", errors=[{"field": "packages", "message": "bad"}])],
        "REJECTED": [], "FAILED": [], "STATUS_CHECK_FAILED": [],
    }

    def fake_events(self, type=None, limit=200):
        return problems[type]

    def fake_submit(self, notes):
        calls.append(("submit", notes))
        return {"batch_id": "b" * 16, "received": len(notes), "ignored": 0, "invalid": 0,
                "duplicates": 0, "sent": len(notes), "already_existed": 0, "rejected": 0,
                "failed": 0}

    def fake_refresh(self):
        calls.append(("refresh",))
        return {"batch_id": "r" * 16, "checked": 4, "failed": 0}

    monkeypatch.setattr(BackendClient, "is_up", lambda self: True)
    monkeypatch.setattr(BackendClient, "shipments", lambda self, status=None: shipments)
    monkeypatch.setattr(BackendClient, "events", fake_events)
    monkeypatch.setattr(BackendClient, "batches", lambda self, limit=50: [{
        "batch_id": "0123456789abcdef", "started_at": "2026-11-27T12:00:00+00:00",
        "finished": True, "operation": "submit", "counts": {"SENT": 2},
    }])
    monkeypatch.setattr(BackendClient, "batch", lambda self, batch_id: {
        "batch_id": batch_id, "finished": True, "counts": {}, "events": [],
    })
    monkeypatch.setattr(BackendClient, "submit", fake_submit)
    monkeypatch.setattr(BackendClient, "refresh", fake_refresh)
    return calls


def run() -> AppTest:
    return AppTest.from_file(APP, default_timeout=15).run()


def test_the_page_shows_a_count_per_status(backend):
    at = run()

    assert not at.exception
    assert {m.label: m.value for m in at.metric[:4]} == {
        "Created": "0", "In Transit": "2", "Delivered": "1", "Exception": "1",
    }


def test_a_shipment_with_an_exception_is_called_out(backend):
    at = run()
    assert any("R-4" in e.value for e in at.error)


def test_the_problems_tab_shows_the_reason(backend):
    at = run()
    assert any(m.label == "Problems recorded" and m.value == "1" for m in at.metric)


def test_refresh_asks_the_backend_and_reports_it(backend):
    at = run()

    next(b for b in at.button if b.label == "Refresh statuses").click().run()

    assert ("refresh",) in backend
    assert any("Checked 4 shipments" in s.value for s in at.success)


def test_the_form_sends_one_note_with_the_backend_field_names(backend):
    at = run()
    at.text_input(key="note_number").set_value("R-10000999")
    at.text_input(key="customer").set_value("Textil")
    at.selectbox(key="service").select("Urgent")

    next(b for b in at.button if b.label == "Send note to Expreso").click().run()

    [(_name, notes)] = [c for c in backend if c[0] == "submit"]
    assert len(notes) == 1
    assert notes[0]["note_number"] == "R-10000999"
    assert notes[0]["service"] == "URGENTE"
    assert notes[0]["recipient"]["phone"] is None
    assert any("Everything that could be sent was sent" in s.value for s in at.success)


def test_if_the_backend_is_down_the_page_says_so_and_stops(monkeypatch):
    monkeypatch.setattr(BackendClient, "is_up", lambda self: False)

    at = run()

    assert any("Cannot reach the backend" in e.value for e in at.error)
    assert len(at.tabs) == 0


def test_a_backend_error_while_loading_is_shown_not_raised(monkeypatch, backend):
    def broken(self, status=None):
        raise BackendError("500: boom")

    monkeypatch.setattr(BackendClient, "shipments", broken)

    at = run()

    assert not at.exception
    assert any("500: boom" in e.value for e in at.error)
