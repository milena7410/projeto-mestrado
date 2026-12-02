"""
Módulo Preditivo — pipeline de referência em Python (Etapa 3 da DSR).

Treina e avalia modelos de regressão para:
  - espera_min   : tempo entre a solicitação e o início do translado
  - transito_min : tempo entre o início e a chegada ao destino

Protocolo de avaliação
  * Divisão temporal: 80% mais antigos para treino, 20% mais recentes para teste
    (evita vazamento de informação do futuro, como ocorreria numa divisão aleatória).
  * Validação cruzada temporal (TimeSeriesSplit, 5 dobras) no conjunto de treino.
  * Métricas: MAE (Eq. 1 do projeto), RMSE e R², comparadas a dois baselines:
      (i) média global e (ii) média por par origem→destino (estado da prática).

Uso
  pip install -r requirements.txt
  python train_model.py data/translados_sinteticos.csv
  (com dados reais do HCAA: exporte no mesmo formato, já pseudonimizados)

ATENÇÃO: o CSV incluído é SINTÉTICO. Os números obtidos validam o pipeline,
não o desempenho no hospital.
"""
import sys
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import TimeSeriesSplit, cross_val_score

try:
    from xgboost import XGBRegressor  # opcional
except Exception:  # pragma: no cover
    XGBRegressor = None

NAO_FEATURES = {"id", "criado_em", "origem", "destino", "prioridade", "recursos", "status", "espera_min", "transito_min"}


def metricas(y, yhat):
    return {
        "MAE": float(mean_absolute_error(y, yhat)),
        "RMSE": float(np.sqrt(mean_squared_error(y, yhat))),
        "R2": float(r2_score(y, yhat)),
    }


def avaliar(df: pd.DataFrame, alvo: str, seed: int = 42):
    df = df.sort_values("criado_em").reset_index(drop=True)
    feats = [c for c in df.columns if c not in NAO_FEATURES]
    corte = int(len(df) * 0.8)
    tr, te = df.iloc[:corte], df.iloc[corte:]
    Xtr, ytr, Xte, yte = tr[feats], tr[alvo], te[feats], te[alvo]

    resultados = {}
    # Baselines
    resultados["Baseline: média global"] = metricas(yte, np.full(len(yte), ytr.mean()))
    media_par = tr.groupby(["origem", "destino"])[alvo].mean()
    pred_par = [media_par.get((o, d), ytr.mean()) for o, d in zip(te["origem"], te["destino"])]
    resultados["Baseline: média por trajeto"] = metricas(yte, pred_par)

    modelos = {
        "Random Forest": RandomForestRegressor(n_estimators=300, min_samples_leaf=5, n_jobs=-1, random_state=seed),
        "Gradient Boosting (HistGB)": HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, random_state=seed),
    }
    if XGBRegressor is not None:
        modelos["XGBoost"] = XGBRegressor(n_estimators=400, max_depth=5, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, random_state=seed)

    tscv = TimeSeriesSplit(n_splits=5)
    importancias = None
    for nome, m in modelos.items():
        cv = -cross_val_score(m, Xtr, ytr, cv=tscv, scoring="neg_mean_absolute_error")
        m.fit(Xtr, ytr)
        r = metricas(yte, m.predict(Xte))
        r["MAE_CV_media"] = float(cv.mean())
        r["MAE_CV_desvio"] = float(cv.std())
        resultados[nome] = r
        if nome == "Random Forest":
            importancias = sorted(zip(feats, m.feature_importances_), key=lambda x: -x[1])[:10]
    return resultados, importancias, len(tr), len(te)


def main():
    caminho = Path(sys.argv[1] if len(sys.argv) > 1 else "data/translados_sinteticos.csv")
    df = pd.read_csv(caminho, parse_dates=["criado_em"])
    df = df[df["status"] == "concluido"].dropna(subset=["espera_min", "transito_min"])
    saida = {}
    for alvo in ["transito_min", "espera_min"]:
        res, imp, ntr, nte = avaliar(df, alvo)
        saida[alvo] = {"n_treino": ntr, "n_teste": nte, "resultados": res, "importancias_rf": imp}
        print(f"\n=== Alvo: {alvo}  (treino={ntr}, teste={nte}) ===")
        print(f"{'Modelo':32s} {'MAE':>7s} {'RMSE':>7s} {'R2':>6s} {'MAE(CV)':>12s}")
        for nome, r in res.items():
            cv = f"{r['MAE_CV_media']:.2f}±{r['MAE_CV_desvio']:.2f}" if "MAE_CV_media" in r else "—"
            print(f"{nome:32s} {r['MAE']:7.2f} {r['RMSE']:7.2f} {r['R2']:6.2f} {cv:>12s}")
        print("Atributos mais importantes (RF):", ", ".join(f"{n} ({v:.2f})" for n, v in imp[:6]))
    Path("resultados.json").write_text(json.dumps(saida, indent=2, ensure_ascii=False))
    print("\nResultados salvos em resultados.json")


if __name__ == "__main__":
    main()
