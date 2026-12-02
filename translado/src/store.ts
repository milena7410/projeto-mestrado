import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { MAQUEIROS } from './domain/hospital'
import { gerarSeed } from './domain/seed'
import type { Evento, Leito, Paciente, Perfil, Prioridade, Recurso, RespostaSUS, Translado } from './domain/types'
import { treinarPreditor, type Preditor } from './ai/preditor'

// ---------- Histórico (regenerado de forma determinística a partir da semente) ----------
let cacheSeed: { agora: number; data: ReturnType<typeof gerarSeed> } | null = null
export function seedDe(agora: number) {
  if (!cacheSeed || cacheSeed.agora !== agora) cacheSeed = { agora, data: gerarSeed(agora) }
  return cacheSeed.data
}
const ATIVOS = (t: Translado) => t.status === 'solicitado' || t.status === 'aceito' || t.status === 'em_transito'

let cachePred: { agora: number; p: Preditor } | null = null
export function preditorDe(agora: number): Preditor {
  if (!cachePred || cachePred.agora !== agora) {
    const hist = seedDe(agora).translados.filter((t) => !ATIVOS(t))
    cachePred = { agora, p: treinarPreditor(hist) }
  }
  return cachePred.p
}

export type Resultado = { ok: true } | { ok: false; erro: string }

interface Estado {
  seedAgora: number
  pacientes: Paciente[]
  leitos: Leito[]
  live: Translado[] // translados criados/alterados durante o uso (os ativos da semente + novos)
  sus: RespostaSUS[]
  perfil: Perfil
  maqueiroId: string
  setorDestino: string
  setorSolicitante: string
  pseudonimizar: boolean
  seq: number
  usuario?: string

  entrar: (login: string) => void
  sair: () => void

  setPerfil: (p: Perfil) => void
  setMaqueiro: (id: string) => void
  setSetorDestino: (id: string) => void
  setSetorSolicitante: (id: string) => void
  setPseudonimizar: (v: boolean) => void
  solicitar: (d: { pacienteId: string; destino: string; prioridade: Prioridade; recursos: Recurso[]; motivo: string; solicitante: string }) => Translado
  aceitar: (id: string, maqueiroId: string) => void
  iniciar: (id: string, codigoLido: string, via: Evento['via']) => Resultado
  concluir: (id: string, codigoLido: string, ator: string, via: Evento['via']) => Resultado
  cancelar: (id: string, motivo: string, ator: string) => void
  alocarLeito: (pacienteId: string, leitoId: string) => Translado
  setStatusLeito: (leitoId: string, status: Leito['status']) => void
  registrarSUS: (perfil: Perfil, respostas: number[]) => number
  reiniciar: () => void
}

function estadoInicial() {
  const agora = Date.now()
  const s = seedDe(agora)
  return {
    seedAgora: agora,
    pacientes: s.pacientes,
    leitos: s.leitos,
    live: s.translados.filter(ATIVOS),
    sus: [] as RespostaSUS[],
    seq: 1,
  }
}

export function scoreSUS(r: number[]) {
  // Brooke (1996): itens ímpares (r-1), pares (5-r); soma × 2,5
  const s = r.reduce((acc, v, i) => acc + (i % 2 === 0 ? v - 1 : 5 - v), 0)
  return s * 2.5
}

const nomeMaq = (id: string) => MAQUEIROS.find((m) => m.id === id)?.nome ?? id

export const useStore = create<Estado>()(
  persist(
    (set, get) => ({
      ...estadoInicial(),
      perfil: 'nir',
      maqueiroId: 'M01',
      setorDestino: 'TC',
      setorSolicitante: 'ICL',
      pseudonimizar: true,
      usuario: undefined,

      entrar: (usuario) => set({ usuario }),
      sair: () => set({ usuario: undefined }),
      setPerfil: (perfil) => set({ perfil }),
      setMaqueiro: (maqueiroId) => set({ maqueiroId }),
      setSetorDestino: (setorDestino) => set({ setorDestino }),
      setSetorSolicitante: (setorSolicitante) => set({ setorSolicitante }),
      setPseudonimizar: (pseudonimizar) => set({ pseudonimizar }),

      solicitar: (d) => {
        const st = get()
        const pac = st.pacientes.find((p) => p.id === d.pacienteId)!
        const agora = Date.now()
        const carga = st.live.filter(ATIVOS).length
        const pred = preditorDe(st.seedAgora).prever({ origem: pac.setorAtual, destino: d.destino, prioridade: d.prioridade, recursos: d.recursos, ts: agora, carga })
        const t: Translado = {
          id: `T${String(Math.max(...seedDe(st.seedAgora).translados.map((x) => parseInt(x.id.slice(1), 10))) + st.seq).padStart(5, '0')}`,
          pacienteId: pac.id,
          origem: pac.setorAtual,
          destino: d.destino,
          prioridade: d.prioridade,
          recursos: d.recursos,
          motivo: d.motivo,
          solicitante: d.solicitante,
          status: 'solicitado',
          criadoEm: agora,
          cargaNaSolicitacao: carga,
          previsaoEsperaMin: pred.espera,
          previsaoTransitoMin: pred.transito,
          eventos: [{ ts: agora, tipo: 'SOLICITADO', ator: d.solicitante, via: 'manual' }],
        }
        set({ live: [...st.live, t], seq: st.seq + 1 })
        return t
      },
      aceitar: (id, maqueiroId) =>
        set((st) => ({
          live: st.live.map((t) => (t.id === id && t.status === 'solicitado' ? { ...t, status: 'aceito', maqueiroId, aceitoEm: Date.now(), eventos: [...t.eventos, { ts: Date.now(), tipo: 'ACEITO', ator: nomeMaq(maqueiroId), via: 'manual' }] } : t)),
        })),
      iniciar: (id, codigo, via) => {
        const st = get()
        const t = st.live.find((x) => x.id === id)!
        const pac = st.pacientes.find((p) => p.id === t.pacienteId)!
        const agora = Date.now()
        if (codigo.trim() !== pac.pulseira) {
          set({ live: st.live.map((x) => (x.id === id ? { ...x, eventos: [...x.eventos, { ts: agora, tipo: 'LEITURA_INVALIDA', ator: nomeMaq(t.maqueiroId ?? ''), via, detalhe: `Pulseira lida não corresponde ao paciente (${codigo.slice(0, 18)})` }] } : x)) })
          return { ok: false, erro: 'A pulseira lida NÃO corresponde ao paciente deste translado. Confira a identificação antes de prosseguir.' }
        }
        set({ live: st.live.map((x) => (x.id === id ? { ...x, status: 'em_transito', iniciadoEm: agora, eventos: [...x.eventos, { ts: agora, tipo: 'INICIADO', ator: nomeMaq(t.maqueiroId ?? ''), via }] } : x)) })
        return { ok: true }
      },
      concluir: (id, codigo, ator, via) => {
        const st = get()
        const t = st.live.find((x) => x.id === id)!
        const pac = st.pacientes.find((p) => p.id === t.pacienteId)!
        const agora = Date.now()
        if (codigo.trim() !== pac.pulseira) {
          set({ live: st.live.map((x) => (x.id === id ? { ...x, eventos: [...x.eventos, { ts: agora, tipo: 'LEITURA_INVALIDA', ator, via, detalhe: 'Pulseira divergente na chegada' }] } : x)) })
          return { ok: false, erro: 'A pulseira lida NÃO corresponde ao paciente esperado neste destino.' }
        }
        // ao concluir uma admissão/transferência para internação, o paciente passa a estar no setor de destino
        const pacientes = st.pacientes.map((p) => (p.id === pac.id ? { ...p, setorAtual: t.destino, aguardandoLeito: false } : p))
        set({
          pacientes,
          live: st.live.map((x) => (x.id === id ? { ...x, status: 'concluido', concluidoEm: agora, eventos: [...x.eventos, { ts: agora, tipo: 'CHEGADA', ator, via }] } : x)),
        })
        return { ok: true }
      },
      cancelar: (id, motivo, ator) =>
        set((st) => ({
          live: st.live.map((t) => (t.id === id ? { ...t, status: 'cancelado', canceladoEm: Date.now(), motivoCancelamento: motivo, eventos: [...t.eventos, { ts: Date.now(), tipo: 'CANCELADO', ator, via: 'manual', detalhe: motivo }] } : t)),
        })),
      alocarLeito: (pacienteId, leitoId) => {
        const st = get()
        const leito = st.leitos.find((l) => l.id === leitoId)!
        set({
          leitos: st.leitos.map((l) => (l.id === leitoId ? { ...l, status: 'ocupado', pacienteId } : l)),
          pacientes: st.pacientes.map((p) => (p.id === pacienteId ? { ...p, leitoId } : p)),
        })
        const pac = get().pacientes.find((p) => p.id === pacienteId)!
        return get().solicitar({ pacienteId, destino: leito.setorId, prioridade: pac.isolamento ? 'urgente' : 'urgente', recursos: pac.isolamento ? ['maca', 'isolamento'] : ['maca'], motivo: 'Admissão em internação (leito alocado pelo NIR)', solicitante: 'NIR' })
      },
      setStatusLeito: (leitoId, status) =>
        set((st) => ({ leitos: st.leitos.map((l) => (l.id === leitoId ? { ...l, status, pacienteId: status === 'ocupado' ? l.pacienteId : undefined } : l)) })),
      registrarSUS: (perfil, respostas) => {
        const score = scoreSUS(respostas)
        set((st) => ({ sus: [...st.sus, { id: `S${st.sus.length + 1}`, ts: Date.now(), perfil, respostas, score }] }))
        return score
      },
      reiniciar: () => {
        cacheSeed = null
        cachePred = null
        set({ ...estadoInicial() })
      },
    }),
    { name: 'translado-hcaa-v2', version: 2 },
  ),
)

export const ehAtivo = ATIVOS

export function useTodosTranslados() {
  const seedAgora = useStore((s) => s.seedAgora)
  const live = useStore((s) => s.live)
  const hist = useMemo(() => seedDe(seedAgora).translados.filter((t) => !ATIVOS(t)), [seedAgora])
  const todos = useMemo(() => [...hist, ...live], [hist, live])
  return { hist, live, todos }
}
