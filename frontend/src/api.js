// URL de la API de predicción (FastAPI en Render).
// En desarrollo apunta a localhost; en producción se define VITE_API_URL
// como variable de entorno del build en Netlify.
export const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
