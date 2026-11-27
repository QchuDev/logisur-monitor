"""LogiSur monitor: where the shipments are, what went wrong, and a way to load delivery notes.

    BACKEND_URL=http://localhost:8000 uv run streamlit run app.py
"""
import json
import os
from datetime import date

import streamlit as st

from monitor import summary
from monitor.client import BackendClient, BackendError

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
SECTIONS = ["Shipments", "Problems", "Load", "Batches"]
EVENT_LIMIT = 500  # the most the backend returns in one call
COUNT_LABELS = {
    "received": "Delivery notes received",
    "ignored": "Other carrier",
    "invalid": "Invalid",
    "duplicates": "Repeated",
    "sent": "Created in Expreso",
    "already_existed": "Already in Expreso",
    "rejected": "Rejected",
    "failed": "Failed",
}

st.set_page_config(page_title="LogiSur · Expreso Andino", layout="wide")
client = BackendClient(BACKEND_URL)


def call(function, *args, **kwargs):
    """Calls the backend; if it cannot answer, shows why and stops the page."""
    try:
        return function(*args, **kwargs)
    except BackendError as exc:
        st.error(str(exc))
        st.stop()


def show_result(result: dict) -> None:
    """What a submission did, and the problems it found."""
    keys = [k for k in COUNT_LABELS if k in result]
    for col, key in zip(st.columns(len(keys)), keys, strict=True):
        col.metric(COUNT_LABELS[key], result[key])
    report = call(client.batch, result["batch_id"])
    problems = [e for e in report["events"] if e["type"] in summary.PROBLEM_TYPES]
    if problems:
        st.warning("These delivery notes need attention:")
        st.dataframe(summary.problem_rows(problems), hide_index=True)
    else:
        st.success("Everything that could be sent was sent.")
    st.caption(f"Batch {result['batch_id']}")


def range_filter(label: str, field: str, rows: list[dict], key: str):
    """A slider over the values of a field. None if nothing is narrowed."""
    values = [r[field] for r in rows if r.get(field) is not None]
    if len(set(values)) < 2:
        return None
    low, high = min(values), max(values)
    chosen = st.slider(label, low, high, (low, high), key=key)
    return chosen if chosen != (low, high) else None


def delivery_filter(rows: list[dict]):
    """A date range over the estimated deliveries. None if nothing is narrowed."""
    days = sorted({date.fromisoformat(r["estimated_delivery"]) for r in rows if r["estimated_delivery"]})
    if len(days) < 2:
        return None
    chosen = st.date_input(
        "Estimated delivery", value=(days[0], days[-1]), min_value=days[0],
        max_value=days[-1], key="f_delivery",
    )
    if len(chosen) == 2 and chosen != (days[0], days[-1]):
        return chosen
    return None


def shipments_section() -> None:
    st.header("Shipments")
    if st.button("Refresh statuses", type="primary"):
        with st.spinner("Asking Expreso where each shipment is..."):
            refreshed = call(client.refresh)
        st.success(f"Checked {refreshed['checked']} shipments ({refreshed['failed']} failed).")

    requests = call(client.events, type="SENT", limit=EVENT_LIMIT) + call(
        client.events, type="ALREADY_EXISTED", limit=EVENT_LIMIT
    )
    requests.sort(key=lambda e: e["id"], reverse=True)
    rows = summary.enrich(call(client.shipments), requests)
    if len(requests) >= EVENT_LIMIT:
        st.caption(f"Recipient and package details come from the latest {EVENT_LIMIT} sends.")

    with st.expander("Filters", expanded=True):
        a, b, c, d = st.columns(4)
        note = a.text_input("Delivery note", key="f_note")
        tracking = b.text_input("Tracking ID", key="f_tracking")
        recipient = c.text_input("Recipient", key="f_recipient")
        zip_code = d.text_input("Zip code", key="f_zip")
        a, b, c, d = st.columns(4)
        statuses = a.multiselect("Status", summary.STATUSES, key="f_status")
        provinces = b.multiselect("Province", summary.options(rows, "province"), key="f_province")
        city = c.text_input("City", key="f_city")
        services = d.multiselect("Service", summary.options(rows, "service"), key="f_service")
        a, b, c, d = st.columns(4)
        with a:
            packages = range_filter("Packages", "packages", rows, "f_packages")
        with b:
            weight = range_filter("Weight (kg)", "weight_kg", rows, "f_weight")
        with c:
            value = range_filter("Declared value", "declared_value", rows, "f_value")
        with d:
            delivery = delivery_filter(rows)

    visible = summary.apply_filters(
        rows,
        contains={
            "note_number": note, "tracking_id": tracking, "recipient": recipient,
            "zip_code": zip_code, "city": city,
        },
        one_of={"status": statuses, "province": provinces, "service": services},
        between={
            k: v for k, v in
            {"packages": packages, "weight_kg": weight, "declared_value": value}.items() if v
        },
        delivery=delivery,
    )

    counts = summary.status_counts(visible)
    st.subheader(f"{len(visible)} of {len(rows)} shipments")
    chart, numbers = st.columns([3, 1])
    chart.bar_chart(summary.status_chart(counts), x="Status", y="Shipments", sort=False)
    for status, count in counts.items():
        numbers.metric(status.replace("_", " ").title(), count)

    stuck = [s["note_number"] or s["tracking_id"] for s in visible if s["status"] == "EXCEPTION"]
    if stuck:
        st.error(f"{len(stuck)} shipment(s) with an exception: {', '.join(stuck)}")
    if visible:
        st.dataframe(summary.shipment_rows(visible), hide_index=True)
    elif rows:
        st.info("No shipment matches these filters.")
    else:
        st.info("No shipments yet. Load an export in the Load section.")


def problems_section() -> None:
    st.header("Problems")
    kinds = st.multiselect("Show", summary.PROBLEM_TYPES, default=summary.PROBLEM_TYPES)
    problems = [e for kind in kinds for e in call(client.events, type=kind)]
    problems.sort(key=lambda e: e["id"], reverse=True)
    if problems:
        st.metric("Problems recorded", len(problems))
        st.dataframe(summary.problem_rows(problems), hide_index=True)
    else:
        st.success("No problems recorded.")


def load_section() -> None:
    st.header("Load")
    st.subheader("Upload an export")
    upload = st.file_uploader("LogiSur export (JSON)", type="json")
    if upload is not None:
        try:
            notes = json.load(upload)
        except json.JSONDecodeError:
            notes = None
        if isinstance(notes, list):
            st.caption(f"{len(notes)} delivery notes in the file.")
            if st.button("Send export to Expreso"):
                with st.spinner("Creating the shipments..."):
                    result = call(client.submit, notes)
                show_result(result)
        else:
            st.error("That file is not a JSON list of delivery notes.")

    st.subheader("Load one delivery note")
    with st.form("single_note"):
        left, right = st.columns(2)
        note_number = left.text_input("Delivery note number", placeholder="R-10000999", key="note_number")
        note_date = right.date_input("Date", value=date.today(), key="note_date")
        customer = st.text_input("Customer", key="customer")
        name = st.text_input("Recipient", key="name")
        street = st.text_input("Street", key="street")
        city_col, province_col, zip_col, phone_col = st.columns(4)
        city = city_col.text_input("City", key="city")
        province = province_col.text_input("Province", key="province")
        zip_code = zip_col.text_input("Zip code", key="zip_code")
        phone = phone_col.text_input("Phone (optional)", key="phone")
        pk_col, weight_col, volume_col, value_col, service_col = st.columns(5)
        packages = pk_col.number_input("Packages", min_value=0, value=1, step=1, key="packages")
        weight = weight_col.number_input("Weight (kg)", min_value=0.0, value=1.0, key="weight")
        volume = volume_col.number_input("Volume (m³)", min_value=0.0, value=0.1, key="volume")
        value = value_col.number_input("Declared value", min_value=0.0, value=0.0, key="value")
        service = service_col.selectbox("Service", list(summary.SERVICES), key="service")
        sent = st.form_submit_button("Send note to Expreso")
    if sent:
        note = summary.build_note(
            note_number=note_number, note_date=note_date, customer=customer, name=name,
            street=street, city=city, province=province, zip_code=zip_code, phone=phone,
            packages=int(packages), weight_kg=weight, volume_m3=volume,
            declared_value=value, service=service,
        )
        with st.spinner("Creating the shipment..."):
            result = call(client.submit, [note])
        show_result(result)


def batches_section() -> None:
    st.header("Batches")
    batches = summary.batch_rows(call(client.batches))
    if not batches:
        st.info("Nothing has been sent yet.")
        return
    st.dataframe([{k: v for k, v in b.items() if k != "_id"} for b in batches], hide_index=True)
    labels = {b["_id"]: f"{b['Batch']} · {b['Operation']} · {b['Started']}" for b in batches}
    picked = st.selectbox("Open a batch", list(labels), format_func=labels.get)
    st.dataframe(summary.event_rows(call(client.batch, picked)["events"]), hide_index=True)


if not client.is_up():
    st.error(
        f"Cannot reach the backend at {BACKEND_URL}. "
        "Start it with `uv run uvicorn app.main:app` in the logisur-bridge repository."
    )
    st.stop()

with st.sidebar:
    st.title("LogiSur")
    st.caption("Expreso Andino")
    section = st.radio("Section", SECTIONS, label_visibility="collapsed", key="section")

{
    "Shipments": shipments_section,
    "Problems": problems_section,
    "Load": load_section,
    "Batches": batches_section,
}[section]()
