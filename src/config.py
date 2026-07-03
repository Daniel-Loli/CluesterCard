"""Configuración central del proyecto: rutas y constantes.

Mantener todo aquí evita rutas mágicas repartidas por el código y
facilita mover el proyecto a otro entorno (local, CI, nube).
"""
from pathlib import Path

# --- Rutas base -----------------------------------------------------------
RAIZ = Path(__file__).resolve().parent.parent

DATA_RAW = RAIZ / "data" / "raw" / "CC_GENERAL.csv"
DATA_PROCESSED = RAIZ / "data" / "processed"
MODELS_DIR = RAIZ / "models"
FRONTEND_DATA = RAIZ / "frontend" / "public" / "datos"

# --- Parámetros del modelo ------------------------------------------------
SEMILLA = 42          # reproducibilidad total del pipeline
K_MIN, K_MAX = 2, 10  # rango de k a evaluar (codo + silhouette)

# Percentil para winsorizar ratios con colas extremas
PCT_WINSOR = 0.99

# Variables monetarias con fuerte asimetría -> se transforman con log1p
VARS_LOG = [
    "monto_compras",
    "ticket_promedio",
    "monto_cash_advance",
    "ratio_pago_minimo",
]

# Features finales que alimentan el K-Means (en este orden)
FEATURES_MODELO = [
    "frecuencia_compras",       # F de RFM: qué tan seguido compra
    "trx_compras",              # F: nº de transacciones de compra
    "monto_compras",            # M de RFM: cuánto gasta
    "ticket_promedio",          # M: gasto promedio por transacción
    "prop_cuotas",              # modalidad: % de compras en cuotas
    "monto_cash_advance",       # uso de efectivo: cuánto retira
    "frecuencia_cash_advance",  # uso de efectivo: qué tan seguido
    "ratio_cash_advance",       # mezcla efectivo vs compras
    "uso_linea",                # riesgo: utilización de la línea
    "ratio_pago_minimo",        # salud de pago: pagos / pago mínimo
    "pct_pago_total",           # salud de pago: % de meses que paga todo
    "actividad",                # R de RFM (proxy): frecuencia de saldo activo
]
