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


def event(id_, type_, number, tracking_id=None, **detail) -> dict:
    return {
        "id": id_, "batch_id": "0123456789abcdef", "occurred_at": "2026-11-27T12:00:00+00:00",
        "type": type_, "note_number": number, "tracking_id": tracking_id,
        "shipment_status": None, "detail": detail,
    }


def sent(id_, number, province, city, service="standard", packages=1, weight=10.0) -> dict:
    return event(id_, "SENT", number, f"AND-{number}", request={
        "external_ref": number, "service": service, "packages": packages,
        "weight_kg": weight, "declared_value": 100.0,
        "recipient": {"name": f"Customer {number}", "city": city, "province": province,
                      "zip_code": "5000"},
    })


@pytest.fixture
def backend(monkeypatch):
    """Patches the client; `calls` records what the page asked for."""
    calls: list[tuple] = []
    shipments = [
        shipment("IN_TRANSIT", "R-1"), shipment("IN_TRANSIT", "R-2"),
        shipment("DELIVERED", "R-3"), shipment("EXCEPTION", "R-4"),
    ]
    by_type = {
        "SENT": [
            sent(4, "R-4", "Salta", "Salta", "express", 5, 50.0),
            sent(3, "R-3", "Córdoba", "Villa María"),
            sent(2, "R-2", "Salta", "Cafayate", packages=3, weight=30.0),
            sent(1, "R-1", "Córdoba", "Córdoba"),
        ],
        "INVALID": [event(5, "INVALID", "R-9", errors=[{"field": "packages", "message": "bad"}])],
    }

    def fake_events(self, type=None, limit=200):
        return by_type.get(type, [])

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


def go_to(at: AppTest, section: str) -> AppTest:
    return at.sidebar.radio(key="section").set_value(section).run()


def table_rows(at: AppTest) -> int:
    return len(at.dataframe[-1].value)


# --- layout -------------------------------------------------------------------------


def test_the_sections_are_a_vertical_menu_on_the_left_and_there_are_no_tabs(backend):
    at = run()

    assert not at.exception
    assert at.sidebar.radio(key="section").options == ["Shipments", "Problems", "Load", "Batches"]
    assert len(at.tabs) == 0
    assert at.header[0].value == "Shipments"


def test_each_section_has_its_own_content(backend):
    at = run()

    assert [go_to(at, s).header[0].value for s in ("Problems", "Load", "Batches", "Shipments")] == [
        "Problems", "Load", "Batches", "Shipments",
    ]
    assert not at.exception


# --- shipments ------------------------------------------------------------------------


def test_the_shipments_section_has_a_bar_chart_and_a_count_per_status(backend):
    at = run()

    assert len(at.get("vega_lite_chart")) == 1
    assert {m.label: m.value for m in at.metric[:4]} == {
        "Created": "0", "In Transit": "2", "Delivered": "1", "Exception": "1",
    }
    assert at.subheader[0].value == "4 of 4 shipments"
    assert table_rows(at) == 4


def test_a_shipment_with_an_exception_is_called_out(backend):
    at = run()
    assert any("R-4" in e.value for e in at.error)


def test_filter_by_province_narrows_the_table_the_counts_and_the_chart(backend):
    at = run()

    at.multiselect(key="f_province").set_value(["Salta"]).run()

    assert at.subheader[0].value == "2 of 4 shipments"
    assert table_rows(at) == 2
    assert {m.label: m.value for m in at.metric[:4]} == {
        "Created": "0", "In Transit": "1", "Delivered": "0", "Exception": "1",
    }


def test_filters_combine(backend):
    at = run()

    at.multiselect(key="f_province").set_value(["Salta"]).run()
    at.multiselect(key="f_status").set_value(["EXCEPTION"]).run()

    assert at.subheader[0].value == "1 of 4 shipments"


def test_text_filters_match_part_of_the_value_without_caring_about_case(backend):
    at = run()

    at.text_input(key="f_city").set_value("villa").run()

    assert at.subheader[0].value == "1 of 4 shipments"
    assert table_rows(at) == 1


def test_filter_by_service_and_by_delivery_note(backend):
    at = run()

    at.multiselect(key="f_service").set_value(["express"]).run()
    assert at.subheader[0].value == "1 of 4 shipments"

    at.multiselect(key="f_service").set_value([]).run()
    at.text_input(key="f_note").set_value("R-2").run()
    assert at.subheader[0].value == "1 of 4 shipments"


def test_a_filter_with_no_match_says_so(backend):
    at = run()

    at.text_input(key="f_recipient").set_value("nobody").run()

    assert at.subheader[0].value == "0 of 4 shipments"
    assert any("No shipment matches" in i.value for i in at.info)


def test_refresh_asks_the_backend_and_reports_it(backend):
    at = run()

    next(b for b in at.button if b.label == "Refresh statuses").click().run()

    assert ("refresh",) in backend
    assert any("Checked 4 shipments" in s.value for s in at.success)


# --- other sections ---------------------------------------------------------------------


def test_the_problems_section_counts_what_was_recorded(backend):
    at = go_to(run(), "Problems")
    assert any(m.label == "Problems recorded" and m.value == "1" for m in at.metric)


def test_the_form_sends_one_note_with_the_backend_field_names(backend):
    at = go_to(run(), "Load")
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


def test_the_result_of_a_load_has_a_label_for_every_count(backend):
    at = go_to(run(), "Load")
    at.text_input(key="note_number").set_value("R-10000999")

    next(b for b in at.button if b.label == "Send note to Expreso").click().run()

    assert {m.label: m.value for m in at.metric}["Delivery notes received"] == "1"
    assert {m.label: m.value for m in at.metric}["Created in Expreso"] == "1"


# --- errors -----------------------------------------------------------------------------


def test_if_the_backend_is_down_the_page_says_so_and_stops(monkeypatch):
    monkeypatch.setattr(BackendClient, "is_up", lambda self: False)

    at = run()

    assert any("Cannot reach the backend" in e.value for e in at.error)
    assert len(at.sidebar.radio) == 0


def test_a_backend_error_while_loading_is_shown_not_raised(monkeypatch, backend):
    def broken(self, status=None):
        raise BackendError("500: boom")

    monkeypatch.setattr(BackendClient, "shipments", broken)

    at = run()

    assert not at.exception
    assert any("500: boom" in e.value for e in at.error)
