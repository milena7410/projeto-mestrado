// Random Forest Regressor (CART + bagging) implementado em TypeScript para inferência no navegador.
// Na pesquisa, o treinamento de referência é feito em Python (scikit-learn/XGBoost) — ver pasta ml/.
import { mulberry32 } from '../domain/seed'

interface Node {
  f: number // feature (-1 = folha)
  t: number // limiar
  v: number // valor (média)
  l?: Node
  r?: Node
}

export interface ForestOptions {
  nTrees?: number
  maxDepth?: number
  minLeaf?: number
  mtry?: number // nº de features sorteadas por divisão
  nBins?: number
  seed?: number
}

export class RandomForestRegressor {
  trees: Node[] = []
  importances: number[] = []
  private opts: Required<ForestOptions>
  constructor(opts: ForestOptions = {}) {
    this.opts = { nTrees: 40, maxDepth: 10, minLeaf: 5, mtry: 0, nBins: 24, seed: 7, ...opts }
  }

  fit(X: number[][], y: number[]) {
    const n = X.length
    const p = X[0].length
    const mtry = this.opts.mtry || Math.max(1, Math.round(p / 3))
    const rand = mulberry32(this.opts.seed)
    // limiares candidatos por quantis
    const thresholds: number[][] = []
    for (let j = 0; j < p; j++) {
      const col = X.map((r) => r[j]).sort((a, b) => a - b)
      const uniq = [...new Set(col)]
      if (uniq.length <= this.opts.nBins) thresholds.push(uniq.slice(0, -1).map((v, i) => (v + uniq[i + 1]) / 2))
      else {
        const ts = new Set<number>()
        for (let b = 1; b < this.opts.nBins; b++) ts.add(col[Math.floor((b / this.opts.nBins) * n)])
        thresholds.push([...ts])
      }
    }
    this.importances = new Array(p).fill(0)
    this.trees = []
    for (let t = 0; t < this.opts.nTrees; t++) {
      const idx = Array.from({ length: n }, () => Math.floor(rand() * n))
      this.trees.push(this.build(X, y, idx, 0, mtry, thresholds, rand))
    }
    const tot = this.importances.reduce((a, b) => a + b, 0) || 1
    this.importances = this.importances.map((v) => v / tot)
    return this
  }

  private build(X: number[][], y: number[], idx: number[], depth: number, mtry: number, th: number[][], rand: () => number): Node {
    let sum = 0
    let sq = 0
    for (const i of idx) {
      sum += y[i]
      sq += y[i] * y[i]
    }
    const n = idx.length
    const mean = sum / n
    const sse = sq - (sum * sum) / n
    if (depth >= this.opts.maxDepth || n < 2 * this.opts.minLeaf || sse < 1e-9) return { f: -1, t: 0, v: mean }
    const p = X[0].length
    const feats: number[] = []
    while (feats.length < mtry) {
      const f = Math.floor(rand() * p)
      if (!feats.includes(f)) feats.push(f)
    }
    let best = { gain: 0, f: -1, t: 0 }
    for (const f of feats) {
      for (const t of th[f]) {
        let ls = 0, lq = 0, ln = 0
        for (const i of idx) {
          if (X[i][f] <= t) {
            ls += y[i]
            lq += y[i] * y[i]
            ln++
          }
        }
        const rn = n - ln
        if (ln < this.opts.minLeaf || rn < this.opts.minLeaf) continue
        const rs = sum - ls
        const rq = sq - lq
        const child = lq - (ls * ls) / ln + (rq - (rs * rs) / rn)
        const gain = sse - child
        if (gain > best.gain) best = { gain, f, t }
      }
    }
    if (best.f < 0) return { f: -1, t: 0, v: mean }
    this.importances[best.f] += best.gain
    const li: number[] = []
    const ri: number[] = []
    for (const i of idx) (X[i][best.f] <= best.t ? li : ri).push(i)
    return { f: best.f, t: best.t, v: mean, l: this.build(X, y, li, depth + 1, mtry, th, rand), r: this.build(X, y, ri, depth + 1, mtry, th, rand) }
  }

  predictOne(x: number[]) {
    let s = 0
    for (const root of this.trees) {
      let node = root
      while (node.f >= 0) node = x[node.f] <= node.t ? node.l! : node.r!
      s += node.v
    }
    return s / this.trees.length
  }
  predict(X: number[][]) {
    return X.map((x) => this.predictOne(x))
  }
}

export function metricas(y: number[], yhat: number[]) {
  const n = y.length
  let ae = 0, se = 0, sy = 0
  for (let i = 0; i < n; i++) {
    ae += Math.abs(y[i] - yhat[i])
    se += (y[i] - yhat[i]) ** 2
    sy += y[i]
  }
  const my = sy / n
  const sst = y.reduce((a, v) => a + (v - my) ** 2, 0)
  return { mae: ae / n, rmse: Math.sqrt(se / n), r2: 1 - se / sst, n }
}
