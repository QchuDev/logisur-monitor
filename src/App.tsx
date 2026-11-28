import { NavLink, Route, Routes } from "react-router";
import { ConnectionStatus } from "./components/ConnectionStatus";
import { labels } from "./labels";
import { Cargar } from "./pages/Cargar";
import { Envios } from "./pages/Envios";
import { Historial } from "./pages/Historial";

const links = [
  { to: "/", text: labels.nav.shipments },
  { to: "/cargar", text: labels.nav.upload },
  { to: "/historial", text: labels.nav.history },
];

export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <nav aria-label="principal" className="fixed inset-y-0 left-0 w-48 overflow-y-auto bg-slate-900 p-4 text-slate-200">
        <p className="mb-6 text-lg font-semibold text-white">{labels.app}</p>
        <ul className="space-y-1">
          {links.map(({ to, text }) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                className={({ isActive }) =>
                  `block rounded px-3 py-2 focus-visible:outline-2 focus-visible:outline-white ${
                    isActive ? "bg-slate-700 text-white" : "hover:bg-slate-800"
                  }`
                }
              >
                {text}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-48 flex min-h-screen min-w-0 flex-col">
        <header className="flex justify-end border-b border-slate-200 bg-white px-6 py-3">
          <ConnectionStatus />
        </header>
        <main className="flex-1 p-6">
          <Routes>
            <Route path="/" element={<Envios />} />
            <Route path="/cargar" element={<Cargar />} />
            <Route path="/historial" element={<Historial />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
