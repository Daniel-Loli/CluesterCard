// Envoltorio mínimo de ECharts para React: inicializa la instancia una vez,
// re-aplica la opción cuando cambia y se ajusta al tamaño del contenedor.
import { useEffect, useRef } from "react";
// Solo se registran los módulos de ECharts que el dashboard usa,
// para reducir el peso del bundle (tree-shaking).
import * as echarts from "echarts/core";
import { ScatterChart, BarChart, HeatmapChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  ScatterChart,
  BarChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export default function Grafico({ opcion, alto = 380 }) {
  const contenedor = useRef(null);
  const instancia = useRef(null);

  useEffect(() => {
    instancia.current = echarts.init(contenedor.current);
    const ajustar = () => instancia.current && instancia.current.resize();
    window.addEventListener("resize", ajustar);
    return () => {
      window.removeEventListener("resize", ajustar);
      instancia.current.dispose();
    };
  }, []);

  useEffect(() => {
    if (instancia.current && opcion) {
      // notMerge=true: la opción describe el gráfico completo cada vez
      instancia.current.setOption(opcion, true);
    }
  }, [opcion]);

  return <div ref={contenedor} style={{ width: "100%", height: alto }} />;
}
