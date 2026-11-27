"""Pieces the pages share: the backend client and the cards that replace the tables."""
import math
import os

import streamlit as st

from monitor import summary
from monitor.client import BackendClient, BackendError

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
EVENT_LIMIT = 500  # the most the backend returns in one call
RESULT_LABELS = {
    "received": "Remitos recibidos",
    "sent": "Creados en Expreso",
    "already_existed": "Ya estaban en Expreso",
    "ignored": "De otro transportista",
    "duplicates": "Repetidos",
    "invalid": "Datos incompletos",
    "rejected": "Rechazados",
    "failed": "No se pudieron enviar",
}
ATTENTION_ICONS = {"exception": ":red[●]", "problem": ":orange[●]", "late": ":violet[●]"}


@st.cache_resource
def get_client() -> BackendClient:
    return BackendClient(BACKEND_URL)


def call(function, *args, **kwargs):
    """Calls the backend; if it cannot answer, shows why and stops the page."""
    try:
        return function(*args, **kwargs)
    except BackendError as exc:
        st.error(f"El sistema no respondió como se esperaba: {exc}")
        st.stop()


def shipments_with_details() -> list[dict]:
    """The shipments with the recipient and package of the request that created them."""
    client = get_client()
    requests = call(client.events, type="SENT", limit=EVENT_LIMIT) + call(
        client.events, type="ALREADY_EXISTED", limit=EVENT_LIMIT
    )
    requests.sort(key=lambda e: e["id"], reverse=True)
    return summary.enrich(call(client.shipments), requests)


def problem_events() -> list[dict]:
    client = get_client()
    events = [e for t in summary.PROBLEM_TYPES for e in call(client.events, type=t)]
    events.sort(key=lambda e: e["id"], reverse=True)
    return events


def badge(status: str) -> str:
    return f":{summary.STATUS_COLORS[status]}-badge[{summary.STATUS_LABELS[status]}]"


def card_grid(items: list, render, key: str, per_row: int = 3, page_size: int = 12) -> None:
    """Shows the items as cards, a page at a time."""
    pages = max(1, math.ceil(len(items) / page_size))
    page = 1
    if pages > 1:
        page = st.number_input(f"Página (de {pages})", 1, pages, 1, key=f"{key}_page")
    shown = items[(page - 1) * page_size : page * page_size]
    for start in range(0, len(shown), per_row):
        for col, item in zip(st.columns(per_row), shown[start : start + per_row], strict=False):
            with col.container(border=True):
                render(item)


def attention_card(item: dict) -> None:
    st.markdown(f"{ATTENTION_ICONS[item['kind']]} **{item['note_number']}**")
    place = " · ".join(p for p in (item["who"], item["where"]) if p)
    if place:
        st.caption(place)
    st.write(item["what"])
    st.caption(item["when"])


def shipment_card(shipment: dict, today) -> None:
    st.markdown(f"**{shipment['note_number']}** {badge(shipment['status'])}")
    place = " · ".join(p for p in (shipment.get("recipient"), shipment.get("city"),
                                   shipment.get("province")) if p)
    st.caption(place or "Sin datos del destinatario")
    if shipment["status"] == "DELIVERED":
        st.write("Entregado")
    else:
        late = " · :violet[atrasado]" if summary.is_late(shipment, today) else ""
        st.write(f"Llega el {summary.fmt_date(shipment['estimated_delivery'])}{late}")
    details = []
    if shipment.get("service"):
        details.append(f"Servicio {summary.SERVICE_LABELS.get(shipment['service'], shipment['service'])}")
    if shipment.get("packages") is not None:
        details.append(f"{shipment['packages']} bultos")
    if shipment.get("weight_kg") is not None:
        details.append(f"{shipment['weight_kg']:g} kg")
    if details:
        st.caption(" · ".join(details))
    st.caption(f"Actualizado {summary.fmt_datetime(shipment['checked_at'])}")


def show_result(result: dict) -> None:
    """What a load did, and the notes that need fixing."""
    shown = [k for k in RESULT_LABELS if result.get(k)]
    if shown:
        for col, key in zip(st.columns(len(shown)), shown, strict=True):
            col.metric(RESULT_LABELS[key], result[key])
    report = call(get_client().batch, result["batch_id"])
    problems = [e for e in report["events"] if e["type"] in summary.PROBLEM_TYPES]
    if not problems:
        st.success("Se cargó todo lo que se podía cargar.")
        return
    st.warning(f"{len(problems)} remito(s) para corregir:")
    items = summary.attention([], list(reversed(problems)), today=None)
    card_grid(items, attention_card, key="result")
