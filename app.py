"""LogiSur monitor: what needs attention, where the shipments are, and a way to load notes.

    BACKEND_URL=http://localhost:8000 uv run streamlit run app.py
"""
import streamlit as st

from monitor import ui

st.set_page_config(page_title="LogiSur · Envíos", page_icon=":material/local_shipping:",
                   layout="wide")

if not ui.get_client().is_up():
    st.error(
        f"No se puede conectar con el sistema ({ui.BACKEND_URL}). "
        "Hay que levantar el backend de logisur-bridge: ver el README."
    )
    st.stop()

PAGES = [
    st.Page("views/inicio.py", title="Inicio", icon=":material/home:", default=True),
    st.Page("views/envios.py", title="Envíos", icon=":material/local_shipping:"),
    st.Page("views/cargar.py", title="Cargar", icon=":material/upload_file:"),
    st.Page("views/historial.py", title="Historial", icon=":material/history:"),
]
st.navigation(PAGES).run()
