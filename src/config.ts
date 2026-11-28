// What changes with the deployment. The URL is fixed at build time (VITE_BACKEND_URL).
export const BACKEND_URL: string = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

// The business day is the Argentine one; dates are shown in this zone.
export const TIME_ZONE = "America/Argentina/Buenos_Aires";

export const PAGE_SIZE = 50;

// The only carrier the monitor loads; the form sends it, the bridge filters by it.
export const CARRIER = "Expreso Andino";

// How often the header checks that the bridge answers.
export const CONNECTION_CHECK_MS = 15_000;
