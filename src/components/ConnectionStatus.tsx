import { useEffect, useState } from "react";
import { getSummary } from "../api/client";
import { BACKEND_URL, CONNECTION_CHECK_MS } from "../config";
import { labels } from "../labels";

type State = "checking" | "online" | "offline";

const styles: Record<State, string> = {
  checking: "bg-slate-100 text-slate-600",
  online: "bg-green-100 text-green-800",
  offline: "bg-red-100 text-red-800",
};

// Asks the bridge for its summary now and every few seconds; no answer, or an error status, counts as down.
export function ConnectionStatus() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let active = true;
    const check = () =>
      getSummary().then(
        () => active && setState("online"),
        () => active && setState("offline"),
      );
    check();
    const timer = setInterval(check, CONNECTION_CHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const text = state === "offline" ? labels.connection.offline(BACKEND_URL) : labels.connection[state];
  return (
    <p role={state === "offline" ? "alert" : "status"} className={`rounded px-3 py-1 text-sm ${styles[state]}`}>
      {text}
    </p>
  );
}
