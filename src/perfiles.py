"""Perfilado de segmentos: estadísticas, nombres de negocio y acciones.

Para cada cluster se calcula:
- Tamaño y % de la cartera.
- Media de las features de negocio.
- Z-score de cada feature respecto a la población (qué tan por encima o
  por debajo del cliente promedio está el segmento) -> es lo que permite
  describirlo ("gasta 2 desviaciones más que el promedio").

El nombre se asigna con reglas de negocio sobre los z-scores, en orden
de prioridad. Cada perfil incluye una acción comercial recomendada
(retención / cross-sell / gestión de riesgo).
"""
import pandas as pd

from src import config

# Umbral de z-score para considerar que un rasgo "define" al segmento
UMBRAL = 0.5

# Acción comercial recomendada según el rasgo dominante del segmento
ACCIONES = {
    "Inactivo / bajo engagement": (
        "Tarjeta sin uso: campaña de activación (bono por primera compra, "
        "recordatorio de beneficios) o evaluar el costo de mantener la "
        "línea abierta."
    ),
    "Premium de alto valor": (
        "El segmento más valioso en facturación: retención prioritaria, "
        "beneficios exclusivos (cashback, salas VIP) y aumento proactivo "
        "de línea para capturar aún más gasto."
    ),
    "Transactor disciplinado": (
        "Compra seguido y paga el total: riesgo mínimo, ingreso por "
        "intercambio. Cross-sell de productos de inversión/ahorro y "
        "campañas de cuotas sin interés para elevar el ticket."
    ),
    "Dependiente de cash advance": (
        "Casi no compra, usa la tarjeta como fuente de efectivo: señal de "
        "estrés de liquidez. Ofrecer consolidación de deuda o préstamo "
        "personal a menor tasa antes de que caiga en mora."
    ),
    "Revolvente mixto de alto riesgo": (
        "Compra y retira efectivo con la línea muy utilizada: rentable en "
        "intereses pero con riesgo latente. Monitoreo de utilización, "
        "alertas tempranas de mora y plan de pagos estructurado."
    ),
    "Comprador cotidiano (financia saldo)": (
        "Compra con frecuencia y revuelve parte del saldo: núcleo rentable "
        "de la cartera. Ofrecer cuotas fijas y programas de fidelidad para "
        "sostener el uso sin deteriorar el riesgo."
    ),
    "Cliente promedio": (
        "Comportamiento cercano a la media: campañas generales de "
        "incremento de uso y educación sobre beneficios."
    ),
}


def _nombrar(z: pd.Series) -> str:
    """Asigna nombre de negocio según los z-scores del cluster.

    Las reglas están ordenadas por prioridad: primero los rasgos más
    extremos (inactividad, gasto premium), luego los patrones de pago
    y uso de efectivo.
    """
    # Saldo congelado: la tarjeta casi no registra actividad
    if z["actividad"] < -1:
        return "Inactivo / bajo engagement"
    # Gasto y transacciones muy por encima de toda la cartera
    if z["monto_compras"] > 1.5:
        return "Premium de alto valor"
    # Paga el total del estado de cuenta con la línea poco utilizada
    if z["pct_pago_total"] > 1 and z["uso_linea"] < 0:
        return "Transactor disciplinado"
    # Casi no compra: la tarjeta es una fuente de efectivo
    if z["ratio_cash_advance"] > 1 and z["frecuencia_compras"] < 0:
        return "Dependiente de cash advance"
    # Combina compras y efectivo con la línea muy exigida
    if z["frecuencia_cash_advance"] > UMBRAL and z["uso_linea"] > UMBRAL:
        return "Revolvente mixto de alto riesgo"
    # Compra con frecuencia pero no liquida el total (revuelve)
    if z["frecuencia_compras"] > 0 and z["pct_pago_total"] < 0:
        return "Comprador cotidiano (financia saldo)"
    return "Cliente promedio"


def perfilar(features: pd.DataFrame, etiquetas) -> pd.DataFrame:
    """Devuelve la tabla de perfiles por segmento (una fila por cluster)."""
    df = features.copy()
    df["cluster"] = etiquetas

    cols = config.FEATURES_MODELO
    medias_pob = df[cols].mean()
    std_pob = df[cols].std()

    perfiles = []
    for c in sorted(df["cluster"].unique()):
        grupo = df[df["cluster"] == c]
        medias = grupo[cols].mean()
        z = (medias - medias_pob) / std_pob

        nombre = _nombrar(z)
        perfil = {
            "cluster": int(c),
            "nombre": nombre,
            "accion": ACCIONES[nombre],
            "n_clientes": len(grupo),
            "pct_cartera": round(100 * len(grupo) / len(df), 1),
        }
        # Medias legibles para la tabla del dashboard
        perfil.update({f"media_{col}": round(medias[col], 3) for col in cols})
        # Z-scores para el gráfico de rasgos del frontend
        perfil.update({f"z_{col}": round(z[col], 3) for col in cols})
        perfiles.append(perfil)

    tabla = pd.DataFrame(perfiles)

    # Si dos clusters caen en el mismo nombre, se desambiguan por gasto
    duplicados = tabla["nombre"].duplicated(keep=False)
    if duplicados.any():
        for nombre in tabla.loc[duplicados, "nombre"].unique():
            idx = tabla[tabla["nombre"] == nombre].sort_values(
                "media_monto_compras", ascending=False
            ).index
            sufijos = [" (mayor gasto)", " (menor gasto)"] + [
                f" ({i})" for i in range(3, len(idx) + 1)
            ]
            for i, ix in enumerate(idx):
                tabla.loc[ix, "nombre"] = nombre + sufijos[i]

    return tabla
