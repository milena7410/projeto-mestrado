// Exporta o histórico sintético para CSV (entrada do pipeline Python em ml/).
// Uso: npx tsx scripts/export-dataset.ts ../ml/data/translados_sinteticos.csv
import { writeFileSync } from 'node:fs'
import { gerarSeed } from '../src/domain/seed'
import { FEATURE_NAMES, entradaDe, features } from '../src/ai/preditor'

const out = process.argv[2] ?? 'translados_sinteticos.csv'
const agora = new Date('2026-12-01T12:00:00-04:00').getTime()
const { translados } = gerarSeed(agora)
const cab = ['id', 'criado_em', 'origem', 'destino', 'prioridade', 'recursos', 'status', 'espera_min', 'transito_min', ...FEATURE_NAMES]
const linhas = translados
  .filter((t) => t.status === 'concluido' || t.status === 'cancelado')
  .map((t) => [t.id, new Date(t.criadoEm).toISOString(), t.origem, t.destino, t.prioridade, t.recursos.join('|'), t.status, t.iniciadoEm ? ((t.iniciadoEm - t.criadoEm) / 60000).toFixed(2) : '', t.concluidoEm && t.iniciadoEm ? ((t.concluidoEm - t.iniciadoEm) / 60000).toFixed(2) : '', ...features(entradaDe(t))].join(','))
writeFileSync(out, [cab.join(','), ...linhas].join('\n'))
console.log(`${linhas.length} translados exportados para ${out}`)
