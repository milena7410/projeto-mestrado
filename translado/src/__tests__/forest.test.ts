import { describe, expect, it } from 'vitest'
import { RandomForestRegressor, metricas } from '../ai/forest'
import { mulberry32 } from '../domain/seed'

describe('Random Forest (implementação TypeScript)', () => {
  it('aprende uma função não linear conhecida (R² > 0,9)', () => {
    const r = mulberry32(1)
    const X: number[][] = []
    const y: number[] = []
    for (let i = 0; i < 800; i++) {
      const a = r() * 10, b = r() * 10
      X.push([a, b])
      y.push(3 * a + (b > 5 ? 10 : 0) + (r() - 0.5))
    }
    const rf = new RandomForestRegressor({ nTrees: 25, maxDepth: 8, seed: 3 }).fit(X.slice(0, 600), y.slice(0, 600))
    const m = metricas(y.slice(600), rf.predict(X.slice(600)))
    expect(m.r2).toBeGreaterThan(0.9)
  })

  it('é determinística para a mesma semente', () => {
    const X = [[1], [2], [3], [4], [5], [6], [7], [8], [9], [10], [11], [12], [13], [14]]
    const y = X.map(([v]) => v * 2)
    const a = new RandomForestRegressor({ nTrees: 5, minLeaf: 2, seed: 9 }).fit(X, y).predictOne([7])
    const b = new RandomForestRegressor({ nTrees: 5, minLeaf: 2, seed: 9 }).fit(X, y).predictOne([7])
    expect(a).toBe(b)
  })

  it('importâncias somam 1 e apontam o atributo informativo', () => {
    const r = mulberry32(5)
    const X = Array.from({ length: 400 }, () => [r(), r() * 10])
    const y = X.map(([, b]) => b * 2)
    const rf = new RandomForestRegressor({ nTrees: 15, seed: 2, mtry: 2 }).fit(X, y)
    expect(rf.importances.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 6)
    expect(rf.importances[1]).toBeGreaterThan(rf.importances[0])
  })
})

describe('métricas', () => {
  it('calcula MAE, RMSE e R² conforme as fórmulas do projeto', () => {
    const m = metricas([1, 2, 3, 4], [2, 2, 2, 6])
    expect(m.mae).toBeCloseTo(1, 10) // (1+0+1+2)/4
    expect(m.rmse).toBeCloseTo(Math.sqrt(1.5), 10) // (1+0+1+4)/4
    expect(m.r2).toBeCloseTo(1 - 6 / 5, 10)
  })
})
