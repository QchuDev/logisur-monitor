import { labels } from "../labels";

export function Historial() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{labels.nav.history}</h1>
      <p className="mt-2 text-slate-600">{labels.empty.history}</p>
    </section>
  );
}
