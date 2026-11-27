from datetime import date

import streamlit as st

from monitor import summary, ui

st.header("Envíos")

if st.button("Actualizar estados", type="primary", help="Consulta a Expreso dónde está cada envío."):
    with st.spinner("Consultando a Expreso..."):
        refreshed = ui.call(ui.get_client().refresh)
    st.success(f"Se actualizaron {refreshed['checked']} envíos.")

rows = ui.shipments_with_details()

search, statuses, provinces, services = st.columns([2, 1, 1, 1])
text = search.text_input("Buscar", placeholder="Remito, destinatario, ciudad o código postal",
                         key="f_search")
chosen_status = statuses.multiselect("Estado", summary.STATUSES, key="f_status",
                                     format_func=summary.STATUS_LABELS.get)
chosen_province = provinces.multiselect("Provincia", summary.options(rows, "province"),
                                        key="f_province")
chosen_service = services.multiselect(
    "Servicio", summary.options(rows, "service"), key="f_service",
    format_func=lambda s: summary.SERVICE_LABELS.get(s, s),
)

between, delivery = {}, None
with st.expander("Más filtros"):
    for label, field, column in zip(
        ("Bultos", "Peso (kg)", "Valor declarado"),
        ("packages", "weight_kg", "declared_value"),
        st.columns(3),
        strict=True,
    ):
        values = [r[field] for r in rows if r.get(field) is not None]
        if len(set(values)) > 1:
            low, high = min(values), max(values)
            picked = column.slider(label, low, high, (low, high), key=f"f_{field}")
            if picked != (low, high):
                between[field] = picked
    days = sorted({date.fromisoformat(r["estimated_delivery"]) for r in rows
                   if r["estimated_delivery"]})
    if len(days) > 1:
        picked = st.date_input("Fecha estimada de entrega", (days[0], days[-1]),
                               min_value=days[0], max_value=days[-1], format="DD/MM/YYYY",
                               key="f_delivery")
        if len(picked) == 2 and tuple(picked) != (days[0], days[-1]):
            delivery = tuple(picked)

visible = summary.apply_filters(
    rows, search=text, between=between, delivery=delivery,
    one_of={"status": chosen_status, "province": chosen_province, "service": chosen_service},
)

st.subheader(f"{len(visible)} de {len(rows)} envíos")
st.bar_chart(summary.status_chart(summary.status_counts(visible)), x="Estado", y="Envíos",
             sort=False, height=220)

today = date.today()
if visible:
    ui.card_grid(visible, lambda s: ui.shipment_card(s, today), key="shipments")
elif rows:
    st.info("Ningún envío coincide con los filtros.")
else:
    st.info("Todavía no hay envíos. Cargá un export en la sección Cargar.")
