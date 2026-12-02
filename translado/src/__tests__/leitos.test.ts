import { describe, expect, it } from 'vitest'
import { recomendarLeitos } from '../ai/leitos'
import { gerarSeed, mulberry32 } from '../domain/seed'
import type { Leito, Paciente } from '../domain/types'

// Teste de propriedade: em 200 cenários aleatórios de ocupação, nenhuma recomendação
// pode violar uma restrição rígida.
describe('recomendação de leitos — restrições rígidas', () => {
  const base = gerarSeed(new Date('2026-12-01T12:00:00-04:00').getTime())
  const r = mulberry32(42)

  function cenario(): { leitos: Leito[]; pacientes: Paciente[] } {
    const pacientes = base.pacientes.map((p) => ({ ...p }))
    const leitos = base.leitos.map((l) => ({ ...l }))
    for (const l of leitos) {
      const x = r()
      if (x < 0.25 && l.pacienteId) { l.status = 'livre'; l.pacienteId = undefined }
      else if (x < 0.3 && !l.pacienteId) l.status = 'higienizacao'
    }
    return { leitos, pacientes }
  }

  it('nunca recomenda leito ocupado, sexo misto, sem isolamento exigido ou UTI incompatível', () => {
    let avaliadas = 0
    for (let k = 0; k < 200; k++) {
      const { leitos, pacientes } = cenario()
      const pById = Object.fromEntries(pacientes.map((p) => [p.id, p]))
      const candidatos: Paciente[] = [
        ...pacientes.filter((p) => p.aguardandoLeito),
        { ...pacientes[0], id: 'X1', sexo: 'F', isolamento: true, especialidade: 'clinica', setorAtual: 'PA', leitoId: undefined },
        { ...pacientes[0], id: 'X2', sexo: 'M', isolamento: false, especialidade: 'intensiva', setorAtual: 'PA', leitoId: undefined },
      ]
      for (const pac of candidatos) {
        const { recomendacoes } = recomendarLeitos(pac, leitos, pacientes)
        for (const { leito } of recomendacoes) {
          avaliadas++
          expect(leito.status).toBe('livre')
          if (pac.isolamento) expect(leito.isolamento).toBe(true)
          expect(leito.setorId === 'UTI').toBe(pac.especialidade === 'intensiva')
          const colegas = leitos.filter((l) => l.setorId === leito.setorId && l.quarto === leito.quarto && l.id !== leito.id && l.pacienteId)
          for (const c of colegas) expect(pById[c.pacienteId!].sexo).toBe(pac.sexo)
        }
      }
    }
    expect(avaliadas).toBeGreaterThan(1000)
  })

  it('ordena por pontuação e prefere a unidade da especialidade', () => {
    const pac = base.pacientes.find((p) => p.aguardandoLeito && p.especialidade === 'cirurgica')!
    const { recomendacoes } = recomendarLeitos(pac, base.leitos, base.pacientes)
    const scores = recomendacoes.map((x) => x.score)
    expect([...scores].sort((a, b) => b - a)).toEqual(scores)
    expect(recomendacoes[0].leito.setorId).toBe('ICI')
    expect(recomendacoes[0].razoes.length).toBeGreaterThan(0)
  })

  it('não gasta leito de isolamento com quem não precisa quando há alternativa', () => {
    const pac = base.pacientes.find((p) => p.aguardandoLeito && !p.isolamento && p.especialidade === 'clinica')!
    const { recomendacoes } = recomendarLeitos(pac, base.leitos, base.pacientes)
    expect(recomendacoes[0].leito.isolamento).toBe(false)
  })
})
