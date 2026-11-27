import streamlit as st

from monitor import summary, ui

st.header("Historial")
st.caption("Cada carga de remitos y cada actualización de estados, con lo que pasó en cada paso.")

batches = ui.call(ui.get_client().batches, limit=30)
if not batches:
    st.info("Todavía no se cargó nada.")

for batch in batches:
    with st.expander(summary.batch_title(batch)):
        events = ui.call(ui.get_client().batch, batch["batch_id"])["events"]
        st.dataframe(summary.event_rows(events), hide_index=True, width="stretch")
        st.caption(f"Lote {batch['batch_id']}")
