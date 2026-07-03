// Explorador: filtra los clientes de un segmento, compara la distribución
// de una variable contra toda la cartera y muestra una tabla de clientes.
import { useMemo, useState } from "react";
import Grafico from "./Grafico";
import { fmtMonto, fmtPct } from "../tema";

const VARIABLES = [
  ["monto_compras", "Monto de compras", fmtMonto],
  ["ticket_promedio", "Ticket promedio", fmtMonto],
  ["monto_cash_advance", "Monto de cash advance", fmtMonto],
  ["uso_linea", "Uso de línea", fmtPct],
  ["ratio_pago_minimo", "Pagos / pago mínimo", (v) => v.toFixed(1) + "x"],
  ["pct_pago_total", "% meses con pago total", fmtPct],
  ["frecuencia_compras", "Frecuencia de compras", fmtPct],
];

const FILAS_TABLA = 60;

// Histograma en % del grupo, para comparar grupos de distinto tamaño
function histograma(valores, bordes) {
  const conteo = new Array(bordes.length - 1).fill(0);
  valores.forEach((v) => {
    let i = bordes.findIndex((b, k) => k > 0 && v <= b) - 1;
    if (i < 0) i = v <= bordes[0] ? 0 : bordes.length - 2;
    conteo[i]++;
  });
  return conteo.map((c) => (100 * c) / (valores.length || 1));
}

export default function Explorador({ clientes, perfiles, tema }) {
  const [cluster, setCluster] = useState(0);
  const [variable, setVariable] = useState("monto_compras");

  const perfil = perfiles.find((p) => p.cluster === cluster);
  const [, etiquetaVar, fmtVar] = VARIABLES.find(([v]) => v === variable);
  const delSegmento = useMemo(
    () => clientes.filter((c) => c.cluster === cluster),
    [clientes, cluster]
  );

  const opcionHistograma = useMemo(() => {
    // Bordes comunes (percentil 98 como tope para que la cola no aplaste
    // el gráfico), mismos bins para segmento y cartera
    const todos = clientes.map((c) => c[variable]).sort((a, b) => a - b);
    const tope = todos[Math.floor(todos.length * 0.98)] || 1;
    const nBins = 24;
    const bordes = Array.from({ length: nBins + 1 }, (_, i) => (tope * i) / nBins);

    const pctCartera = histograma(todos.map((v) => Math.min(v, tope)), bordes);
    const pctSegmento = histograma(
      delSegmento.map((c) => Math.min(c[variable], tope)),
      bordes
    );
    const etiquetas = bordes.slice(0, -1).map((b) => fmtVar(b));

    return {
      backgroundColor: "transparent",
      legend: {
        top: 0,
        textStyle: { color: tema.tintaSecundaria, fontSize: 12 },
        itemWidth: 14,
        itemHeight: 9,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: tema.superficie,
        borderColor: tema.borde,
        textStyle: { color: tema.tinta, fontSize: 12 },
        valueFormatter: (v) => v.toFixed(1) + "% del grupo",
      },
      grid: { left: 45, right: 15, top: 40, bottom: 55 },
      xAxis: {
        type: "category",
        data: etiquetas,
        axisLabel: { color: tema.silenciado, fontSize: 9, rotate: 30 },
        axisLine: { lineStyle: { color: tema.eje } },
      },
      yAxis: {
        type: "value",
        name: "% del grupo",
        nameTextStyle: { color: tema.silenciado },
        axisLabel: { color: tema.silenciado },
        splitLine: { lineStyle: { color: tema.grid, width: 0.6 } },
      },
      series: [
        {
          name: "Toda la cartera",
          type: "bar",
          data: pctCartera,
          barGap: "-100%", // superpuestas, no lado a lado
          itemStyle: { color: tema.grid, borderRadius: [3, 3, 0, 0] },
        },
        {
          name: perfil.nombre,
          type: "bar",
          data: pctSegmento,
          itemStyle: {
            color: tema.series[cluster],
            opacity: 0.85,
            borderRadius: [3, 3, 0, 0],
          },
        },
      ],
    };
  }, [clientes, delSegmento, variable, cluster, tema, perfil, fmtVar]);

  return (
    <section className="tarjeta">
      <h2>Explorador de segmentos</h2>
      <p className="descripcion">
        Elige un segmento y una variable para comparar su distribución contra
        toda la cartera, y revisa los clientes que lo componen.
      </p>

      <div className="filtros">
        <label>
          Segmento
          <select value={cluster} onChange={(e) => setCluster(+e.target.value)}>
            {perfiles.map((p) => (
              <option key={p.cluster} value={p.cluster}>
                {p.cluster}: {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <label>
          Variable
          <select value={variable} onChange={(e) => setVariable(e.target.value)}>
            {VARIABLES.map(([v, etiqueta]) => (
              <option key={v} value={v}>
                {etiqueta}
              </option>
            ))}
          </select>
        </label>
        <span className="resumen-filtro">
          {delSegmento.length.toLocaleString("es-PE")} clientes ·{" "}
          {perfil.pct_cartera}% de la cartera
        </span>
      </div>

      <Grafico opcion={opcionHistograma} alto={300} />

      <h3 className="titulo-tabla">
        Clientes del segmento (primeros {FILAS_TABLA} de{" "}
        {delSegmento.length.toLocaleString("es-PE")})
      </h3>
      <div className="contenedor-tabla">
        <table>
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Compras</th>
              <th>Ticket prom.</th>
              <th>Cash advance</th>
              <th>Uso de línea</th>
              <th>Pagos/mínimo</th>
              <th>% pago total</th>
            </tr>
          </thead>
          <tbody>
            {delSegmento.slice(0, FILAS_TABLA).map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td>
                <td>{fmtMonto(c.monto_compras)}</td>
                <td>{fmtMonto(c.ticket_promedio)}</td>
                <td>{fmtMonto(c.monto_cash_advance)}</td>
                <td>{fmtPct(c.uso_linea)}</td>
                <td>{c.ratio_pago_minimo.toFixed(1)}x</td>
                <td>{fmtPct(c.pct_pago_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
