"""Modelado: escalado, selección de k, K-Means y PCA para visualización.

Flujo:
1. log1p sobre variables monetarias (reduce la asimetría extrema; sin esto
   los outliers de gasto dominan la distancia euclídea del K-Means).
2. StandardScaler (media 0, desviación 1) para que todas las features
   pesen igual.
3. Evaluación de k en un rango con dos criterios complementarios:
   - Método del codo (inercia): dónde deja de caer con fuerza.
   - Silhouette score: cohesión interna vs separación entre clusters.
4. PCA a 2 componentes SOLO para graficar (el clustering se hace en el
   espacio completo escalado, no sobre el PCA).
"""
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

from src import config


def preparar_matriz(features: pd.DataFrame):
    """Aplica log1p + StandardScaler y devuelve (X_escalado, scaler)."""
    X = features[config.FEATURES_MODELO].copy()

    for col in config.VARS_LOG:
        X[col] = np.log1p(X[col])

    scaler = StandardScaler()
    X_esc = scaler.fit_transform(X)
    return X_esc, scaler


def evaluar_k(X_esc, k_min=None, k_max=None, semilla=None) -> pd.DataFrame:
    """Entrena K-Means para cada k y devuelve inercia y silhouette."""
    k_min = k_min or config.K_MIN
    k_max = k_max or config.K_MAX
    semilla = semilla if semilla is not None else config.SEMILLA

    resultados = []
    for k in range(k_min, k_max + 1):
        km = KMeans(n_clusters=k, random_state=semilla, n_init=10)
        etiquetas = km.fit_predict(X_esc)
        resultados.append(
            {
                "k": k,
                "inercia": km.inertia_,
                "silhouette": silhouette_score(X_esc, etiquetas),
            }
        )
    return pd.DataFrame(resultados)


def elegir_k(metricas: pd.DataFrame) -> int:
    """Elige k combinando silhouette y codo.

    k=2 se descarta: en este dataset produce la partición trivial
    "compra vs no compra", que no es accionable comercialmente (el
    silhouette siempre la favorece porque dos grupos grandes y lejanos
    puntúan alto). Entre k>=3 se toma el máximo silhouette, que además
    coincide con la zona donde el codo de inercia se aplana.
    """
    candidatos = metricas[metricas["k"] >= 3]
    return int(candidatos.loc[candidatos["silhouette"].idxmax(), "k"])


def entrenar_kmeans(X_esc, k: int, semilla=None) -> KMeans:
    """Entrena el K-Means final con el k elegido."""
    semilla = semilla if semilla is not None else config.SEMILLA
    km = KMeans(n_clusters=k, random_state=semilla, n_init=10)
    km.fit(X_esc)
    return km


def proyectar_pca(X_esc, semilla=None):
    """Reduce a 2 componentes para graficar. Devuelve (coords, pca)."""
    semilla = semilla if semilla is not None else config.SEMILLA
    pca = PCA(n_components=2, random_state=semilla)
    coords = pca.fit_transform(X_esc)
    return coords, pca
