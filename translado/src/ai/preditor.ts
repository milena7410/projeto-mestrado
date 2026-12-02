// Módulo Preditivo (Etapa 3 da DSR): estimativa do tempo de espera (solicitação→início)
// e do tempo de trânsito (início→chegada) a partir de atributos do translado.
import { SETORES, setorById } from '../domain/hospital'
import type { Prioridade, Recurso, TipoSetor, Translado } from '../domain/types'
import { RandomForestRegressor, metricas } from './forest'

const TIPOS: TipoSetor[] = ['emergencia', 'internacao', 'uti', 'cirurgia', 'exame', 'ambulatorio']
const PRIO: Prioridade[] = ['emergencia', 'urgente', 'eletivo']
const RECS: Recurso[] = ['maca', 'cadeira', 'oxigenio', 'monitor', 'isolamento']

export const FEATURE_NAMES = [
  'andar_origem', 'andar_destino', 'delta_andares', 'muda_bloco',
  ...TIPOS.map((t) => `origem_${t}`), ...TIPOS.map((t) => `destino_${t}`),
  'prioridade_ord', 'hora', 'dia_semana', 'fim_de_semana', 'turno_noite',
  ...RECS.map((r) => `rec_${r}`), 'carga_ativa',
]

export const FEATURE_LABEL: Record<string, string> = {
  andar_origem: 'Andar de origem', andar_destino: 'Andar de destino', delta_andares: 'Nº de andares percorridos', muda_bloco: 'Troca de bloco',
  prioridade_ord: 'Prioridade clínica', hora: 'Hora da solicitação', dia_semana: 'Dia da semana', fim_de_semana: 'Fim de semana', turno_noite: 'Turno noturno',
  rec_maca: 'Uso de maca', rec_cadeira: 'Cadeira de rodas', rec_oxigenio: 'Oxigênio', rec_monitor: 'Monitor', rec_isolamento: 'Precaução/isolamento', carga_ativa: 'Carga de translados ativos',
  ...Object.fromEntries(TIPOS.map((t) => [`origem_${t}`, `Origem: ${t}`])),
  ...Object.fromEntries(TIPOS.map((t) => [`destino_${t}`, `Destino: ${t}`])),
}

export interface EntradaPredicao {
  origem: string
  destino: string
  prioridade: Prioridade
  recursos: Recurso[]
  ts: number
  carga: number
}

export function features(e: EntradaPredicao): number[] {
  const o = setorById[e.origem] ?? SETORES[0]
  const d = setorById[e.destino] ?? SETORES[0]
  const dt = new Date(e.ts)
  const h = dt.getHours()
  const dow = dt.getDay()
  return [
    o.andar, d.andar, Math.abs(o.andar - d.andar), o.bloco !== d.bloco ? 1 : 0,
    ...TIPOS.map((t) => (o.tipo === t ? 1 : 0)), ...TIPOS.map((t) => (d.tipo === t ? 1 : 0)),
    PRIO.indexOf(e.prioridade), h, dow, dow === 0 || dow === 6 ? 1 : 0, h < 7 || h >= 19 ? 1 : 0,
    ...RECS.map((r) => (e.recursos.includes(r) ? 1 : 0)), e.carga,
  ]
}

export const entradaDe = (t: Translado): EntradaPredicao => ({ origem: t.origem, destino: t.destino, prioridade: t.prioridade, recursos: t.recursos, ts: t.criadoEm, carga: t.cargaNaSolicitacao })

export interface ResultadoModelo {
  alvo: 'espera' | 'transito'
  rf: ReturnType<typeof metricas>
  baselineGlobal: ReturnType<typeof metricas>
  baselinePar: ReturnType<typeof metricas>
  importancias: { nome: string; valor: number }[]
  amostra: { real: number; previsto: number }[]
  nTreino: number
  nTeste: number
  corte: number
}

export interface Preditor {
  espera: RandomForestRegressor
  transito: RandomForestRegressor
  avaliacao: ResultadoModelo[]
  treinadoEm: number
  prever: (e: EntradaPredicao) => { espera: number; transito: number }
}

function avaliarETreinar(hist: Translado[], alvo: 'espera' | 'transito') {
  const y = (t: Translado) => (alvo === 'espera' ? (t.iniciadoEm! - t.criadoEm) / 60000 : (t.concluidoEm! - t.iniciadoEm!) / 60000)
  const ord = [...hist].sort((a, b) => a.criadoEm - b.criadoEm)
  const cut = Math.floor(ord.length * 0.8) // divisão temporal (treino = 80% mais antigos)
  const tr = ord.slice(0, cut)
  const te = ord.slice(cut)
  const Xtr = tr.map((t) => features(entradaDe(t)))
  const ytr = tr.map(y)
  const Xte = te.map((t) => features(entradaDe(t)))
  const yte = te.map(y)
  const rf = new RandomForestRegressor({ nTrees: 30, maxDepth: 9, minLeaf: 6, seed: alvo === 'espera' ? 11 : 13 }).fit(Xtr, ytr)
  const pred = rf.predict(Xte)
  const mediaGlobal = ytr.reduce((a, b) => a + b, 0) / ytr.length
  const porPar = new Map<string, number[]>()
  tr.forEach((t, i) => {
    const k = `${t.origem}>${t.destino}`
    porPar.set(k, [...(porPar.get(k) ?? []), ytr[i]])
  })
  const mediaPar = (t: Translado) => {
    const v = porPar.get(`${t.origem}>${t.destino}`)
    return v ? v.reduce((a, b) => a + b, 0) / v.length : mediaGlobal
  }
  const res: ResultadoModelo = {
    alvo,
    rf: metricas(yte, pred),
    baselineGlobal: metricas(yte, yte.map(() => mediaGlobal)),
    baselinePar: metricas(yte, te.map(mediaPar)),
    importancias: rf.importances.map((v, i) => ({ nome: FEATURE_NAMES[i], valor: v })).sort((a, b) => b.valor - a.valor),
    amostra: yte.map((v, i) => ({ real: v, previsto: pred[i] })).filter((_, i) => i % Math.max(1, Math.floor(yte.length / 300)) === 0),
    nTreino: tr.length,
    nTeste: te.length,
    corte: te[0]?.criadoEm ?? 0,
  }
  // modelo final re-treinado com todo o histórico
  const final = new RandomForestRegressor({ nTrees: 30, maxDepth: 9, minLeaf: 6, seed: 99 }).fit(
    ord.map((t) => features(entradaDe(t))),
    ord.map(y),
  )
  return { res, final }
}

export function treinarPreditor(translados: Translado[]): Preditor {
  const hist = translados.filter((t) => t.status === 'concluido' && t.iniciadoEm && t.concluidoEm)
  const a = avaliarETreinar(hist, 'espera')
  const b = avaliarETreinar(hist, 'transito')
  return {
    espera: a.final,
    transito: b.final,
    avaliacao: [a.res, b.res],
    treinadoEm: Date.now(),
    prever: (e) => {
      const x = features(e)
      return { espera: a.final.predictOne(x), transito: b.final.predictOne(x) }
    },
  }
}
