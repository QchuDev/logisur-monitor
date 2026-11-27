from datetime import date

from monitor.summary import (
    apply_filters,
    batch_rows,
    build_note,
    enrich,
    options,
    problem_reason,
    problem_rows,
    shipment_rows,
    status_chart,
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
        "Estimated delivery": "2026-10-02", "Recipient": None, "City": None, "Province": None,
        "Zip code": None, "Service": None, "Packages": None, "Weight (kg)": None,
        "Declared value": None, "Checked at": "2026-11-27T12:00:00+00:00",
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


# --- enrich, filters and the chart ------------------------------------------------------


def sent_event(tracking_id, **request) -> dict:
    return {"type": "SENT", "tracking_id": tracking_id, "detail": {"request": request}}


REQUEST = {
    "service": "express", "packages": 3, "weight_kg": 12.5, "declared_value": 900.0,
    "recipient": {"name": "Ferretería", "city": "Salta", "province": "Salta", "zip_code": "4400"},
}


def rows() -> list[dict]:
    shipments = [shipment("IN_TRANSIT", "R-1"), shipment("EXCEPTION", "R-2"),
                 shipment("DELIVERED", "R-3")]
    other = {**REQUEST, "service": "standard", "packages": 1, "weight_kg": 2.0,
             "recipient": {**REQUEST["recipient"], "province": "Córdoba", "city": "Córdoba"}}
    return enrich(shipments, [sent_event("AND-R-1", **REQUEST), sent_event("AND-R-2", **other)])


def test_enrich_adds_the_fields_of_the_request():
    first = rows()[0]
    assert (first["recipient"], first["city"], first["province"], first["zip_code"]) == (
        "Ferretería", "Salta", "Salta", "4400",
    )
    assert (first["service"], first["packages"], first["weight_kg"], first["declared_value"]) == (
        "express", 3, 12.5, 900.0,
    )


def test_enrich_leaves_the_fields_empty_when_there_is_no_request():
    third = rows()[2]
    assert third["recipient"] is None and third["packages"] is None
    assert third["status"] == "DELIVERED"


def test_enrich_uses_the_newest_request_of_a_shipment():
    newest_first = [
        sent_event("AND-R-1", **{**REQUEST, "packages": 9}),
        sent_event("AND-R-1", **REQUEST),
    ]
    assert enrich([shipment("IN_TRANSIT", "R-1")], newest_first)[0]["packages"] == 9


def test_options_are_the_distinct_values_without_the_empty_ones():
    assert options(rows(), "province") == ["Córdoba", "Salta"]


def test_no_filters_keeps_everything():
    assert apply_filters(rows()) == rows()
    assert apply_filters(rows(), contains={"city": ""}, one_of={"province": []}) == rows()


def test_contains_ignores_case_and_matches_part_of_the_value():
    assert [r["note_number"] for r in apply_filters(rows(), contains={"city": "SAL"})] == ["R-1"]
    assert [r["note_number"] for r in apply_filters(rows(), contains={"tracking_id": "r-2"})] == ["R-2"]


def test_one_of_matches_any_of_the_chosen_values():
    chosen = apply_filters(rows(), one_of={"province": ["Salta", "Córdoba"]})
    assert [r["note_number"] for r in chosen] == ["R-1", "R-2"]


def test_a_row_without_the_value_of_an_active_filter_does_not_match():
    assert [r["note_number"] for r in apply_filters(rows(), one_of={"service": ["standard"]})] == ["R-2"]
    assert apply_filters(rows(), between={"packages": (0, 100)}) != rows()
    assert all(r["note_number"] != "R-3" for r in apply_filters(rows(), between={"packages": (0, 100)}))


def test_between_includes_both_ends():
    kept = apply_filters(rows(), between={"weight_kg": (2.0, 12.5)})
    assert [r["note_number"] for r in kept] == ["R-1", "R-2"]
    assert apply_filters(rows(), between={"weight_kg": (3.0, 12.0)}) == []


def test_delivery_range_uses_the_estimated_date():
    assert len(apply_filters(rows(), delivery=(date(2026, 10, 2), date(2026, 10, 2)))) == 3
    assert apply_filters(rows(), delivery=(date(2026, 10, 3), date(2026, 10, 9))) == []


def test_filters_all_have_to_match():
    kept = apply_filters(
        rows(), contains={"city": "salta"}, one_of={"status": ["IN_TRANSIT"]},
        between={"packages": (3, 3)},
    )
    assert [r["note_number"] for r in kept] == ["R-1"]
    assert apply_filters(rows(), contains={"city": "salta"}, one_of={"status": ["EXCEPTION"]}) == []


def test_status_chart_has_every_status_in_order_even_with_zero():
    assert status_chart({"IN_TRANSIT": 2}) == [
        {"Status": "CREATED", "Shipments": 0},
        {"Status": "IN_TRANSIT", "Shipments": 2},
        {"Status": "DELIVERED", "Shipments": 0},
        {"Status": "EXCEPTION", "Shipments": 0},
    ]


def test_shipment_rows_include_the_request_fields_when_enriched():
    [row] = shipment_rows(rows()[:1])
    assert (row["Recipient"], row["Province"], row["Service"], row["Packages"]) == (
        "Ferretería", "Salta", "express", 3,
    )
