// Mapa de segmentos: los 8,950 clientes proyectados a 2D con PCA,
// coloreados por cluster. Una serie por segmento para que la leyenda
// permita encender/apagar grupos.
import { useMemo } from "react";
import Grafico from "./Grafico";
import { fmtMonto, fmtPct } from "../tema";

export default function MapaPCA({ clientes, perfiles, metricas, tema }) {
  const opcion = useMemo(() => {
    const [v1, v2] = metricas.varianza_pca;

    const series = perfiles.map((p) => ({
      name: p.nombre,
      type: "scatter",
      symbolSize: 5,
      itemStyle: { color: tema.series[p.cluster], opacity: 0.5 },
      // [x, y, id, monto_compras, cash_advance, uso_linea]
      data: clientes
        .filter((c) => c.cluster === p.cluster)
        .map((c) => [c.x, c.y, c.id, c.monto_compras, c.monto_cash_advance, c.uso_linea]),
    }));

    return {
      backgroundColor: "transparent",
      legend: {
        top: 0,
        textStyle: { color: tema.tintaSecundaria, fontSize: 12 },
        itemWidth: 14,
        itemHeight: 9,
      },
      tooltip: {
        trigger: "item",
        backgroundColor: tema.superficie,
        borderColor: tema.borde,
        textStyle: { color: tema.tinta, fontSize: 12 },
        formatter: (p) =>
          `<b>${p.value[2]}</b> · ${p.seriesName}<br/>` +
          `Compras: ${fmtMonto(p.value[3])}<br/>` +
          `Cash advance: ${fmtMonto(p.value[4])}<br/>` +
          `Uso de línea: ${fmtPct(p.value[5])}`,
      },
      grid: { left: 55, right: 20, top: 70, bottom: 45 },
      xAxis: {
        name: `PC1 (${Math.round(v1 * 100)}% varianza)`,
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: tema.silenciado },
        axisLine: { lineStyle: { color: tema.eje } },
        axisLabel: { color: tema.silenciado },
        splitLine: { lineStyle: { color: tema.grid, width: 0.6 } },
      },
      yAxis: {
        name: `PC2 (${Math.round(v2 * 100)}% varianza)`,
        nameLocation: "middle",
        nameGap: 40,
        nameTextStyle: { color: tema.silenciado },
        axisLine: { lineStyle: { color: tema.eje } },
        axisLabel: { color: tema.silenciado },
        splitLine: { lineStyle: { color: tema.grid, width: 0.6 } },
      },
      series,
    };
  }, [clientes, perfiles, metricas, tema]);

  return (
    <section className="tarjeta">
      <h2>Mapa de segmentos (PCA)</h2>
      <p className="descripcion">
        Cada punto es un cliente proyectado a 2 componentes principales. El
        clustering se calculó en el espacio completo de 12 variables; el PCA
        solo se usa para visualizar. Haz clic en la leyenda para aislar
        segmentos.
      </p>
      <Grafico opcion={opcion} alto={480} />
    </section>
  );
}
