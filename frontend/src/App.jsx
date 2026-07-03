// Dashboard de segmentación de tarjetahabientes.
// Los datos (clusters, perfiles, métricas) son artefactos estáticos que
// genera `python -m src.pipeline`; solo el clasificador usa la API en vivo.
import { useEffect, useState } from "react";
import { usarTema } from "./tema";
import MapaPCA from "./componentes/MapaPCA";
import Perfiles from "./componentes/Perfiles";
import Explorador from "./componentes/Explorador";
import Predictor from "./componentes/Predictor";

const PESTANAS = [
  ["mapa", "Mapa de segmentos"],
  ["perfiles", "Perfiles"],
  ["explorador", "Explorador"],
  ["predictor", "Clasificar cliente"],
];

export default function App() {
  const { tema, oscuro } = usarTema();
  const [datos, setDatos] = useState(null);
  const [pestana, setPestana] = useState("mapa");

  // Carga de los tres artefactos estáticos generados por el pipeline
  useEffect(() => {
    Promise.all(
      ["clientes", "perfiles", "metricas"].map((n) =>
        fetch(`/datos/${n}.json`).then((r) => r.json())
      )
    ).then(([clientes, perfiles, metricas]) =>
      setDatos({ clientes, perfiles, metricas })
    );
  }, []);

  // El tema se aplica como atributo para que el CSS cambie de modo
  useEffect(() => {
    document.documentElement.dataset.tema = oscuro ? "oscuro" : "claro";
  }, [oscuro]);

  if (!datos) {
    return <main className="cargando">Cargando datos…</main>;
  }

  const { clientes, perfiles, metricas } = datos;

  return (
    <>
      <header className="cabecera">
        <div>
          <h1>Segmentación de Tarjetahabientes</h1>
          <p>
            K-Means sobre variables RFM adaptadas a tarjetas de crédito ·
            demo de modelo analítico con despliegue en producción
          </p>
        </div>
        <div className="kpis">
          <div className="kpi">
            <span className="valor">
              {metricas.n_clientes.toLocaleString("es-PE")}
            </span>
            <span className="etiqueta">clientes</span>
          </div>
          <div className="kpi">
            <span className="valor">{metricas.k}</span>
            <span className="etiqueta">segmentos</span>
          </div>
          <div className="kpi">
            <span className="valor">{metricas.silhouette_final.toFixed(2)}</span>
            <span className="etiqueta">silhouette</span>
          </div>
          <div className="kpi">
            <span className="valor">
              {Math.round(
                100 * (metricas.varianza_pca[0] + metricas.varianza_pca[1])
              )}
              %
            </span>
            <span className="etiqueta">varianza PCA 2D</span>
          </div>
        </div>
      </header>

      <nav className="pestanas">
        {PESTANAS.map(([clave, etiqueta]) => (
          <button
            key={clave}
            className={pestana === clave ? "activa" : ""}
            onClick={() => setPestana(clave)}
          >
            {etiqueta}
          </button>
        ))}
      </nav>

      <main>
        {pestana === "mapa" && (
          <MapaPCA
            clientes={clientes}
            perfiles={perfiles}
            metricas={metricas}
            tema={tema}
          />
        )}
        {pestana === "perfiles" && <Perfiles perfiles={perfiles} tema={tema} />}
        {pestana === "explorador" && (
          <Explorador clientes={clientes} perfiles={perfiles} tema={tema} />
        )}
        {pestana === "predictor" && (
          <Predictor clientes={clientes} perfiles={perfiles} tema={tema} />
        )}
      </main>

      <footer className="pie">
        Proyecto de portfolio · dataset público CC GENERAL (Kaggle) · pipeline
        en Python (pandas + scikit-learn) · API FastAPI · frontend React +
        ECharts
      </footer>
    </>
  );
}
