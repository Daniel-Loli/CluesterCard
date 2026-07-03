"""API de clasificación de clientes en segmentos (FastAPI).

Carga los artefactos entrenados por `python -m src.pipeline` (scaler,
kmeans, pca, metadata) y expone:

- GET  /salud     -> healthcheck para Render.
- POST /predecir  -> recibe el comportamiento de un cliente nuevo y
                     devuelve su segmento, la acción comercial sugerida
                     y sus coordenadas PCA (para ubicarlo en el mapa
                     del dashboard).

Ejecución local:  uvicorn api.main:app --reload
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from src import config, features

# --- Carga de artefactos (una sola vez, al arrancar) -----------------------
scaler = joblib.load(config.MODELS_DIR / "scaler.pkl")
kmeans = joblib.load(config.MODELS_DIR / "kmeans.pkl")
pca = joblib.load(config.MODELS_DIR / "pca.pkl")
with open(config.MODELS_DIR / "metadata.json", encoding="utf-8") as f:
    metadata = json.load(f)
PERFILES = {p["cluster"]: p for p in metadata["perfiles"]}

app = FastAPI(
    title="API de segmentación de tarjetahabientes",
    description="Clasifica clientes en segmentos de comportamiento "
    "usando el modelo K-Means entrenado con el pipeline del proyecto.",
    version="1.0.0",
)

# CORS abierto: es una demo pública consumida desde Netlify
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ClienteNuevo(BaseModel):
    """Comportamiento observado del cliente (mismas columnas del dataset)."""

    BALANCE: float = Field(ge=0, description="Saldo promedio")
    BALANCE_FREQUENCY: float = Field(ge=0, le=1, description="Frecuencia de saldo activo (0-1)")
    PURCHASES: float = Field(ge=0, description="Total de compras")
    INSTALLMENTS_PURCHASES: float = Field(ge=0, description="Compras en cuotas")
    CASH_ADVANCE: float = Field(ge=0, description="Total retirado en efectivo")
    PURCHASES_FREQUENCY: float = Field(ge=0, le=1, description="Frecuencia de compras (0-1)")
    CASH_ADVANCE_FREQUENCY: float = Field(ge=0, le=1.5, description="Frecuencia de cash advance")
    PURCHASES_TRX: int = Field(ge=0, description="Nº de transacciones de compra")
    CREDIT_LIMIT: float = Field(gt=0, description="Límite de crédito")
    PAYMENTS: float = Field(ge=0, description="Total pagado")
    MINIMUM_PAYMENTS: float = Field(ge=0, description="Pagos mínimos acumulados")
    PRC_FULL_PAYMENT: float = Field(ge=0, le=1, description="% de meses que paga el total")


class Prediccion(BaseModel):
    cluster: int
    nombre: str
    accion: str
    pca: list[float]  # [x, y] para ubicar al cliente en el mapa del dashboard


@app.get("/salud")
def salud():
    """Healthcheck: confirma que el modelo está cargado."""
    return {"estado": "ok", "k": metadata["k"], "silhouette": metadata["silhouette"]}


@app.post("/predecir", response_model=Prediccion)
def predecir(cliente: ClienteNuevo):
    """Clasifica un cliente nuevo en uno de los segmentos entrenados."""
    # Se arma un registro con el mismo esquema del dataset original para
    # reutilizar EXACTAMENTE la misma construcción de features del pipeline
    # (evita el clásico bug de entrenamiento != producción).
    registro = pd.DataFrame([{"CUST_ID": "nuevo", **cliente.model_dump()}])

    feats = features.construir_features(registro)
    X = feats[config.FEATURES_MODELO].copy()
    for col in config.VARS_LOG:
        X[col] = np.log1p(X[col])

    X_esc = scaler.transform(X)
    cluster = int(kmeans.predict(X_esc)[0])
    coords = pca.transform(X_esc)[0]

    perfil = PERFILES[cluster]
    return Prediccion(
        cluster=cluster,
        nombre=perfil["nombre"],
        accion=perfil["accion"],
        pca=[round(float(coords[0]), 3), round(float(coords[1]), 3)],
    )
