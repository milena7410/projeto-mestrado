# TransLado HCAA — Rastreabilidade e Gestão Preditiva do Translado Interno de Pacientes

Artefato da pesquisa de mestrado **"Sistema de rastreabilidade e gestão preditiva do translado interno de pacientes hospitalares utilizando PWA e Inteligência Artificial"**
Mestrado Profissional em Computação Aplicada — FACOM/UFMS
Autora: Milena Barbosa Alegre · Orientadora: Profa. Dra. Andréa Teresa Riccio Barbosa
Contexto: Hospital de Câncer Alfredo Abrão (HCAA), Campo Grande/MS

> **Todos os dados deste repositório são sintéticos.** Nomes, prontuários, setores, leitos e tempos são gerados por simulação. Nenhum dado de paciente do HCAA é utilizado nesta versão.

## Estrutura

| Pasta | Conteúdo | Etapa DSR |
|---|---|---|
| `translado/` | PWA (React + TypeScript + Vite): 5 perfis, leitura de pulseira, painel do NIR, dashboard de gestão, IA no navegador, questionário SUS | 2, 3, 4, 5 |
| `ml/` | Pipeline de referência em Python (scikit-learn/XGBoost): Random Forest × Gradient Boosting × baselines, divisão temporal, MAE/RMSE/R² | 3, 5 |
| `backend/` | Modelo relacional (`schema.sql`) com eventos *append-only* e API REST de referência (FastAPI) | 2, 4 |

## Como rodar o app (demonstração)

Requisitos: Node.js 20+.

```bash
cd translado
npm install
npm run dev          # abre em http://localhost:5173
```

Para testar a **leitura com a câmera do celular**, o navegador exige HTTPS ou `localhost`. Opções:
- abrir a aba **Pulseiras de teste** no computador e usar o modo *Leitor/digitação* (um leitor USB funciona como teclado);
- ou rodar `npm run build && npm run preview` e acessar pelo celular na mesma rede via um túnel HTTPS (ex.: `npx localtunnel --port 4173`).

Build de produção (PWA instalável): `npm run build` → pasta `dist/`.
Versão em arquivo único (para enviar/abrir sem servidor): `BUILD_SINGLE=1 npx vite build` → `dist-single/index.html`.

### Roteiro sugerido para a apresentação (3–4 min)
1. **NIR** — mostrar o alerta de *paciente sem confirmação de chegada* (problema do "esquecimento" relatado no HCAA) e as previsões de espera/trânsito.
2. **Transportador** — aceitar o chamado de emergência → *Ler pulseira* → escolher *Pulseira de OUTRO paciente* (o sistema bloqueia) → *Pulseira correta* → registrar a chegada.
3. **NIR → Apoio à decisão** — *Recomendar* leito para o paciente com isolamento: mostrar os descartes por regra (sexo do quarto, isolamento) e as justificativas.
4. **Gestão** — KPIs, mapa de calor dia×hora, trajetos e o painel de avaliação do modelo (MAE/RMSE vs. baselines).

## Pipeline de IA (Python)

```bash
cd ml
pip install -r requirements.txt
python train_model.py data/translados_sinteticos.csv
```
O CSV pode ser regenerado com `cd translado && npx tsx scripts/export-dataset.ts ../ml/data/translados_sinteticos.csv` ou baixado pelo botão **Dataset (CSV)** no dashboard.

Resultado de referência (dados sintéticos, teste = 20% mais recentes, n = 652):

| Alvo | Modelo | MAE (min) | RMSE (min) | R² |
|---|---|---|---|---|
| Trânsito | Média por trajeto (baseline) | 2,16 | 2,82 | 0,46 |
| Trânsito | Random Forest | 1,95 | 2,51 | 0,57 |
| Espera | Média por trajeto (baseline) | 5,44 | 7,08 | 0,12 |
| Espera | Random Forest | 4,42 | 5,97 | 0,37 |

Esses números **validam o pipeline**, não o desempenho no hospital — o gerador sintético embute as hipóteses do pesquisador. A avaliação real depende dos dados coletados pelo próprio sistema no HCAA.

## Decisões de projeto
- **Eventos imutáveis** (SOLICITADO, ACEITO, INICIADO, CHEGADA, CANCELADO, LEITURA_INVALIDA) com origem do registro (`scan`/`manual`): garantem auditoria e formam a série temporal para a IA.
- **Leitura dupla da pulseira** (início e chegada): confirma a identidade do paciente e fecha o ciclo do translado; leitura divergente é bloqueada e registrada.
- **Recomendação de leitos explicável**: restrições rígidas filtram; pesos explícitos ordenam; o NIR decide (*human-in-the-loop*).
- **LGPD**: pseudonimização na interface (iniciais + prontuário mascarado), hash salgado do código da pulseira no backend, dataset de treino sem identificadores.
