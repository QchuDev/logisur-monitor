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
    """The table of shipments. Works on plain or on enriched shipments (see `enrich`)."""
    return [
        {
            "Delivery note": s["note_number"],
            "Tracking ID": s["tracking_id"],
            "Status": s["status"],
            "Estimated delivery": s["estimated_delivery"],
            "Recipient": s.get("recipient"),
            "City": s.get("city"),
            "Province": s.get("province"),
            "Zip code": s.get("zip_code"),
            "Service": s.get("service"),
            "Packages": s.get("packages"),
            "Weight (kg)": s.get("weight_kg"),
            "Declared value": s.get("declared_value"),
            "Checked at": s["checked_at"],
        }
        for s in shipments
    ]


def enrich(shipments: list[dict], request_events: list[dict]) -> list[dict]:
    """Adds to each shipment the fields of the request that created it.

    `request_events` are SENT / ALREADY_EXISTED events, newest first: the newest
    request of a tracking_id wins. A shipment without one keeps those fields empty.
    """
    requests: dict[str, dict] = {}
    for event in request_events:
        request = event["detail"].get("request")
        if request and event["tracking_id"] not in requests:
            requests[event["tracking_id"]] = request
    enriched = []
    for shipment in shipments:
        request = requests.get(shipment["tracking_id"]) or {}
        recipient = request.get("recipient") or {}
        enriched.append({
            **shipment,
            "recipient": recipient.get("name"),
            "city": recipient.get("city"),
            "province": recipient.get("province"),
            "zip_code": recipient.get("zip_code"),
            "service": request.get("service"),
            "packages": request.get("packages"),
            "weight_kg": request.get("weight_kg"),
            "declared_value": request.get("declared_value"),
        })
    return enriched


def options(rows: list[dict], field: str) -> list:
    """The distinct values of a field, to offer as choices."""
    return sorted({row[field] for row in rows if row.get(field) is not None})


def apply_filters(
    rows: list[dict],
    *,
    contains: dict[str, str] | None = None,
    one_of: dict[str, list] | None = None,
    between: dict[str, tuple[float, float]] | None = None,
    delivery: tuple[date, date] | None = None,
) -> list[dict]:
    """Keeps the rows that match every filter that is set; empty filters are ignored.

    A row that lacks the value of an active filter does not match it.
    """

    def keep(row: dict) -> bool:
        for field, needle in (contains or {}).items():
            if needle and needle.strip().lower() not in str(row.get(field) or "").lower():
                return False
        for field, allowed in (one_of or {}).items():
            if allowed and row.get(field) not in allowed:
                return False
        for field, (low, high) in (between or {}).items():
            value = row.get(field)
            if value is None or not low <= value <= high:
                return False
        if delivery:
            eta = row.get("estimated_delivery")
            if not eta or not delivery[0].isoformat() <= eta <= delivery[1].isoformat():
                return False
        return True

    return [row for row in rows if keep(row)]


def status_chart(counts: dict[str, int]) -> list[dict]:
    """Rows for the bar chart, in the order of the statuses."""
    return [{"Status": status, "Shipments": counts.get(status, 0)} for status in STATUSES]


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
