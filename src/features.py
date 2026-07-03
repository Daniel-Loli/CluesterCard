"""Construcción de variables tipo RFM adaptadas a tarjetas de crédito.

El RFM clásico (Recency, Frequency, Monetary) requiere fechas de compra,
que este dataset no tiene. Se construye su equivalente conductual:

- Frecuencia  -> PURCHASES_FREQUENCY y nº de transacciones de compra.
- Monto       -> compras totales y ticket promedio.
- Recencia    -> proxy: BALANCE_FREQUENCY (qué tan seguido el saldo se
                 actualiza; un cliente inactivo tiene saldo "congelado").

Y se agregan tres dimensiones propias del negocio de tarjetas:
- Uso de efectivo (cash advance): señal de estrés de liquidez.
- Utilización de la línea: señal de riesgo crediticio.
- Salud de pago: si paga el total, o apenas el mínimo (revolvente).
"""
import numpy as np
import pandas as pd

from src import config

EPS = 1e-9  # evita divisiones entre cero


def construir_features(df: pd.DataFrame) -> pd.DataFrame:
    """Devuelve un DataFrame con CUST_ID y las features del modelo."""
    f = pd.DataFrame()
    f["CUST_ID"] = df["CUST_ID"]

    # --- Frecuencia (F) ---
    f["frecuencia_compras"] = df["PURCHASES_FREQUENCY"]
    f["trx_compras"] = df["PURCHASES_TRX"]

    # --- Monto (M) ---
    f["monto_compras"] = df["PURCHASES"]
    # Ticket promedio: 0 para clientes sin transacciones
    f["ticket_promedio"] = np.where(
        df["PURCHASES_TRX"] > 0, df["PURCHASES"] / df["PURCHASES_TRX"], 0.0
    )
    # Proporción de compras en cuotas (0 si no compra)
    f["prop_cuotas"] = np.where(
        df["PURCHASES"] > 0, df["INSTALLMENTS_PURCHASES"] / df["PURCHASES"], 0.0
    )

    # --- Uso de efectivo (cash advance) ---
    f["monto_cash_advance"] = df["CASH_ADVANCE"]
    f["frecuencia_cash_advance"] = df["CASH_ADVANCE_FREQUENCY"]
    # Qué proporción del uso total de la tarjeta es efectivo
    f["ratio_cash_advance"] = df["CASH_ADVANCE"] / (
        df["CASH_ADVANCE"] + df["PURCHASES"] + EPS
    )

    # --- Riesgo y salud de pago ---
    f["uso_linea"] = df["BALANCE"] / (df["CREDIT_LIMIT"] + EPS)
    f["ratio_pago_minimo"] = df["PAYMENTS"] / (df["MINIMUM_PAYMENTS"] + EPS)
    f["pct_pago_total"] = df["PRC_FULL_PAYMENT"]

    # --- Recencia (proxy) ---
    f["actividad"] = df["BALANCE_FREQUENCY"]

    # Winsorización de ratios con colas extremas: se recortan al percentil 99
    # para que un puñado de valores atípicos no domine el escalado.
    for col in ["ratio_pago_minimo", "uso_linea", "ticket_promedio"]:
        tope = f[col].quantile(config.PCT_WINSOR)
        f[col] = f[col].clip(upper=tope)

    return f
