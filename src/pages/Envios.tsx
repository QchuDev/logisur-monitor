import { labels } from "../labels";

export function Envios() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{labels.nav.shipments}</h1>
      <p className="mt-2 text-slate-600">{labels.empty.shipments}</p>
    </section>
  );
}
