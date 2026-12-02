import { beforeEach, describe, expect, it } from 'vitest'
import { scoreSUS, useStore } from '../store'
import { autenticar } from '../auth'

describe('rastreabilidade pela pulseira', () => {
  beforeEach(() => useStore.getState().reiniciar())

  it('bloqueia a leitura de uma pulseira de outro paciente e registra o evento', () => {
    const st = useStore.getState()
    const t = st.live.find((x) => x.status === 'aceito')!
    const outro = st.pacientes.find((p) => p.id !== t.pacienteId)!
    const r = st.iniciar(t.id, outro.pulseira, 'scan')
    expect(r.ok).toBe(false)
    const depois = useStore.getState().live.find((x) => x.id === t.id)!
    expect(depois.status).toBe('aceito')
    expect(depois.eventos.at(-1)?.tipo).toBe('LEITURA_INVALIDA')
  })

  it('registra início e chegada com a pulseira correta e move o paciente', () => {
    const st = useStore.getState()
    const t = st.live.find((x) => x.status === 'aceito')!
    const pac = st.pacientes.find((p) => p.id === t.pacienteId)!
    expect(st.iniciar(t.id, pac.pulseira, 'scan').ok).toBe(true)
    expect(useStore.getState().concluir(t.id, pac.pulseira, 'Equipe destino', 'scan').ok).toBe(true)
    const fim = useStore.getState()
    const tt = fim.live.find((x) => x.id === t.id)!
    expect(tt.status).toBe('concluido')
    expect(tt.eventos.map((e) => e.tipo)).toEqual(['SOLICITADO', 'ACEITO', 'INICIADO', 'CHEGADA'])
    expect(tt.concluidoEm! >= tt.iniciadoEm!).toBe(true)
    expect(fim.pacientes.find((p) => p.id === pac.id)!.setorAtual).toBe(t.destino)
  })

  it('cada nova solicitação já sai com previsão de espera e trânsito', () => {
    const st = useStore.getState()
    const pac = st.pacientes.find((p) => p.setorAtual === 'ICL')!
    const t = st.solicitar({ pacienteId: pac.id, destino: 'TC', prioridade: 'urgente', recursos: ['maca'], motivo: 'Exame de imagem', solicitante: 'teste' })
    expect(t.previsaoEsperaMin).toBeGreaterThan(0)
    expect(t.previsaoTransitoMin).toBeGreaterThan(0)
  })
})

describe('apoio', () => {
  it('escore SUS segue Brooke (1996)', () => {
    expect(scoreSUS([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])).toBe(50)
    expect(scoreSUS([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100)
    expect(scoreSUS([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0)
  })
  it('login de demonstração aceita só credenciais válidas', () => {
    expect(autenticar('admin', 'admin')?.abas).toContain('gestao')
    expect(autenticar('enfermeiro', 'enfermeiro')?.abas).not.toContain('gestao')
    expect(autenticar('admin', 'errada')).toBeNull()
  })
})
