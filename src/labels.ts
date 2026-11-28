// Every text the user reads, in Spanish. Components import from here and have no literals.
// Labels of statuses, services and error codes are added with the screens that use them.

export const labels = {
  app: "LogiSur",
  nav: {
    shipments: "Envíos",
    upload: "Cargar",
    history: "Historial",
  },
  connection: {
    checking: "Conectando con el bridge…",
    online: "Conectado al bridge",
    offline: (url: string) => `Sin conexión con el bridge (${url})`,
  },
  empty: {
    shipments: "Todavía no hay envíos.",
    upload: "Acá se cargan los remitos.",
    history: "Todavía no hay operaciones.",
  },
};
