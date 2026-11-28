import { TIME_ZONE } from "./config";
import { labels } from "./labels";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const dateTimeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// "2026-10-02" -> "02/10/2026". It is a day, not a moment: noon UTC is the same day in Argentina.
export const formatDate = (day: string | null) =>
  day ? dateFormat.format(new Date(`${day}T12:00:00Z`)) : labels.none;

// A timestamp of the bridge, in Argentine time: "27/11/2026, 09:00".
export const formatDateTime = (moment: string | null) =>
  moment ? dateTimeFormat.format(new Date(moment)) : labels.none;
