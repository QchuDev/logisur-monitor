from datetime import date

import streamlit as st

from monitor import summary, ui

st.header("Qué requiere atención")

items = summary.attention(ui.shipments_with_details(), ui.problem_events(), date.today())
counts = summary.attention_counts(items)

exception, problem, late = st.columns(3)
exception.metric("Envíos con problema", counts["exception"],
                 help="Expreso informa un problema con el envío.")
problem.metric("Remitos sin enviar", counts["problem"],
               help="No llegaron a Expreso: faltan datos, Expreso los rechazó o no respondió.")
late.metric("Envíos atrasados", counts["late"], help="Ya pasó la fecha estimada de entrega.")

if items:
    ui.card_grid(items, ui.attention_card, key="attention")
else:
    st.success("Todo en orden: no hay nada que requiera atención.")
