// Perfiles de segmento: tarjetas con la lectura de negocio de cada cluster
// y heatmap de z-scores (cuántas desviaciones estándar se aleja cada
// segmento del cliente promedio en cada rasgo).
import { useMemo } from "react";
import Grafico from "./Grafico";
import { fmtMonto, fmtPct } from "../tema";

// Etiquetas legibles de las features (mismo orden que el pipeline)
const RASGOS = [
  ["z_frecuencia_compras", "Frecuencia compras"],
  ["z_trx_compras", "Nº transacciones"],
  ["z_monto_compras", "Monto compras"],
  ["z_ticket_promedio", "Ticket promedio"],
  ["z_prop_cuotas", "% en cuotas"],
  ["z_monto_cash_advance", "Monto cash advance"],
  ["z_frecuencia_cash_advance", "Frec. cash advance"],
  ["z_ratio_cash_advance", "Mezcla efectivo"],
  ["z_uso_linea", "Uso de línea"],
  ["z_ratio_pago_minimo", "Pagos / mínimo"],
  ["z_pct_pago_total", "% pago total"],
  ["z_actividad", "Actividad"],
];

export default function Perfiles({ perfiles, tema }) {
  const opcionHeatmap = useMemo(() => {
    const datos = [];
    perfiles.forEach((p, fila) => {
      RASGOS.forEach(([clave], col) => {
        datos.push([col, fila, p[clave]]);
      });
    });

    return {
      backgroundColor: "transparent",
      tooltip: {
        backgroundColor: tema.superficie,
        borderColor: tema.borde,
        textStyle: { color: tema.tinta, fontSize: 12 },
        formatter: (p) =>
          `<b>${perfiles[p.value[1]].nombre}</b><br/>` +
          `${RASGOS[p.value[0]][1]}: ${p.value[2] > 0 ? "+" : ""}${p.value[2].toFixed(2)}σ vs promedio`,
      },
      grid: { left: 210, right: 90, top: 10, bottom: 80 },
      xAxis: {
        type: "category",
        data: RASGOS.map(([, e]) => e),
        axisLabel: { color: tema.silenciado, rotate: 38, fontSize: 10 },
        axisLine: { lineStyle: { color: tema.eje } },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: perfiles.map((p) => p.nombre),
        axisLabel: { color: tema.tintaSecundaria, fontSize: 11 },
        axisLine: { lineStyle: { color: tema.eje } },
        splitLine: { show: false },
      },
      visualMap: {
        min: -2.5,
        max: 2.5,
        calculable: false,
        orient: "vertical",
        right: 10,
        top: "center",
        text: ["+σ", "−σ"],
        textStyle: { color: tema.silenciado },
        inRange: { color: tema.divergente },
      },
      series: [
        {
          type: "heatmap",
          data: datos,
          label: {
            show: true,
            fontSize: 9,
            color: tema.tinta,
            formatter: (p) => (p.value[2] > 0 ? "+" : "") + p.value[2].toFixed(1),
          },
          itemStyle: { borderColor: tema.superficie, borderWidth: 2 },
        },
      ],
    };
  }, [perfiles, tema]);

  return (
    <>
      <section className="tarjeta">
        <h2>Perfiles por segmento</h2>
        <p className="descripcion">
          Nombre de negocio, tamaño y acción comercial recomendada para cada
          segmento encontrado por el modelo.
        </p>
        <div className="rejilla-perfiles">
          {perfiles.map((p) => (
            <article className="perfil" key={p.cluster}>
              <header>
                <span
                  className="punto"
                  style={{ background: tema.series[p.cluster] }}
                />
                <h3>{p.nombre}</h3>
              </header>
              <p className="cifras">
                <b>{p.n_clientes.toLocaleString("es-PE")}</b> clientes ·{" "}
                <b>{p.pct_cartera}%</b> de la cartera
              </p>
              <p className="cifras">
                Compras prom.: <b>{fmtMonto(p.media_monto_compras)}</b> · Cash
                advance: <b>{fmtMonto(p.media_monto_cash_advance)}</b>
              </p>
              <p className="cifras">
                Uso de línea: <b>{fmtPct(p.media_uso_linea)}</b> · Paga el
                total: <b>{fmtPct(p.media_pct_pago_total)}</b> de los meses
              </p>
              <p className="accion">{p.accion}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="tarjeta">
        <h2>Huella de cada segmento (z-scores)</h2>
        <p className="descripcion">
          Desviaciones estándar de cada segmento respecto al cliente promedio:
          azul = por debajo, rojo = por encima. Es la evidencia detrás de cada
          nombre.
        </p>
        <Grafico opcion={opcionHeatmap} alto={340} />
      </section>
    </>
  );
}
