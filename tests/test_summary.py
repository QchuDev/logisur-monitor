from datetime import date

import pytest

from monitor.summary import (
    apply_filters,
    attention,
    attention_counts,
    batch_title,
    build_note,
    enrich,
    event_rows,
    explain,
    fmt_date,
    fmt_datetime,
    is_late,
    options,
    status_chart,
    status_counts,
)

TODAY = date(2026, 10, 5)


def shipment(status: str, number="R-1", eta="2026-10-02") -> dict:
    return {
        "note_number": number, "tracking_id": f"AND-{number}", "status": status,
        "estimated_delivery": eta, "checked_at": "2026-11-27T12:00:00+00:00",
    }


def event(type_, number, id_=1, **detail) -> dict:
    return {"id": id_, "type": type_, "note_number": number, "tracking_id": None,
            "batch_id": "b" * 16, "occurred_at": "2026-11-27T12:00:00+00:00", "detail": detail}


# --- dates -------------------------------------------------------------------------------


def test_dates_are_shown_day_first():
    assert fmt_date("2026-10-02") == "02/10/2026"
    assert fmt_date(None) == "—"


def test_timestamps_are_shown_in_argentine_time():
    assert fmt_datetime("2026-11-27T12:00:00+00:00") == "27/11/2026 09:00"
    assert fmt_datetime("2026-11-27T02:30:00+00:00") == "26/11/2026 23:30"
    assert fmt_datetime(None) == "—"


# --- reasons in plain words ---------------------------------------------------------------


@pytest.mark.parametrize(
    ("errors", "expected"),
    [
        ([{"field": "recipient.zip_code", "message": "String should have at least 1 character"}],
         "Falta el código postal"),
        ([{"field": "recipient.street", "message": "String should have at least 1 character"}],
         "Falta la dirección"),
        ([{"field": "packages", "message": "Input should be greater than or equal to 1"}],
         "La cantidad de bultos debe ser al menos 1"),
        ([{"field": "weight_kg", "message": "Input should be greater than 0"}],
         "El peso debe ser mayor a 0"),
        ([{"field": "other", "message": "odd"}], "Other: odd"),
    ],
)
def test_invalid_notes_are_explained(errors, expected):
    assert explain(event("INVALID", "R-1", errors=errors)) == expected


def test_several_errors_are_joined():
    errors = [
        {"field": "recipient.zip_code", "message": "String should have at least 1 character"},
        {"field": "packages", "message": "Input should be greater than or equal to 1"},
    ]
    assert explain(event("INVALID", "R-1", errors=errors)) == (
        "Falta el código postal; La cantidad de bultos debe ser al menos 1"
    )


def test_rejections_and_failures_are_explained():
    assert explain(event("REJECTED", "R-1", error="unknown province: 'Atlantis'")) == (
        "Expreso no reconoce la provincia"
    )
    assert explain(event("REJECTED", "R-1", error="recipient.zip_code: required")) == (
        "Falta el código postal"
    )
    assert explain(event("REJECTED", "R-1", error="")) == "Expreso rechazó los datos"
    assert "no respondió" in explain(event("FAILED", "R-1", error="connection_error"))
    assert "tuvo un error" in explain(event("FAILED", "R-1", error="service_unavailable"))


# --- shipments ---------------------------------------------------------------------------------

REQUEST = {
    "service": "express", "packages": 3, "weight_kg": 12.5, "declared_value": 900.0,
    "recipient": {"name": "Ferretería", "city": "Salta", "province": "Salta", "zip_code": "4400"},
}


def sent(tracking_id, **request) -> dict:
    return {"type": "SENT", "tracking_id": tracking_id, "detail": {"request": request}}


def rows() -> list[dict]:
    other = {**REQUEST, "service": "standard", "packages": 1, "weight_kg": 2.0,
             "recipient": {**REQUEST["recipient"], "province": "Córdoba", "city": "Villa María"}}
    return enrich(
        [shipment("IN_TRANSIT", "R-1"), shipment("EXCEPTION", "R-2"), shipment("DELIVERED", "R-3")],
        [sent("AND-R-1", **REQUEST), sent("AND-R-2", **other)],
    )


def test_enrich_adds_the_fields_of_the_request_and_leaves_them_empty_without_one():
    first, _, third = rows()
    assert (first["recipient"], first["city"], first["province"], first["service"]) == (
        "Ferretería", "Salta", "Salta", "express",
    )
    assert third["recipient"] is None and third["packages"] is None


def test_enrich_uses_the_newest_request():
    newest_first = [sent("AND-R-1", **{**REQUEST, "packages": 9}), sent("AND-R-1", **REQUEST)]
    assert enrich([shipment("IN_TRANSIT", "R-1")], newest_first)[0]["packages"] == 9


def test_late_means_not_delivered_and_past_its_date():
    assert is_late(shipment("IN_TRANSIT", eta="2026-10-02"), TODAY)
    assert is_late(shipment("CREATED", eta="2026-10-04"), TODAY)
    assert not is_late(shipment("IN_TRANSIT", eta="2026-10-05"), TODAY)
    assert not is_late(shipment("DELIVERED", eta="2026-10-02"), TODAY)
    assert not is_late(shipment("EXCEPTION", eta="2026-10-02"), TODAY)


def test_search_looks_in_several_fields_ignoring_case():
    assert [r["note_number"] for r in apply_filters(rows(), search="VILLA")] == ["R-2"]
    assert [r["note_number"] for r in apply_filters(rows(), search="4400")] == ["R-1", "R-2"]
    assert [r["note_number"] for r in apply_filters(rows(), search="r-3")] == ["R-3"]
    assert apply_filters(rows(), search="  ") == rows()


def test_filters_combine_and_a_missing_value_does_not_match():
    assert [r["note_number"] for r in apply_filters(rows(), one_of={"province": ["Salta"]})] == ["R-1"]
    kept = apply_filters(rows(), search="4400", one_of={"status": ["EXCEPTION"]})
    assert [r["note_number"] for r in kept] == ["R-2"]
    assert [r["note_number"] for r in apply_filters(rows(), between={"packages": (0, 9)})] == [
        "R-1", "R-2",
    ]
    assert apply_filters(rows(), delivery=(date(2026, 10, 3), date(2026, 10, 9))) == []


def test_options_and_counts():
    assert options(rows(), "province") == ["Córdoba", "Salta"]
    assert status_counts(rows()) == {"CREATED": 0, "IN_TRANSIT": 1, "DELIVERED": 1, "EXCEPTION": 1}
    assert status_chart({"IN_TRANSIT": 2})[1] == {"Estado": "En tránsito", "Envíos": 2}
    assert [r["Estado"] for r in status_chart({})] == [
        "Creado", "En tránsito", "Entregado", "Con problema",
    ]


# --- what needs attention ---------------------------------------------------------------------


def test_attention_lists_problems_then_unsent_notes_then_late_shipments():
    shipments = rows()
    problems = [event("INVALID", "R-9", errors=[
        {"field": "recipient.zip_code", "message": "String should have at least 1 character"}
    ], raw={"destinatario": {"razon_social": "Kiosco"}})]

    items = attention(shipments, problems, TODAY)

    assert [(i["kind"], i["note_number"]) for i in items] == [
        ("exception", "R-2"), ("problem", "R-9"), ("late", "R-1"),
    ]
    assert items[1]["what"] == "Datos incompletos: Falta el código postal"
    assert items[1]["who"] == "Kiosco"
    assert items[2]["when"] == "Debía llegar el 02/10/2026"
    assert attention_counts(items) == {"exception": 1, "problem": 1, "late": 1}


def test_a_note_that_was_sent_later_is_no_longer_a_problem():
    problems = [event("FAILED", "R-1", error="connection_error")]
    assert [i["kind"] for i in attention(rows(), problems, TODAY)] == ["exception", "late"]


def test_only_the_latest_problem_of_a_note_is_shown():
    problems = [
        event("REJECTED", "R-9", id_=2, error="unknown province: 'x'"),
        event("FAILED", "R-9", id_=1, error="connection_error"),
    ]
    [item] = attention([], problems, TODAY)
    assert item["what"] == "Rechazado por Expreso: Expreso no reconoce la provincia"


def test_nothing_needs_attention():
    assert attention([shipment("DELIVERED")], [], TODAY) == []


# --- history and the form ------------------------------------------------------------------------


def test_batch_title_says_what_the_batch_did():
    submit = {"started_at": "2026-11-27T12:00:00+00:00", "operation": "submit",
              "counts": {"SENT": 18, "ALREADY_EXISTED": 2, "INVALID": 3, "IGNORED": 27}}
    refresh = {"started_at": "2026-11-27T12:00:00+00:00", "operation": "refresh",
               "counts": {"STATUS_CHECKED": 20}}
    assert batch_title(submit) == "27/11/2026 09:00 · Carga de remitos · 20 envíos, 3 con problemas"
    assert batch_title(refresh) == "27/11/2026 09:00 · Actualización de estados · 20 estados consultados"
    assert "En curso" in batch_title({**submit, "operation": None})


def test_event_rows_are_in_plain_words_and_skip_the_closing():
    events = [
        {**event("STATUS_CHECKED", "R-1"), "shipment_status": "DELIVERED"},
        {**event("BATCH_FINISHED", None), "shipment_status": None},
    ]
    assert event_rows(events) == [{
        "Hora": "27/11/2026 09:00", "Qué pasó": "Estado consultado",
        "Remito": "R-1", "Estado": "Entregado",
    }]


def test_build_note_uses_the_names_the_backend_accepts():
    note = build_note(
        note_number=" R-10000001 ", note_date=date(2026, 9, 30), customer="Textil",
        name="Ferretería", street="Sarmiento 1", city="Córdoba", province="Córdoba",
        zip_code="5000", phone="", packages=2, weight_kg=10.5, volume_m3=0.5,
        declared_value=100.0, service="Urgente",
    )
    assert (note["note_number"], note["note_date"], note["service"]) == (
        "R-10000001", "2026-09-30", "URGENTE",
    )
    assert note["carrier"] == "Expreso Andino"
    assert note["recipient"]["phone"] is None
