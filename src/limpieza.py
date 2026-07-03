"""Carga y limpieza del dataset de tarjetahabientes.

Decisiones de limpieza (documentadas para trazabilidad):
- MINIMUM_PAYMENTS (313 nulos): son clientes sin historial de pago mínimo
  registrado. Se imputa con la mediana, que es robusta frente a la fuerte
  asimetría de la variable (media 864 vs mediana 312).
- CREDIT_LIMIT (1 nulo): un solo registro; se imputa con la mediana.
- No se eliminan outliers de montos: son clientes reales de alto valor y
  eliminarlos sesgaría la segmentación. Se controlan más adelante con
  transformación log1p y winsorización de ratios.
"""
import pandas as pd

from src import config


def cargar_datos(ruta=None) -> pd.DataFrame:
    """Lee el CSV crudo y devuelve el DataFrame original."""
    ruta = ruta or config.DATA_RAW
    df = pd.read_csv(ruta)
    return df


def limpiar(df: pd.DataFrame) -> pd.DataFrame:
    """Aplica la imputación de nulos y devuelve una copia limpia."""
    df = df.copy()

    # Imputación por mediana (robusta ante asimetría)
    for col in ["MINIMUM_PAYMENTS", "CREDIT_LIMIT"]:
        mediana = df[col].median()
        df[col] = df[col].fillna(mediana)

    # Verificación: después de esto no debe quedar ningún nulo
    assert df.isnull().sum().sum() == 0, "Quedan nulos tras la imputación"

    return df
