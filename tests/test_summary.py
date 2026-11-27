from datetime import date

from monitor.summary import (
    batch_rows,
    build_note,
    problem_reason,
    problem_rows,
    shipment_rows,
    status_counts,
)


def shipment(status: str, number="R-1") -> dict:
    return {
        "note_number": number, "tracking_id": f"AND-{number}", "status": status,
        "estimated_delivery": "2026-10-02", "checked_at": "2026-11-27T12:00:00+00:00",
    }


def test_status_counts_has_every_status_even_with_zero():
    assert status_counts([]) == {"CREATED": 0, "IN_TRANSIT": 0, "DELIVERED": 0, "EXCEPTION": 0}


def test_status_counts():
    shipments = [shipment("IN_TRANSIT"), shipment("IN_TRANSIT"), shipment("EXCEPTION")]
    assert status_counts(shipments) == {
        "CREATED": 0, "IN_TRANSIT": 2, "DELIVERED": 0, "EXCEPTION": 1,
    }


def test_shipment_rows():
    [row] = shipment_rows([shipment("DELIVERED", "R-7")])
    assert row == {
        "Delivery note": "R-7", "Tracking ID": "AND-R-7", "Status": "DELIVERED",
        "Estimated delivery": "2026-10-02", "Checked at": "2026-11-27T12:00:00+00:00",
    }


def test_the_reason_of_an_invalid_note_lists_every_field():
    event = {"type": "INVALID", "detail": {"errors": [
        {"field": "recipient.zip_code", "message": "too short"},
        {"field": "packages", "message": "must be >= 1"},
    ]}}
    assert problem_reason(event) == "recipient.zip_code: too short; packages: must be >= 1"


def test_the_reason_of_an_api_problem_includes_the_http_status():
    event = {"type": "REJECTED", "detail": {"error": "recipient.zip_code: required", "http_status": 422}}
    assert problem_reason(event) == "recipient.zip_code: required (HTTP 422)"


def test_the_reason_without_a_response_has_no_http_status():
    event = {"type": "FAILED", "detail": {"error": "connection_error", "http_status": None}}
    assert problem_reason(event) == "connection_error"


def test_the_reason_never_comes_back_empty():
    assert problem_reason({"type": "FAILED", "detail": {}}) == "unknown"


def test_problem_rows_fall_back_to_the_tracking_id_and_shorten_the_batch():
    [row] = problem_rows([{
        "type": "STATUS_CHECK_FAILED", "note_number": None, "tracking_id": "AND9",
        "batch_id": "0123456789abcdef", "occurred_at": "2026-11-27T12:00:00+00:00",
        "detail": {"error": "not_found", "http_status": 404},
    }])
    assert row["Delivery note"] == "AND9"
    assert row["Batch"] == "01234567"
    assert row["Reason"] == "not_found (HTTP 404)"


def test_batch_rows_keep_the_full_id_for_the_lookup():
    [row] = batch_rows([{
        "batch_id": "0123456789abcdef", "started_at": "t", "finished": False,
        "operation": None, "counts": {"SENT": 2, "INVALID": 1},
    }])
    assert (row["Operation"], row["Finished"], row["_id"]) == ("(open)", "no", "0123456789abcdef")
    assert row["Events"] == "INVALID 1, SENT 2"


def test_build_note_uses_the_names_the_backend_accepts():
    note = build_note(
        note_number=" R-10000001 ", note_date=date(2026, 9, 30), customer="Textil",
        name="Ferretería", street="Sarmiento 1", city="Córdoba", province="Córdoba",
        zip_code="5000", phone="", packages=2, weight_kg=10.5, volume_m3=0.5,
        declared_value=100.0, service="Urgent",
    )
    assert note["note_number"] == "R-10000001"
    assert note["note_date"] == "2026-09-30"
    assert note["service"] == "URGENTE"
    assert note["carrier"] == "Expreso Andino"
    assert note["recipient"]["phone"] is None
