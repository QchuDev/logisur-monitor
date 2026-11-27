"""Turns what the backend returns into what the screens show. No Streamlit in here.

Everything an employee reads is in Spanish and in plain words: statuses, reasons and dates.
"""
from datetime import date, datetime, timedelta, timezone

STATUSES = ["CREATED", "IN_TRANSIT", "DELIVERED", "EXCEPTION"]
STATUS_LABELS = {
    "CREATED": "Creado",
    "IN_TRANSIT": "En tránsito",
    "DELIVERED": "Entregado",
    "EXCEPTION": "Con problema",
}
STATUS_COLORS = {"CREATED": "gray", "IN_TRANSIT": "blue", "DELIVERED": "green", "EXCEPTION": "red"}
SERVICES = {"Normal": "NORMAL", "Urgente": "URGENTE"}  # form choice -> what the backend expects
SERVICE_LABELS = {"standard": "Normal", "express": "Urgente"}  # what Expreso uses -> label
PROBLEM_TYPES = ["INVALID", "REJECTED", "FAILED"]
PROBLEM_LABELS = {
    "INVALID": "Datos incompletos",
    "REJECTED": "Rechazado por Expreso",
    "FAILED": "No se pudo enviar",
}
OPERATION_LABELS = {"submit": "Carga de remitos", "refresh": "Actualización de estados"}
EVENT_LABELS = {
    "IGNORED": "Otro transportista",
    "INVALID": "Datos incompletos",
    "DUPLICATE": "Repetido",
    "SENT": "Creado en Expreso",
    "ALREADY_EXISTED": "Ya estaba en Expreso",
    "REJECTED": "Rechazado por Expreso",
    "FAILED": "No se pudo enviar",
    "STATUS_CHECKED": "Estado consultado",
    "STATUS_CHECK_FAILED": "No se pudo consultar el estado",
    "BATCH_FINISHED": "Fin del lote",
}
ARGENTINA = timezone(timedelta(hours=-3))  # no daylight saving time

# Field of a note -> how to name it in a sentence.
FIELDS = {
    "recipient.zip_code": "el código postal",
    "recipient.street": "la dirección",
    "recipient.city": "la ciudad",
    "recipient.province": "la provincia",
    "recipient.name": "el destinatario",
    "packages": "la cantidad de bultos",
    "weight_kg": "el peso",
    "declared_value": "el valor declarado",
    "note_number": "el número de remito",
    "note_date": "la fecha",
    "service": "el servicio",
    "customer": "el cliente",
}
SEARCH_FIELDS = ("note_number", "tracking_id", "recipient", "city", "zip_code")


# --- dates ---------------------------------------------------------------------------


def fmt_date(value: str | None) -> str:
    """'2026-10-02' -> '02/10/2026'."""
    return date.fromisoformat(value).strftime("%d/%m/%Y") if value else "—"


def fmt_datetime(value: str | None) -> str:
    """An ISO timestamp, shown in Argentine time: '27/11/2026 09:00'."""
    if not value:
        return "—"
    return datetime.fromisoformat(value).astimezone(ARGENTINA).strftime("%d/%m/%Y %H:%M")


# --- reasons in plain words ------------------------------------------------------------


def explain_field(field: str, message: str) -> str:
    what = FIELDS.get(field, field)
    what_cap = what[:1].upper() + what[1:]
    text = message.lower()
    if "at least 1 character" in text or "required" in text or "missing" in text:
        return f"Falta {what}"
    if "greater than or equal to 1" in text or ">= 1" in text:
        return f"{what_cap} debe ser al menos 1"
    if "greater than 0" in text or "> 0" in text:
        return f"{what_cap} debe ser mayor a 0"
    if "unknown province" in text:
        return "Expreso no reconoce la provincia"
    return f"{what_cap}: {message}"


def explain(event: dict) -> str:
    """Why a note was not sent, so that someone can fix it."""
    detail = event["detail"]
    if event["type"] == "INVALID":
        return "; ".join(explain_field(e["field"], e["message"]) for e in detail["errors"])
    error = detail.get("error") or ""
    if event["type"] == "REJECTED":
        if error.startswith("unknown province"):
            return "Expreso no reconoce la provincia"
        parts = [p.split(": ", 1) for p in error.split("; ") if ": " in p]
        if parts:
            return "; ".join(explain_field(field, message) for field, message in parts)
        return "Expreso rechazó los datos"
    if event["type"] == "FAILED":
        if "connection_error" in error or "provinces_unavailable" in error:
            return "Expreso no respondió. Se puede volver a cargar."
        return "Expreso tuvo un error. Se puede volver a cargar."
    return error or "Error desconocido"


def problem_recipient(event: dict) -> str | None:
    detail = event["detail"]
    raw = (detail.get("raw") or {}).get("destinatario") or {}
    request = (detail.get("request") or {}).get("recipient") or {}
    return raw.get("razon_social") or request.get("name")


# --- shipments ---------------------------------------------------------------------------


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


def is_late(shipment: dict, today: date) -> bool:
    """Should have arrived and has not. A shipment with a problem is counted as a problem."""
    eta = shipment.get("estimated_delivery")
    return (
        shipment["status"] in ("CREATED", "IN_TRANSIT")
        and bool(eta)
        and date.fromisoformat(eta) < today
    )


def status_counts(shipments: list[dict]) -> dict[str, int]:
    counts = dict.fromkeys(STATUSES, 0)
    for shipment in shipments:
        counts[shipment["status"]] = counts.get(shipment["status"], 0) + 1
    return counts


def status_chart(counts: dict[str, int]) -> list[dict]:
    """Rows for the bar chart, in the order of the statuses."""
    return [{"Estado": STATUS_LABELS[s], "Envíos": counts.get(s, 0)} for s in STATUSES]


def options(rows: list[dict], field: str) -> list:
    """The distinct values of a field, to offer as choices."""
    return sorted({row[field] for row in rows if row.get(field) is not None})


def apply_filters(
    rows: list[dict],
    *,
    search: str = "",
    one_of: dict[str, list] | None = None,
    between: dict[str, tuple[float, float]] | None = None,
    delivery: tuple[date, date] | None = None,
) -> list[dict]:
    """Keeps the rows that match every filter that is set; empty filters are ignored.

    `search` looks for the text, ignoring case, in the delivery note, tracking id,
    recipient, city and zip code. A row that lacks the value of an active filter
    does not match it.
    """
    needle = search.strip().lower()

    def keep(row: dict) -> bool:
        if needle and not any(needle in str(row.get(f) or "").lower() for f in SEARCH_FIELDS):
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


# --- what needs attention ---------------------------------------------------------------------


def attention(shipments: list[dict], problem_events: list[dict], today: date) -> list[dict]:
    """What someone has to look at, most urgent first.

    1. Shipments Expreso reports with a problem.
    2. Delivery notes that did not become a shipment, with the reason. A note that
       was sent later (it has a shipment now) is no longer a problem. Only the
       latest problem of each note is shown. `problem_events` come newest first.
    3. Shipments that should have arrived already.
    """
    items = []
    for s in shipments:
        if s["status"] == "EXCEPTION":
            items.append({
                "kind": "exception", "note_number": s["note_number"],
                "who": s.get("recipient"), "where": s.get("city"),
                "what": "Expreso informa un problema con el envío",
                "when": f"Fecha estimada: {fmt_date(s['estimated_delivery'])}",
            })

    shipped = {s["note_number"] for s in shipments}
    seen: set[str] = set()
    for event in problem_events:
        number = event["note_number"]
        if number in shipped or number in seen:
            continue
        seen.add(number)
        items.append({
            "kind": "problem", "note_number": number,
            "who": problem_recipient(event), "where": None,
            "what": f"{PROBLEM_LABELS[event['type']]}: {explain(event)}",
            "when": f"Cargado el {fmt_datetime(event['occurred_at'])}",
        })

    for s in shipments:
        if is_late(s, today):
            items.append({
                "kind": "late", "note_number": s["note_number"],
                "who": s.get("recipient"), "where": s.get("city"),
                "what": f"Atrasado: {STATUS_LABELS[s['status']].lower()}",
                "when": f"Debía llegar el {fmt_date(s['estimated_delivery'])}",
            })
    return items


def attention_counts(items: list[dict]) -> dict[str, int]:
    counts = {"exception": 0, "problem": 0, "late": 0}
    for item in items:
        counts[item["kind"]] += 1
    return counts


# --- history ---------------------------------------------------------------------------------


def batch_title(batch: dict) -> str:
    """One line that says what a batch did."""
    operation = OPERATION_LABELS.get(batch["operation"], "En curso")
    counts = batch["counts"]
    if batch["operation"] == "refresh":
        result = f"{counts.get('STATUS_CHECKED', 0)} estados consultados"
    else:
        created = counts.get("SENT", 0) + counts.get("ALREADY_EXISTED", 0)
        problems = sum(counts.get(t, 0) for t in PROBLEM_TYPES)
        result = f"{created} envíos, {problems} con problemas"
    return f"{fmt_datetime(batch['started_at'])} · {operation} · {result}"


def event_rows(events: list[dict]) -> list[dict]:
    """Every event of a batch, in the order they happened, in plain words."""
    return [
        {
            "Hora": fmt_datetime(e["occurred_at"]),
            "Qué pasó": EVENT_LABELS.get(e["type"], e["type"]),
            "Remito": e["note_number"] or "—",
            "Estado": STATUS_LABELS.get(e["shipment_status"], "—"),
        }
        for e in events
        if e["type"] != "BATCH_FINISHED"
    ]


# --- the form ----------------------------------------------------------------------------------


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
