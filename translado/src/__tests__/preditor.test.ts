import { describe, expect, it } from 'vitest'
import { FEATURE_NAMES, entradaDe, features, treinarPreditor } from '../ai/preditor'
import { gerarSeed } from '../domain/seed'

const AGORA = new Date('2026-12-01T12:00:00-04:00').getTime()
const { translados } = gerarSeed(AGORA)
const hist = translados.filter((t) => t.status === 'concluido')
const pred = treinarPreditor(hist)

describe('módulo preditivo', () => {
  it('gera um vetor de atributos completo e sem valores inválidos', () => {
    for (const t of hist.slice(0, 200)) {
      const f = features(entradaDe(t))
      expect(f).toHaveLength(FEATURE_NAMES.length)
      expect(f.every(Number.isFinite)).toBe(true)
    }
  })

  it('usa divisão temporal: o teste é posterior ao treino', () => {
    for (const a of pred.avaliacao) {
      const ord = [...hist].sort((x, y) => x.criadoEm - y.criadoEm)
      expect(ord[a.nTreino - 1].criadoEm).toBeLessThanOrEqual(a.corte)
      expect(a.nTreino + a.nTeste).toBe(hist.length)
    }
  })

  it.each(['transito', 'espera'] as const)('Random Forest supera os dois baselines (%s)', (alvo) => {
    const a = pred.avaliacao.find((x) => x.alvo === alvo)!
    expect(a.rf.mae).toBeLessThan(a.baselinePar.mae)
    expect(a.rf.mae).toBeLessThan(a.baselineGlobal.mae)
    expect(a.rf.rmse).toBeLessThan(a.baselinePar.rmse)
  })

  it('atinge a meta de MAE < 5 min nos dados sintéticos', () => {
    for (const a of pred.avaliacao) expect(a.rf.mae).toBeLessThan(5)
  })

  it('responde a mudanças plausíveis: mais andares e isolamento aumentam o trânsito previsto', () => {
    const base = { origem: 'TC', destino: 'RX', prioridade: 'eletivo' as const, recursos: ['cadeira' as const], ts: AGORA, carga: 3 }
    const perto = pred.prever(base).transito
    const longe = pred.prever({ ...base, origem: 'OHE', destino: 'RT' }).transito
    const iso = pred.prever({ ...base, origem: 'OHE', destino: 'RT', recursos: ['maca', 'isolamento'] }).transito
    expect(longe).toBeGreaterThan(perto)
    expect(iso).toBeGreaterThan(longe)
  })

  it('prioriza emergência: espera prevista menor que a do eletivo', () => {
    const e = { origem: 'ICL', destino: 'TC', recursos: ['maca' as const], ts: AGORA, carga: 3 }
    expect(pred.prever({ ...e, prioridade: 'emergencia' }).espera).toBeLessThan(pred.prever({ ...e, prioridade: 'eletivo' }).espera)
  })
})
