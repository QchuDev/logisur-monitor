import json
from datetime import date

import streamlit as st

from monitor import summary, ui

st.header("Cargar remitos")

st.subheader("Subir el export del día")
upload = st.file_uploader("Archivo JSON exportado del sistema de LogiSur", type="json")
if upload is not None:
    try:
        notes = json.load(upload)
    except json.JSONDecodeError:
        notes = None
    if isinstance(notes, list):
        st.caption(f"El archivo tiene {len(notes)} remitos.")
        if st.button("Enviar a Expreso", type="primary"):
            with st.spinner("Creando los envíos en Expreso..."):
                result = ui.call(ui.get_client().submit, notes)
            ui.show_result(result)
    else:
        st.error("El archivo no es una lista de remitos en formato JSON.")

st.subheader("Cargar un remito")
with st.form("single_note"):
    left, right = st.columns(2)
    note_number = left.text_input("Número de remito", placeholder="R-10000999", key="note_number")
    note_date = right.date_input("Fecha", value=date.today(), format="DD/MM/YYYY", key="note_date")
    customer = st.text_input("Cliente", key="customer")
    name = st.text_input("Destinatario", key="name")
    street = st.text_input("Dirección", key="street")
    city_col, province_col, zip_col, phone_col = st.columns(4)
    city = city_col.text_input("Ciudad", key="city")
    province = province_col.text_input("Provincia", key="province")
    zip_code = zip_col.text_input("Código postal", key="zip_code")
    phone = phone_col.text_input("Teléfono (opcional)", key="phone")
    pk_col, weight_col, volume_col, value_col, service_col = st.columns(5)
    packages = pk_col.number_input("Bultos", min_value=0, value=1, step=1, key="packages")
    weight = weight_col.number_input("Peso (kg)", min_value=0.0, value=1.0, key="weight")
    volume = volume_col.number_input("Volumen (m³)", min_value=0.0, value=0.1, key="volume")
    value = value_col.number_input("Valor declarado", min_value=0.0, value=0.0, key="value")
    service = service_col.selectbox("Servicio", list(summary.SERVICES), key="service")
    sent = st.form_submit_button("Enviar a Expreso", type="primary")

if sent:
    note = summary.build_note(
        note_number=note_number, note_date=note_date, customer=customer, name=name,
        street=street, city=city, province=province, zip_code=zip_code, phone=phone,
        packages=int(packages), weight_kg=weight, volume_m3=volume,
        declared_value=value, service=service,
    )
    with st.spinner("Creando el envío en Expreso..."):
        result = ui.call(ui.get_client().submit, [note])
    ui.show_result(result)
