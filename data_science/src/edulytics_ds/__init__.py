"""Módulo de Ciência de Dados e Analytics do EDULYTICS."""

from .analytics import run_analytics
from .etl import run_etl
from .telemetry import simular_telemetria_salas

__all__ = ["run_analytics", "run_etl", "simular_telemetria_salas"]
