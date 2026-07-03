// Clasificador en vivo: envía el comportamiento de un cliente nuevo a la
// API (FastAPI en Render) y muestra el segmento asignado por el modelo,
// ubicándolo sobre el mapa PCA junto a los centroides.
import { useMemo, useState } from "react";
import Grafico from "./Grafico";
import { API_URL } from "../api";

// Campos del formulario: [clave, etiqueta, valor inicial, paso]
const CAMPOS = [
  ["BALANCE", "Saldo promedio ($)", 1500, 100],
  ["CREDIT_LIMIT", "Límite de crédito ($)", 5000, 500],
  ["PURCHASES", "Compras totales ($)", 1000, 100],
  ["INSTALLMENTS_PURCHASES", "Compras en cuotas ($)", 300, 50],
  ["PURCHASES_TRX", "Nº de compras", 12, 1],
  ["PURCHASES_FREQUENCY", "Frecuencia de compras (0-1)", 0.5, 0.05],
  ["CASH_ADVANCE", "Cash advance total ($)", 0, 100],
  ["CASH_ADVANCE_FREQUENCY", "Frecuencia cash advance (0-1)", 0, 0.05],
  ["PAYMENTS", "Pagos totales ($)", 1200, 100],
  ["MINIMUM_PAYMENTS", "Pagos mínimos ($)", 400, 50],
  ["PRC_FULL_PAYMENT", "% meses con pago total (0-1)", 0.1, 0.05],
  ["BALANCE_FREQUENCY", "Frecuencia de saldo activo (0-1)", 1, 0.05],
];

// Ejemplos de un clic para probar el modelo sin llenar el formulario
const EJEMPLOS = {
  "Comprador fuerte": {
    BALANCE: 800, CREDIT_LIMIT: 12000, PURCHASES: 8000,
    INSTALLMENTS_PURCHASES: 2000, PURCHASES_TRX: 90, PURCHASES_FREQUENCY: 1,
    CASH_ADVANCE: 0, CASH_ADVANCE_FREQUENCY: 0, PAYMENTS: 8500,
    MINIMUM_PAYMENTS: 250, PRC_FULL_PAYMENT: 0.9, BALANCE_FREQUENCY: 1,
  },
  "Solo saca efectivo": {
    BALANCE: 3000, CREDIT_LIMIT: 4000, PURCHASES: 0,
    INSTALLMENTS_PURCHASES: 0, PURCHASES_TRX: 0, PURCHASES_FREQUENCY: 0,
    CASH_ADVANCE: 4000, CASH_ADVANCE_FREQUENCY: 0.6, PAYMENTS: 1000,
    MINIMUM_PAYMENTS: 900, PRC_FULL_PAYMENT: 0, BALANCE_FREQUENCY: 1,
  },
  "Tarjeta sin uso": {
    BALANCE: 60, CREDIT_LIMIT: 3000, PURCHASES: 50,
    INSTALLMENTS_PURCHASES: 0, PURCHASES_TRX: 1, PURCHASES_FREQUENCY: 0.08,
    CASH_ADVANCE: 0, CASH_ADVANCE_FREQUENCY: 0, PAYMENTS: 100,
    MINIMUM_PAYMENTS: 30, PRC_FULL_PAYMENT: 0, BALANCE_FREQUENCY: 0.3,
  },
};

export default function Predictor({ clientes, perfiles, tema }) {
  const [valores, setValores] = useState(
    Object.fromEntries(CAMPOS.map(([k, , v]) => [k, v]))
  );
  const [resultado, setResultado] = useState(null);
  const [estado, setEstado] = useState("inicial"); // inicial | cargando | ok | error

  // Centroides de cada segmento en el plano PCA (promedio de sus puntos)
  const centroides = useMemo(() => {
    return perfiles.map((p) => {
      const puntos = clientes.filter((c) => c.cluster === p.cluster);
      const n = puntos.length || 1;
      return {
        cluster: p.cluster,
        nombre: p.nombre,
        x: puntos.reduce((s, c) => s + c.x, 0) / n,
        y: puntos.reduce((s, c) => s + c.y, 0) / n,
      };
    });
  }, [clientes, perfiles]);

  async function clasificar() {
    setEstado("cargando");
    setResultado(null);
    try {
      const respuesta = await fetch(`${API_URL}/predecir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(valores),
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      setResultado(await respuesta.json());
      setEstado("ok");
    } catch {
      setEstado("error");
    }
  }

  const opcionMapa = useMemo(() => {
    if (!resultado) return null;
    return {
      backgroundColor: "transparent",
      tooltip: { show: false },
      grid: { left: 55, right: 30, top: 40, bottom: 45 },
      xAxis: {
        name: "PC1",
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: tema.silenciado },
        axisLine: { lineStyle: { color: tema.eje } },
        axisLabel: { color: tema.silenciado },
        splitLine: { lineStyle: { color: tema.grid, width: 0.6 } },
      },
      yAxis: {
        name: "PC2",
        nameLocation: "middle",
        nameGap: 38,
        nameTextStyle: { color: tema.silenciado },
        axisLine: { lineStyle: { color: tema.eje } },
        axisLabel: { color: tema.silenciado },
        splitLine: { lineStyle: { color: tema.grid, width: 0.6 } },
      },
      series: [
        {
          type: "scatter",
          symbolSize: 16,
          data: centroides.map((c) => ({
            value: [c.x, c.y],
            itemStyle: { color: tema.series[c.cluster], opacity: 0.85 },
          })),
          label: {
            show: true,
            position: "top",
            fontSize: 10,
            color: tema.tintaSecundaria,
            formatter: (p) => centroides[p.dataIndex].nombre,
          },
        },
        {
          type: "scatter",
          symbol: "diamond",
          symbolSize: 22,
          data: [[resultado.pca[0], resultado.pca[1]]],
          itemStyle: {
            color: tema.series[resultado.cluster],
            borderColor: tema.tinta,
            borderWidth: 2,
          },
          label: {
            show: true,
            position: "bottom",
            color: tema.tinta,
            fontWeight: "bold",
            formatter: "Cliente nuevo",
          },
        },
      ],
    };
  }, [resultado, centroides, tema]);

  return (
    <section className="tarjeta">
      <h2>Clasificar un cliente nuevo</h2>
      <p className="descripcion">
        Ingresa el comportamiento de un cliente y el modelo K-Means desplegado
        en la API lo asigna a un segmento en vivo. Prueba con un ejemplo:
      </p>

      <div className="ejemplos">
        {Object.entries(EJEMPLOS).map(([nombre, datos]) => (
          <button
            key={nombre}
            className="boton-secundario"
            onClick={() => setValores(datos)}
          >
            {nombre}
          </button>
        ))}
      </div>

      <div className="rejilla-formulario">
        {CAMPOS.map(([clave, etiqueta, , paso]) => (
          <label key={clave}>
            {etiqueta}
            <input
              type="number"
              min="0"
              step={paso}
              value={valores[clave]}
              onChange={(e) =>
                setValores({ ...valores, [clave]: +e.target.value })
              }
            />
          </label>
        ))}
      </div>

      <button
        className="boton-primario"
        onClick={clasificar}
        disabled={estado === "cargando"}
      >
        {estado === "cargando" ? "Clasificando…" : "Clasificar cliente"}
      </button>

      {estado === "cargando" && (
        <p className="nota">
          La API corre en el plan gratuito de Render: si estuvo inactiva,
          puede tardar hasta un minuto en despertar.
        </p>
      )}
      {estado === "error" && (
        <p className="nota error">
          No se pudo contactar la API. Si corres el proyecto en local,
          levántala con <code>uvicorn api.main:app</code>.
        </p>
      )}

      {resultado && (
        <div className="resultado">
          <div
            className="banda"
            style={{ background: tema.series[resultado.cluster] }}
          />
          <div>
            <h3>
              Segmento {resultado.cluster}: {resultado.nombre}
            </h3>
            <p>{resultado.accion}</p>
          </div>
        </div>
      )}

      {opcionMapa && (
        <>
          <h3 className="titulo-tabla">Posición vs centroides de segmento</h3>
          <Grafico opcion={opcionMapa} alto={340} />
        </>
      )}
    </section>
  );
}
