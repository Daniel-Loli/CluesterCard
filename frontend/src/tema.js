// Tema visual del dashboard: paleta categórica validada para daltonismo
// (un color fijo por segmento, nunca reasignado) y tokens de superficie /
// tinta para modo claro y oscuro.
import { useEffect, useState } from "react";

export const TEMAS = {
  claro: {
    // Un color por cluster, en orden fijo (0..5)
    series: ["#2a78d6", "#1baf7a", "#eda100", "#008300", "#4a3aa7", "#e34948"],
    superficie: "#fcfcfb",
    plano: "#f9f9f7",
    tinta: "#0b0b0b",
    tintaSecundaria: "#52514e",
    silenciado: "#898781",
    grid: "#e1e0d9",
    eje: "#c3c2b7",
    borde: "rgba(11,11,11,0.10)",
    // Par divergente para el heatmap de z-scores (azul ↔ rojo, gris neutro)
    divergente: ["#104281", "#3987e5", "#f0efec", "#e66767", "#c22827"],
  },
  oscuro: {
    series: ["#3987e5", "#199e70", "#c98500", "#008300", "#9085e9", "#e66767"],
    superficie: "#1a1a19",
    plano: "#0d0d0d",
    tinta: "#ffffff",
    tintaSecundaria: "#c3c2b7",
    silenciado: "#898781",
    grid: "#2c2c2a",
    eje: "#383835",
    borde: "rgba(255,255,255,0.10)",
    divergente: ["#86b6ef", "#3987e5", "#383835", "#e66767", "#f0a0a0"],
  },
};

// Hook: detecta el modo del sistema y reacciona si el usuario lo cambia
export function usarTema() {
  const [oscuro, setOscuro] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const alCambiar = (e) => setOscuro(e.matches);
    mq.addEventListener("change", alCambiar);
    return () => mq.removeEventListener("change", alCambiar);
  }, []);

  return { tema: oscuro ? TEMAS.oscuro : TEMAS.claro, oscuro };
}

// Formato de montos y porcentajes en español
export const fmtMonto = (v) =>
  "$" + Number(v).toLocaleString("es-PE", { maximumFractionDigits: 0 });
export const fmtPct = (v) =>
  (100 * v).toLocaleString("es-PE", { maximumFractionDigits: 0 }) + "%";
