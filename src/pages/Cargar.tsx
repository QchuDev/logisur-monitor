import { labels } from "../labels";

export function Cargar() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{labels.nav.upload}</h1>
      <p className="mt-2 text-slate-600">{labels.empty.upload}</p>
    </section>
  );
}
