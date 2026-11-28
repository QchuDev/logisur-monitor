import { useEffect, useState } from "react";
import { ApiError } from "./client";

interface State<T> {
  data?: T;
  error?: ApiError;
  loading: boolean;
}

// Runs `load` when `deps` change. The data of the last answer stays while the next one loads,
// and an answer that arrives after the deps changed again is dropped.
export function useApi<T>(load: () => Promise<T>, deps: unknown[]): State<T> {
  const [state, setState] = useState<State<T>>({ loading: true });

  useEffect(() => {
    let active = true;
    setState((current) => ({ data: current.data, loading: true }));
    load().then(
      (data) => active && setState({ data, loading: false }),
      (error) => active && setState({ error, loading: false }),
    );
    return () => {
      active = false;
    };
  }, deps);

  return state;
}
