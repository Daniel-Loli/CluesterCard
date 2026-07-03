# Segmentación de Tarjetahabientes con K-Means

Proyecto end-to-end de **segmentación de clientes de tarjeta de crédito**:
desde el análisis exploratorio y el entrenamiento del modelo en Python, hasta
su **despliegue en producción** como API de clasificación en vivo y dashboard
interactivo.

> **Demo viva:** dashboard en Netlify + API del modelo en Render
> *(completar URLs tras el deploy — ver [Despliegue](#despliegue))*

## Objetivo de negocio

Un banco emisor de tarjetas no puede tratar a 8,950 clientes con una sola
estrategia. Este proyecto agrupa a los tarjetahabientes según su
**comportamiento real de uso** (compras, retiros de efectivo, pagos,
utilización de la línea) para responder tres preguntas:

1. **¿Quiénes son mis clientes?** → 6 segmentos con nombre y perfil de negocio.
2. **¿Qué hago con cada uno?** → una acción comercial por segmento
   (retención, cross-sell, consolidación de deuda, activación, gestión de riesgo).
3. **¿A qué segmento pertenece un cliente nuevo?** → API de clasificación en vivo.

## Resultados: los 6 segmentos

| Segmento | % cartera | Rasgo dominante | Acción sugerida |
|---|---|---|---|
| Comprador cotidiano (financia saldo) | 26.9% | Compra seguido, casi nunca paga el total | Cuotas fijas y fidelidad |
| Dependiente de cash advance | 23.2% | No compra, usa la tarjeta como efectivo | Consolidación de deuda |
| Revolvente mixto de alto riesgo | 20.2% | Compras + efectivo con línea al 60% | Alertas tempranas de mora |
| Transactor disciplinado | 14.8% | Paga el total el 72% de los meses | Cross-sell (riesgo mínimo) |
| Inactivo / bajo engagement | 11.1% | Tarjeta sin uso | Campañas de activación |
| Premium de alto valor | 3.9% | Gasto 2.6σ sobre la media | Retención prioritaria / VIP |

Modelo: **K-Means (k=6)** — k elegido con método del codo + silhouette
(0.283), descartando la solución trivial k=2. Clustering sobre 12 variables
tipo **RFM adaptadas a tarjetas** (frecuencia, monto, uso de efectivo,
utilización de línea, salud de pago), escaladas con `log1p` + `StandardScaler`.

## Arquitectura

```
                    ┌─────────────────────────┐
  CC_GENERAL.csv →  │  Pipeline Python         │ →  data/processed/*.csv
  (8,950 clientes)  │  python -m src.pipeline  │ →  models/*.pkl  ──────────┐
                    └─────────────────────────┘ →  frontend/public/datos/  │
                                                        │ (JSON estáticos) │
                                                        ▼                  ▼
                                            ┌───────────────────┐  ┌──────────────┐
                                            │ Dashboard React    │  │ API FastAPI  │
                                            │ (Netlify, estático)│→ │ POST /predecir│
                                            └───────────────────┘  │ (Render)     │
                                                                   └──────────────┘
```

- El **dashboard** consume artefactos estáticos → carga instantánea, sin backend.
- Solo la pestaña *"Clasificar cliente"* llama a la **API en vivo**, que carga
  los `.pkl` entrenados y reutiliza el mismo código de features del pipeline
  (evita divergencia entrenamiento/producción).

## Estructura del proyecto

```
├── data/
│   ├── raw/                  # dataset original (CC GENERAL, Kaggle)
│   └── processed/            # clientes segmentados, perfiles, métricas
├── notebooks/
│   └── 01_segmentacion_clientes.ipynb   # narrativa completa del análisis
├── src/                      # lógica reutilizable (pipeline productivo)
│   ├── config.py             # rutas y parámetros centralizados
│   ├── limpieza.py           # imputación de nulos documentada
│   ├── features.py           # RFM adaptado a tarjetas de crédito
│   ├── modelado.py           # escalado, codo, silhouette, K-Means, PCA
│   ├── perfiles.py           # z-scores, nombres de negocio y acciones
│   └── pipeline.py           # orquestador: python -m src.pipeline
├── api/
│   └── main.py               # FastAPI: /salud, /predecir
├── frontend/                 # dashboard React + Vite + ECharts
├── models/                   # scaler.pkl, kmeans.pkl, pca.pkl, metadata.json
├── render.yaml               # deploy de la API (Render Blueprint)
└── netlify.toml              # deploy del dashboard (Netlify)
```

## Cómo correr el proyecto en local

Requisitos: Python 3.10+ y Node 18+.

```bash
# 1. Entorno Python y pipeline (regenera modelos y datos del dashboard)
pip install -r requirements.txt
python -m src.pipeline

# 2. API del modelo (puerto 8000)
uvicorn api.main:app --reload

# 3. Dashboard (puerto 5173, en otra terminal)
cd frontend
npm install
npm run dev
```

El notebook se abre con `jupyter notebook notebooks/`.

Prueba rápida de la API:

```bash
curl -X POST http://127.0.0.1:8000/predecir -H "Content-Type: application/json" \
  -d '{"BALANCE":2000,"BALANCE_FREQUENCY":1,"PURCHASES":0,"INSTALLMENTS_PURCHASES":0,
       "CASH_ADVANCE":3500,"PURCHASES_FREQUENCY":0,"CASH_ADVANCE_FREQUENCY":0.5,
       "PURCHASES_TRX":0,"CREDIT_LIMIT":4000,"PAYMENTS":1200,"MINIMUM_PAYMENTS":800,
       "PRC_FULL_PAYMENT":0}'
# → {"cluster":1,"nombre":"Dependiente de cash advance", ...}
```

## Despliegue

**API en Render** (gratis):
1. Sube el repo a GitHub.
2. En Render: *New → Blueprint* y conecta el repo (usa `render.yaml`).
3. Copia la URL del servicio (ej. `https://clustercard-api.onrender.com`).

**Dashboard en Netlify** (gratis):
1. En Netlify: *Add new site → Import from Git* (usa `netlify.toml`).
2. En *Environment variables* agrega `VITE_API_URL` = URL de Render.
3. Redeploy. Listo: el dashboard queda público y la predicción en vivo
   apunta a la API.

> Nota del plan gratuito de Render: el servicio se duerme tras 15 min sin
> tráfico y tarda ~1 min en despertar. El dashboard funciona igual (es
> estático); solo la primera predicción puede demorar.

## Decisiones técnicas destacables

- **Nulos:** `MINIMUM_PAYMENTS` (313) y `CREDIT_LIMIT` (1) imputados con la
  mediana, robusta ante la fuerte asimetría (media 864 vs mediana 312).
- **Outliers:** no se eliminan (son clientes reales de alto valor); se
  controlan con `log1p` en montos y winsorización de ratios al percentil 99.
- **PCA solo para visualizar:** el clustering corre en el espacio completo de
  12 features escaladas; comprimir a 2D antes de clusterizar destruiría señal.
- **Nombres de segmento data-driven:** reglas de negocio sobre los z-scores
  de cada cluster vs la población, no etiquetas puestas a mano.
- **Reproducibilidad:** `random_state` fijo, versiones pinneadas, y la API
  reutiliza los módulos de `src/` para construir features (cero duplicación
  entre entrenamiento y producción).

## Stack

Python · pandas · scikit-learn · matplotlib · FastAPI · React · Vite ·
ECharts · Netlify · Render

## Próximos pasos

- Modelo de **propensión** (regresión logística / árboles) por segmento para
  priorizar leads de cada campaña.
- **Monitoreo del modelo en producción:** job mensual que recalcula
  silhouette y distribución de segmentos; si un segmento deriva más de 5
  puntos porcentuales, alerta de recalibración.
- Diseño de **piloto test/control** por segmento para medir uplift real de
  las acciones comerciales.

---

Dataset: [Credit Card Dataset for Clustering (Kaggle)](https://www.kaggle.com/datasets/arjunbhasin2013/ccdata) · Proyecto de portfolio.
