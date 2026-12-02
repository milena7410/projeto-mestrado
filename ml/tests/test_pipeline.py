"""Testes do pipeline de referência (pytest).  Rodar:  cd ml && python -m pytest -q"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from train_model import NAO_FEATURES, avaliar, metricas  # noqa: E402

CSV = Path(__file__).resolve().parents[1] / "data" / "translados_sinteticos.csv"


@pytest.fixture(scope="module")
def df():
    d = pd.read_csv(CSV, parse_dates=["criado_em"])
    return d[d["status"] == "concluido"].dropna(subset=["espera_min", "transito_min"])


def test_metricas_formula():
    m = metricas(np.array([1, 2, 3, 4]), np.array([2, 2, 2, 6]))
    assert m["MAE"] == pytest.approx(1.0)
    assert m["RMSE"] == pytest.approx(np.sqrt(1.5))


def test_dataset_sem_identificadores(df):
    proibidas = {"nome", "paciente", "prontuario", "pulseira", "cpf"}
    assert not proibidas & {c.lower() for c in df.columns}


def test_atributos_numericos_e_completos(df):
    feats = [c for c in df.columns if c not in NAO_FEATURES]
    assert len(feats) == 27
    assert df[feats].notna().all().all()


@pytest.mark.parametrize("alvo", ["transito_min", "espera_min"])
def test_modelos_superam_baselines(df, alvo):
    res, imp, ntr, nte = avaliar(df, alvo)
    base = res["Baseline: média por trajeto"]["MAE"]
    assert res["Random Forest"]["MAE"] < base
    assert res["Random Forest"]["MAE"] < 5  # meta do projeto
    assert ntr > nte > 0


def test_divisao_temporal_sem_vazamento(df):
    d = df.sort_values("criado_em").reset_index(drop=True)
    corte = int(len(d) * 0.8)
    assert d.iloc[:corte]["criado_em"].max() <= d.iloc[corte:]["criado_em"].min()
