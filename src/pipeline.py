"""Pipeline completo de segmentación. Ejecutar desde la raíz del proyecto:

    python -m src.pipeline

Pasos: carga -> limpieza -> features RFM -> selección de k -> K-Means ->
PCA -> perfiles -> exportación de artefactos:

- data/processed/  : CSVs con clientes segmentados, perfiles y métricas.
- models/          : scaler, kmeans y pca serializados + metadata (lo que
                     consume la API de predicción).
- frontend/public/datos/ : JSONs que consume el dashboard React.
"""
import json

import joblib
import numpy as np
import pandas as pd

from src import config, features, limpieza, modelado, perfiles


def main():
    # 1. Carga y limpieza -------------------------------------------------
    print("1/6 Cargando y limpiando datos...")
    df = limpieza.cargar_datos()
    df = limpieza.limpiar(df)
    print(f"    {len(df)} clientes, {df.shape[1]} columnas, 0 nulos")

    # 2. Features RFM ------------------------------------------------------
    print("2/6 Construyendo features RFM adaptadas a tarjetas...")
    feats = features.construir_features(df)
    X_esc, scaler = modelado.preparar_matriz(feats)

    # 3. Selección de k ----------------------------------------------------
    print("3/6 Evaluando k (codo + silhouette)...")
    metricas = modelado.evaluar_k(X_esc)
    k = modelado.elegir_k(metricas)
    print(metricas.to_string(index=False))
    print(f"    k elegido: {k}")

    # 4. Modelo final + PCA -------------------------------------------------
    print("4/6 Entrenando K-Means final y proyección PCA...")
    km = modelado.entrenar_kmeans(X_esc, k)
    etiquetas = km.labels_
    coords, pca = modelado.proyectar_pca(X_esc)
    var_exp = pca.explained_variance_ratio_
    sil_final = float(
        metricas.loc[metricas["k"] == k, "silhouette"].iloc[0]
    )
    print(f"    Varianza explicada PCA: PC1={var_exp[0]:.1%}, PC2={var_exp[1]:.1%}")

    # 5. Perfiles -----------------------------------------------------------
    print("5/6 Perfilando segmentos...")
    tabla_perfiles = perfiles.perfilar(feats, etiquetas)
    for _, p in tabla_perfiles.iterrows():
        print(f"    Cluster {p['cluster']}: {p['nombre']} "
              f"({p['n_clientes']} clientes, {p['pct_cartera']}%)")

    # 6. Exportación --------------------------------------------------------
    print("6/6 Exportando artefactos...")
    config.DATA_PROCESSED.mkdir(parents=True, exist_ok=True)
    config.MODELS_DIR.mkdir(parents=True, exist_ok=True)
    config.FRONTEND_DATA.mkdir(parents=True, exist_ok=True)

    # CSVs procesados
    segmentados = feats.copy()
    segmentados["cluster"] = etiquetas
    segmentados["pca_1"] = coords[:, 0].round(4)
    segmentados["pca_2"] = coords[:, 1].round(4)
    segmentados.to_csv(config.DATA_PROCESSED / "clientes_segmentados.csv", index=False)
    tabla_perfiles.to_csv(config.DATA_PROCESSED / "perfiles_segmentos.csv", index=False)
    metricas.to_csv(config.DATA_PROCESSED / "metricas_k.csv", index=False)

    # Modelos + metadata para la API
    joblib.dump(scaler, config.MODELS_DIR / "scaler.pkl")
    joblib.dump(km, config.MODELS_DIR / "kmeans.pkl")
    joblib.dump(pca, config.MODELS_DIR / "pca.pkl")
    metadata = {
        "features": config.FEATURES_MODELO,
        "vars_log": config.VARS_LOG,
        "k": k,
        "silhouette": sil_final,
        "perfiles": tabla_perfiles[["cluster", "nombre", "accion"]]
        .to_dict(orient="records"),
    }
    with open(config.MODELS_DIR / "metadata.json", "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    # JSONs para el frontend (redondeados para reducir peso)
    cols_display = [
        "frecuencia_compras", "monto_compras", "ticket_promedio",
        "monto_cash_advance", "uso_linea", "ratio_pago_minimo",
        "pct_pago_total",
    ]
    clientes_json = [
        {
            "id": fila["CUST_ID"],
            "cluster": int(fila["cluster"]),
            "x": round(fila["pca_1"], 3),
            "y": round(fila["pca_2"], 3),
            **{c: round(float(fila[c]), 3) for c in cols_display},
        }
        for _, fila in segmentados.iterrows()
    ]
    _guardar_json(clientes_json, "clientes.json")
    _guardar_json(tabla_perfiles.to_dict(orient="records"), "perfiles.json")
    _guardar_json(
        {
            "n_clientes": len(df),
            "k": k,
            "silhouette_final": round(sil_final, 4),
            "varianza_pca": [round(float(v), 4) for v in var_exp],
            "curva_k": metricas.round(4).to_dict(orient="records"),
        },
        "metricas.json",
    )
    print("    Listo. Artefactos en data/processed, models y frontend/public/datos")


def _guardar_json(objeto, nombre):
    with open(config.FRONTEND_DATA / nombre, "w", encoding="utf-8") as f:
        json.dump(objeto, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
