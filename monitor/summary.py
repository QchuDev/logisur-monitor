"""Turns what the backend returns into what the screens show. No Streamlit in here."""
from datetime import date

STATUSES = ["CREATED", "IN_TRANSIT", "DELIVERED", "EXCEPTION"]
PROBLEM_TYPES = ["INVALID", "REJECTED", "FAILED", "STATUS_CHECK_FAILED"]
SERVICES = {"Normal": "NORMAL", "Urgent": "URGENTE"}  # what the backend expects


def status_counts(shipments: list[dict]) -> dict[str, int]:
    counts = dict.fromkeys(STATUSES, 0)
    for shipment in shipments:
        counts[shipment["status"]] = counts.get(shipment["status"], 0) + 1
    return counts


def shipment_rows(shipments: list[dict]) -> list[dict]:
    return [
        {
            "Delivery note": s["note_number"],
            "Tracking ID": s["tracking_id"],
            "Status": s["status"],
            "Estimated delivery": s["estimated_delivery"],
            "Checked at": s["checked_at"],
        }
        for s in shipments
    ]


def problem_reason(event: dict) -> str:
    """Why the event is a problem, in one line."""
    detail = event["detail"]
    if event["type"] == "INVALID":
        return "; ".join(f"{e['field']}: {e['message']}" for e in detail["errors"])
    reason = detail.get("error")
    if detail.get("http_status"):
        reason = f"{reason or 'error'} (HTTP {detail['http_status']})"
    return reason or "unknown"


def problem_rows(events: list[dict]) -> list[dict]:
    return [
        {
            "Delivery note": e["note_number"] or e["tracking_id"],
            "Problem": e["type"],
            "Reason": problem_reason(e),
            "Batch": e["batch_id"][:8],
            "When": e["occurred_at"],
        }
        for e in events
    ]


def batch_rows(batches: list[dict]) -> list[dict]:
    return [
        {
            "Batch": b["batch_id"][:8],
            "Started": b["started_at"],
            "Operation": b["operation"] or "(open)",
            "Finished": "yes" if b["finished"] else "no",
            "Events": ", ".join(f"{k} {v}" for k, v in sorted(b["counts"].items())),
            "_id": b["batch_id"],
        }
        for b in batches
    ]


def build_note(
    *,
    note_number: str,
    note_date: date,
    customer: str,
    name: str,
    street: str,
    city: str,
    province: str,
    zip_code: str,
    phone: str,
    packages: int,
    weight_kg: float,
    volume_m3: float,
    declared_value: float,
    service: str,
    carrier: str = "Expreso Andino",
) -> dict:
    """One delivery note, with the English field names the backend accepts."""
    return {
        "note_number": note_number.strip(),
        "note_date": note_date.isoformat(),
        "customer": customer,
        "recipient": {
            "name": name, "street": street, "city": city,
            "province": province, "zip_code": zip_code, "phone": phone or None,
        },
        "packages": packages,
        "weight_kg": weight_kg,
        "volume_m3": volume_m3,
        "declared_value": declared_value,
        "carrier": carrier,
        "service": SERVICES[service],
    }


def event_rows(events: list[dict]) -> list[dict]:
    """Every event of a batch, in the order they happened."""
    return [
        {
            "When": e["occurred_at"],
            "Event": e["type"],
            "Delivery note": e["note_number"],
            "Tracking ID": e["tracking_id"],
            "Shipment status": e["shipment_status"],
        }
        for e in events
    ]
