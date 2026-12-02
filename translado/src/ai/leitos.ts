// Módulo de Apoio à Decisão (Etapa 3 da DSR): recomendação de leitos ao NIR.
// Abordagem híbrida: (1) motor de regras com restrições rígidas (viabilidade) e
// (2) função de pontuação multicritério com pesos explícitos (restrições flexíveis).
// A decisão final é sempre do profissional do NIR (human-in-the-loop).
import { setorById } from '../domain/hospital'
import type { Leito, Paciente } from '../domain/types'

export interface Pesos {
  especialidade: number
  proximidade: number
  ocupacaoQuarto: number
  isolamentoOcioso: number
}
export const PESOS_PADRAO: Pesos = { especialidade: 50, proximidade: 15, ocupacaoQuarto: 20, isolamentoOcioso: 25 }

const SETOR_DA_ESPECIALIDADE: Record<Paciente['especialidade'], string> = {
  clinica: 'ICL',
  cirurgica: 'ICI',
  'clinica-2': 'OHE',
  intensiva: 'UTI',
}

export interface Recomendacao {
  leito: Leito
  score: number
  razoes: string[]
}
export interface Descartes {
  status: number
  sexo: number
  isolamento: number
  uti: number
}

export function recomendarLeitos(pac: Paciente, leitos: Leito[], pacientes: Paciente[], pesos: Pesos = PESOS_PADRAO) {
  const pById = Object.fromEntries(pacientes.map((p) => [p.id, p]))
  const porQuarto = new Map<string, Leito[]>()
  for (const l of leitos) {
    const k = `${l.setorId}-${l.quarto}`
    porQuarto.set(k, [...(porQuarto.get(k) ?? []), l])
  }
  const descartes: Descartes = { status: 0, sexo: 0, isolamento: 0, uti: 0 }
  const recs: Recomendacao[] = []
  const alvo = SETOR_DA_ESPECIALIDADE[pac.especialidade]
  const origem = setorById[pac.setorAtual]

  for (const l of leitos) {
    // --- Restrições rígidas ---
    if (l.status !== 'livre') { descartes.status++; continue }
    if ((l.setorId === 'UTI') !== (pac.especialidade === 'intensiva')) { descartes.uti++; continue }
    if (pac.isolamento && !l.isolamento) { descartes.isolamento++; continue }
    const companheiros = (porQuarto.get(`${l.setorId}-${l.quarto}`) ?? []).filter((x) => x.id !== l.id && x.pacienteId).map((x) => pById[x.pacienteId!]).filter(Boolean)
    if (companheiros.some((c) => c.sexo !== pac.sexo)) { descartes.sexo++; continue }

    // --- Pontuação (restrições flexíveis) ---
    const razoes: string[] = []
    let score = 0
    if (l.setorId === alvo) {
      score += pesos.especialidade
      razoes.push(`Unidade compatível com a especialidade (${setorById[l.setorId].nome})`)
    } else razoes.push(`Fora da unidade de referência — leito ${setorById[l.setorId].nome}`)
    const dist = Math.abs(setorById[l.setorId].andar - origem.andar) + (setorById[l.setorId].bloco !== origem.bloco ? 1 : 0)
    const prox = Math.max(0, 1 - dist / 6)
    score += pesos.proximidade * prox
    if (dist <= 2) razoes.push('Deslocamento curto a partir da origem')
    if (companheiros.length === 0 && l.capacidadeQuarto > 1) {
      score += pesos.ocupacaoQuarto * 0.5
      razoes.push(`Quarto vazio — define o sexo do quarto (${pac.sexo === 'F' ? 'feminino' : 'masculino'})`)
    } else if (companheiros.length > 0) {
      score += pesos.ocupacaoQuarto
      razoes.push('Completa quarto já ocupado por paciente do mesmo sexo (preserva vagas)')
    } else {
      score += pesos.ocupacaoQuarto * 0.75
    }
    if (l.isolamento && !pac.isolamento) {
      score -= pesos.isolamentoOcioso
      razoes.push('Penalidade: usa leito de isolamento sem necessidade')
    }
    if (pac.isolamento && l.isolamento) razoes.push('Leito de isolamento atende à precaução exigida')
    recs.push({ leito: l, score: Math.round(score * 10) / 10, razoes })
  }
  recs.sort((a, b) => b.score - a.score)
  return { recomendacoes: recs, descartes }
}
