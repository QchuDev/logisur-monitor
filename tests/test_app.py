"""Smoke tests of the pages, with a backend client that answers from memory."""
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


def sent(id_, number, province, city, service="standard") -> dict:
    return event(id_, "SENT", number, f"AND-{number}", request={
        "external_ref": number, "service": service, "packages": 2, "weight_kg": 10.0,
        "declared_value": 100.0,
        "recipient": {"name": f"Cliente {number}", "city": city, "province": province,
                      "zip_code": "5000"},
    })


@pytest.fixture
def backend(monkeypatch):
    """Patches the client; `calls` records what the pages asked for."""
    calls: list[tuple] = []
    shipments = [
        shipment("IN_TRANSIT", "R-1"), shipment("IN_TRANSIT", "R-2"),
        shipment("DELIVERED", "R-3"), shipment("EXCEPTION", "R-4"),
    ]
    by_type = {
        "SENT": [
            sent(4, "R-4", "Salta", "Salta", "express"),
            sent(3, "R-3", "Córdoba", "Villa María"),
            sent(2, "R-2", "Salta", "Cafayate"),
            sent(1, "R-1", "Córdoba", "Córdoba"),
        ],
        "INVALID": [event(5, "INVALID", "R-9", errors=[
            {"field": "packages", "message": "Input should be greater than or equal to 1"}
        ])],
    }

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
    monkeypatch.setattr(BackendClient, "events",
                        lambda self, type=None, limit=200: by_type.get(type, []))
    monkeypatch.setattr(BackendClient, "batches", lambda self, limit=50: [{
        "batch_id": "0123456789abcdef", "started_at": "2026-11-27T12:00:00+00:00",
        "finished": True, "operation": "submit", "counts": {"SENT": 2, "INVALID": 1},
    }])
    monkeypatch.setattr(BackendClient, "batch", lambda self, batch_id: {
        "batch_id": batch_id, "finished": True, "counts": {}, "events": [],
    })
    monkeypatch.setattr(BackendClient, "submit", fake_submit)
    monkeypatch.setattr(BackendClient, "refresh", fake_refresh)
    return calls


def open_page(page: str | None = None) -> AppTest:
    at = AppTest.from_file(APP, default_timeout=15).run()
    if page:
        at.switch_page(f"views/{page}.py").run()
    return at


def metrics(at: AppTest) -> dict:
    return {m.label: m.value for m in at.metric}


def markdown(at: AppTest) -> str:
    return "\n".join(m.value for m in at.markdown)


# --- Inicio -------------------------------------------------------------------------------


def test_home_is_what_needs_attention(backend):
    at = open_page()

    assert not at.exception
    assert at.header[0].value == "Qué requiere atención"
    # R-4 has a problem, R-9 was not sent, R-1 and R-2 are past their date (2026-10-02).
    assert metrics(at) == {"Envíos con problema": "1", "Remitos sin enviar": "1",
                           "Envíos atrasados": "2"}


def test_home_explains_each_case_in_plain_words(backend):
    text = markdown(open_page())
    assert "**R-4**" in text and "**R-9**" in text
    assert "Datos incompletos: La cantidad de bultos debe ser al menos 1" in text
    assert "Expreso informa un problema con el envío" in text


# --- Envíos -------------------------------------------------------------------------------


def test_shipments_page_has_a_chart_and_cards_instead_of_a_table(backend):
    at = open_page("envios")

    assert not at.exception
    assert at.header[0].value == "Envíos"
    assert at.subheader[0].value == "4 de 4 envíos"
    assert len(at.get("vega_lite_chart")) == 1
    assert len(at.dataframe) == 0
    assert ":red-badge[Con problema]" in markdown(at)


def test_shipments_can_be_searched_and_filtered(backend):
    at = open_page("envios")

    at.multiselect(key="f_province").set_value(["Salta"]).run()
    assert at.subheader[0].value == "2 de 4 envíos"

    at.multiselect(key="f_status").set_value(["EXCEPTION"]).run()
    assert at.subheader[0].value == "1 de 4 envíos"

    at.multiselect(key="f_province").set_value([]).run()
    at.multiselect(key="f_status").set_value([]).run()
    at.text_input(key="f_search").set_value("villa").run()
    assert at.subheader[0].value == "1 de 4 envíos"


def test_a_search_without_matches_says_so(backend):
    at = open_page("envios")
    at.text_input(key="f_search").set_value("nadie").run()
    assert any("Ningún envío coincide" in i.value for i in at.info)


def test_refresh_asks_the_backend(backend):
    at = open_page("envios")

    next(b for b in at.button if b.label == "Actualizar estados").click().run()

    assert ("refresh",) in backend
    assert any("Se actualizaron 4 envíos" in s.value for s in at.success)


# --- Cargar and Historial -----------------------------------------------------------------


def test_the_form_sends_one_note(backend):
    at = open_page("cargar")
    at.text_input(key="note_number").set_value("R-10000999")
    at.selectbox(key="service").select("Urgente")

    next(b for b in at.button if b.label == "Enviar a Expreso").click().run()

    [(_name, notes)] = [c for c in backend if c[0] == "submit"]
    assert (notes[0]["note_number"], notes[0]["service"]) == ("R-10000999", "URGENTE")
    assert metrics(at)["Creados en Expreso"] == "1"
    assert any("Se cargó todo" in s.value for s in at.success)


def test_history_lists_each_batch_with_a_readable_title(backend):
    at = open_page("historial")

    assert not at.exception
    [expander] = at.expander
    assert expander.label == "27/11/2026 09:00 · Carga de remitos · 2 envíos, 1 con problemas"


# --- errors -------------------------------------------------------------------------------


def test_if_the_backend_is_down_the_page_says_so(monkeypatch):
    monkeypatch.setattr(BackendClient, "is_up", lambda self: False)

    at = open_page()

    assert any("No se puede conectar" in e.value for e in at.error)
    assert len(at.header) == 0


def test_a_backend_error_is_shown_not_raised(monkeypatch, backend):
    def broken(self, status=None):
        raise BackendError("500: boom")

    monkeypatch.setattr(BackendClient, "shipments", broken)

    at = open_page()

    assert not at.exception
    assert any("500: boom" in e.value for e in at.error)
