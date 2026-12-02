# Mapeamento sistemático — execução de 01/12/2026

## Funil (PRISMA)

| Etapa | PubMed | IEEE Xplore | Outros métodos | Total |
|---|---|---|---|---|
| Identificados na busca | 314 | 245 | — | 559 |
| Duplicados removidos | — | 1 | — | 558 únicos |
| Excluídos na leitura do título | 277 | 205 | — | 482 |
| Lidos no resumo | 37 | 39 | — | 76 |
| Excluídos na leitura do resumo | 8 | 7 | — | 15 |
| Incluídos das bases | 29 | 32 | — | 61 |
| Estudos de controle (busca exploratória) | — | — | 5 | 5 |
| **Total no mapeamento** | | | | **66** |

Pendentes: ACM Digital Library (o site exigiu verificação humana), Scopus e Web of Science (exigem acesso institucional pela CAPES/CAFe), SBC OpenLib; leitura do texto completo.

A triagem foi feita por Claude (IA) como primeira avaliadora e precisa ser conferida pela mestranda e, numa amostra, pela orientadora (cálculo do kappa). Cada decisão, com o motivo, está em `triagem_mapeamento.csv`.

## Strings executadas

**PubMed** (campo título/resumo, 2010–2026, inglês ou português):

```
("patient transport"[tiab] OR "patient transportation"[tiab] OR "intra-hospital transport"[tiab] OR "intrahospital transport"[tiab] OR "in-hospital transport"[tiab] OR "hospital porter"[tiab] OR "porter service"[tiab] OR porters[tiab] OR "bed management"[tiab] OR "bed assignment"[tiab] OR "bed allocation"[tiab] OR "patient-to-bed"[tiab] OR "patient tracking"[tiab]) AND (hospital*[tiab] OR "health care"[tiab] OR healthcare[tiab]) AND (barcode[tiab] OR "bar code"[tiab] OR "bar-code"[tiab] OR RFID[tiab] OR "real-time location"[tiab] OR RTLS[tiab] OR "mobile application"[tiab] OR "mobile app"[tiab] OR "web application"[tiab] OR "machine learning"[tiab] OR "artificial intelligence"[tiab] OR predict*[tiab] OR optimi*[tiab] OR "decision support"[tiab]) AND 2010:2026[dp] AND (english[la] OR portuguese[la])
```

**IEEE Xplore** (busca por comando, 2010–2026):

```
("patient transport" OR "patient transportation" OR "intra-hospital transport" OR "intrahospital transport" OR "in-hospital transport" OR "hospital porter" OR "porter service" OR porters OR "bed management" OR "bed assignment" OR "bed allocation" OR "patient-to-bed" OR "patient tracking") AND (hospital* OR "health care" OR healthcare) AND (barcode OR "bar code" OR RFID OR "real-time location" OR RTLS OR "mobile application" OR "mobile app" OR "web application" OR "machine learning" OR "artificial intelligence" OR predict* OR optimi* OR "decision support")
```

Calibração: o termo "patient flow" foi retirado do grupo 1 porque, combinado com "predict*", trazia milhares de estudos de previsão de internação e de tempo de permanência, fora do escopo.

## Como importar no StArt

1. Novo projeto → aba **Planning**: copie objetivo, questões Q1–Q5, string, bases e critérios do texto de qualificação (Seção 3).
2. **Execution → Studies Identification**: crie uma sessão de busca por base (PubMed, IEEE Xplore) e importe `pubmed_314.bib` e `ieee_245.bib`; crie a sessão "Outros métodos" com `estudos_controle.bib`.
3. O StArt marca a duplicata (IEEE 6611100 = PubMed 24111287).
4. **Selection**: aceite ou rejeite usando a coluna `status` e o `motivo` da planilha `triagem_mapeamento.csv`.
5. **Extraction**: use as colunas `grupo`, `q1`, `tecnica` e `validacao` para preencher o formulário.
