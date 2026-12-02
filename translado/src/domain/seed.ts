// Gerador de dados SINTÉTICOS para demonstração e para a prova de conceito dos modelos.
// Nenhum dado real de paciente é utilizado. Os parâmetros do gerador são hipóteses
// plausíveis e serão substituídos pelos dados coletados no HCAA (Etapa 3 da DSR).
import { MAQUEIROS, MOTIVOS, setorById } from './hospital'
import type { Leito, Paciente, Prioridade, Recurso, Translado } from './types'

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type RNG = () => number
const pick = <T,>(r: RNG, xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
const normal = (r: RNG) => {
  const u = Math.max(r(), 1e-9)
  const v = r()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
const lognormal = (r: RNG, s: number) => Math.exp(normal(r) * s)
function weighted<T>(r: RNG, items: [T, number][]): T {
  const tot = items.reduce((a, [, w]) => a + w, 0)
  let x = r() * tot
  for (const [it, w] of items) {
    if ((x -= w) <= 0) return it
  }
  return items[items.length - 1][0]
}

const NOMES_F = ['Ana', 'Maria', 'Júlia', 'Beatriz', 'Helena', 'Luiza', 'Rosa', 'Cláudia', 'Sandra', 'Teresa', 'Patrícia', 'Fernanda', 'Lúcia', 'Marta', 'Vera']
const NOMES_M = ['João', 'José', 'Carlos', 'Paulo', 'Pedro', 'Antônio', 'Luís', 'Marcos', 'Rafael', 'Sérgio', 'Roberto', 'Eduardo', 'Jorge', 'Mário', 'Fábio']
const SOBRENOMES = ['Silva', 'Souza', 'Oliveira', 'Pereira', 'Lima', 'Ferreira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Gomes', 'Ribeiro', 'Martins', 'Barbosa', 'Rocha', 'Dias', 'Moraes']

// --- Leitos (estrutura exemplificativa) ---
function gerarLeitos(): Leito[] {
  const leitos: Leito[] = []
  const add = (setorId: string, quartos: string[], cap: number, iso: boolean) => {
    for (const q of quartos)
      for (let i = 0; i < cap; i++)
        leitos.push({ id: `${setorId}-${q}${cap > 1 ? String.fromCharCode(65 + i) : ''}`, setorId, quarto: q, numero: `${q}${cap > 1 ? String.fromCharCode(65 + i) : ''}`, capacidadeQuarto: cap, isolamento: iso, status: 'livre' })
  }
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i))
  add('ICL', range(201, 212), 2, false)
  add('ICL', range(213, 214), 1, true)
  add('ICI', range(301, 310), 2, false)
  add('ICI', range(311, 312), 1, true)
  add('OHE', range(401, 406), 2, false)
  add('OHE', range(407, 408), 1, true)
  add('UTI', range(1, 10).map((n) => `U${String(n).padStart(2, '0')}`), 1, false)
  for (const l of leitos) if (l.setorId === 'UTI' && (l.quarto === 'U09' || l.quarto === 'U10')) l.isolamento = true
  return leitos
}

const especialidadeDoSetor = (s: string): Paciente['especialidade'] => (s === 'ICI' ? 'cirurgica' : s === 'OHE' ? 'clinica-2' : s === 'UTI' ? 'intensiva' : 'clinica')

let seqPac = 0
function novoPaciente(r: RNG, sexo: 'F' | 'M', setor: string, extra: Partial<Paciente> = {}): Paciente {
  seqPac++
  const pront = String(100000 + Math.floor(r() * 899999))
  return {
    id: `P${String(seqPac).padStart(4, '0')}`,
    prontuario: pront,
    pulseira: `HCAA${pront}${String(seqPac % 97).padStart(2, '0')}`,
    nome: `${pick(r, sexo === 'F' ? NOMES_F : NOMES_M)} ${pick(r, SOBRENOMES)} ${pick(r, SOBRENOMES)}`,
    sexo,
    idade: 18 + Math.floor(r() * 70),
    setorAtual: setor,
    isolamento: false,
    especialidade: especialidadeDoSetor(setor),
    ...extra,
  }
}

// --- Modelo gerador de tempos (hipótese de verdade-base para a simulação) ---
export function tempoEsperaSintetico(r: RNG, p: Prioridade, hora: number, dow: number, carga: number) {
  const base = p === 'emergencia' ? 4 : p === 'urgente' ? 9 : 16
  const noite = hora < 7 || hora >= 19 ? 1.3 : 1
  const fds = dow === 0 || dow === 6 ? 0.9 : 1
  return Math.max(1, base * (1 + 0.07 * carga) * noite * fds * lognormal(r, 0.35))
}
export function tempoTransitoSintetico(r: RNG, origem: string, destino: string, recursos: Recurso[], hora: number, carga: number) {
  const o = setorById[origem]
  const d = setorById[destino]
  const dAndar = Math.abs(o.andar - d.andar)
  let t = 3 + 1.4 * dAndar + (dAndar > 0 ? 2 : 0) + (o.bloco !== d.bloco ? 2.5 : 0)
  if (recursos.includes('maca')) t += 1.5
  if (recursos.includes('oxigenio')) t += 1.2
  if (recursos.includes('monitor')) t += 2
  if (recursos.includes('isolamento')) t += 3.5
  if (d.tipo === 'exame') t += 1
  if ((hora >= 10 && hora < 12) || (hora >= 14 && hora < 16)) t += 1.5 // pico de elevadores
  t += 0.15 * carga
  return Math.max(2, (t + normal(r) * 1.2) * lognormal(r, 0.15))
}

const PERFIL_HORA = [0.3, 0.2, 0.2, 0.2, 0.3, 0.5, 1.2, 2.2, 3.4, 3.6, 3.3, 2.6, 1.6, 2.2, 3.0, 3.1, 2.6, 1.9, 1.3, 1.0, 0.8, 0.6, 0.5, 0.4]

type Fluxo = { o: string | 'INT'; d: string | 'INT' | 'EXAME'; w: number; prio: [Prioridade, number][]; motivo: string }
const FLUXOS: Fluxo[] = [
  { o: 'INT', d: 'EXAME', w: 30, prio: [['eletivo', 70], ['urgente', 25], ['emergencia', 5]], motivo: 'Exame de imagem' },
  { o: 'EXAME', d: 'INT', w: 24, prio: [['eletivo', 85], ['urgente', 15]], motivo: 'Retorno ao leito' },
  { o: 'INT', d: 'RT', w: 7, prio: [['eletivo', 90], ['urgente', 10]], motivo: 'Procedimento em hemodinâmica' },
  { o: 'RT', d: 'INT', w: 6, prio: [['eletivo', 100]], motivo: 'Retorno ao leito' },
  { o: 'INT', d: 'QT', w: 3, prio: [['eletivo', 100]], motivo: 'Terapia em hospital-dia' },
  { o: 'PA', d: 'INT', w: 9, prio: [['urgente', 60], ['emergencia', 25], ['eletivo', 15]], motivo: 'Admissão em internação' },
  { o: 'PA', d: 'TC', w: 5, prio: [['emergencia', 40], ['urgente', 50], ['eletivo', 10]], motivo: 'Exame de imagem' },
  { o: 'ICI', d: 'CC', w: 6, prio: [['eletivo', 75], ['urgente', 20], ['emergencia', 5]], motivo: 'Procedimento cirúrgico' },
  { o: 'CC', d: 'ICI', w: 5, prio: [['urgente', 60], ['eletivo', 40]], motivo: 'Retorno ao leito' },
  { o: 'CC', d: 'UTI', w: 3, prio: [['urgente', 70], ['emergencia', 30]], motivo: 'Transferência de leito' },
  { o: 'UTI', d: 'INT', w: 3, prio: [['urgente', 40], ['eletivo', 60]], motivo: 'Transferência de leito' },
]
const EXAMES = ['TC', 'RM', 'RX', 'MN', 'END']
const INTERNACOES = ['ICL', 'ICI', 'OHE']

function recursosPara(r: RNG, origem: string, destino: string, isolamento: boolean): Recurso[] {
  const rec = new Set<Recurso>()
  const critico = origem === 'UTI' || destino === 'UTI' || origem === 'CC' || destino === 'CC'
  if (critico) {
    rec.add('maca')
    if (r() < 0.7) rec.add('monitor')
    if (r() < 0.6) rec.add('oxigenio')
  } else {
    rec.add(r() < 0.55 ? 'cadeira' : 'maca')
    if (r() < 0.18) rec.add('oxigenio')
  }
  if (isolamento) rec.add('isolamento')
  return [...rec]
}

export interface SeedData {
  pacientes: Paciente[]
  leitos: Leito[]
  translados: Translado[]
}

export function gerarSeed(agora = Date.now(), dias = 120, seed = 20261202): SeedData {
  const r = mulberry32(seed)
  seqPac = 0
  const leitos = gerarLeitos()
  const pacientes: Paciente[] = []

  // Ocupação (~80%) respeitando sexo por quarto
  const quartos = new Map<string, Leito[]>()
  for (const l of leitos) {
    const k = `${l.setorId}-${l.quarto}`
    quartos.set(k, [...(quartos.get(k) ?? []), l])
  }
  for (const [, ls] of quartos) {
    const sexo: 'F' | 'M' = r() < 0.5 ? 'F' : 'M'
    for (const l of ls) {
      const x = r()
      if (x < 0.78) {
        const p = novoPaciente(r, sexo, l.setorId, { leitoId: l.id, isolamento: l.isolamento })
        pacientes.push(p)
        l.status = 'ocupado'
        l.pacienteId = p.id
      } else if (x < 0.88) l.status = 'higienizacao'
      else if (x < 0.9) l.status = 'bloqueado'
    }
  }
  // garante disponibilidade mínima para a demonstração de recomendação
  const ensureLivre = (id: string) => {
    const l = leitos.find((x) => x.id === id)!
    if (l.pacienteId) {
      const idx = pacientes.findIndex((p) => p.id === l.pacienteId)
      pacientes.splice(idx, 1)
    }
    l.status = 'livre'
    l.pacienteId = undefined
  }
  ;['ICL-205A', 'ICL-205B', 'ICL-209B', 'ICL-213', 'ICI-304B', 'ICI-306A', 'OHE-402B', 'OHE-407', 'UTI-U04'].forEach(ensureLivre)

  // Pacientes no PA aguardando leito
  pacientes.push(novoPaciente(r, 'F', 'PA', { especialidade: 'clinica', aguardandoLeito: true, idade: 64 }))
  pacientes.push(novoPaciente(r, 'M', 'PA', { especialidade: 'cirurgica', aguardandoLeito: true, idade: 52 }))
  pacientes.push(novoPaciente(r, 'M', 'PA', { especialidade: 'clinica-2', aguardandoLeito: true, isolamento: true, idade: 41 }))
  pacientes.push(novoPaciente(r, 'F', 'PA', { especialidade: 'clinica', aguardandoLeito: true, idade: 77 }))

  const internados = pacientes.filter((p) => p.leitoId)
  const pacienteDe = (setor: string, rng: RNG = r) => {
    const cands = internados.filter((p) => p.setorAtual === setor)
    return pick(rng, cands.length ? cands : internados)
  }
  const r2 = mulberry32(seed + 1) // translados ativos independentes da data: mesmas pulseiras em qualquer aparelho

  // Histórico de translados
  const translados: Translado[] = []
  const DIA = 86400000
  const inicioHoje = new Date(agora)
  inicioHoje.setHours(0, 0, 0, 0)
  let seqT = 0
  for (let d = dias; d >= 1; d--) {
    const dia0 = inicioHoje.getTime() - d * DIA
    const dow = new Date(dia0).getDay()
    const n = Math.round((dow === 0 || dow === 6 ? 15 : 34) * (0.85 + r() * 0.3))
    const horarios: number[] = []
    for (let i = 0; i < n; i++) {
      const h = weighted(r, PERFIL_HORA.map((w, i) => [i, w] as [number, number]))
      horarios.push(dia0 + h * 3600000 + Math.floor(r() * 3600000))
    }
    horarios.sort((a, b) => a - b)
    for (let i = 0; i < horarios.length; i++) {
      const criadoEm = horarios[i]
      const hora = new Date(criadoEm).getHours()
      const carga = horarios.filter((t) => t < criadoEm && t > criadoEm - 30 * 60000).length
      const f = weighted(r, FLUXOS.map((x) => [x, x.w] as [Fluxo, number]))
      let origem = f.o === 'INT' ? pick(r, INTERNACOES) : f.o
      let destino = f.d === 'INT' ? pick(r, INTERNACOES) : f.d === 'EXAME' ? pick(r, EXAMES) : f.d
      if (f.o === 'EXAME') origem = pick(r, EXAMES)
      if (origem === destino) destino = 'TC'
      const pac = pacienteDe(INTERNACOES.includes(origem) || origem === 'UTI' ? origem : INTERNACOES.includes(destino) ? destino : 'ICL')
      const prioridade = weighted(r, f.prio)
      const recursos = recursosPara(r, origem, destino, pac.isolamento)
      const espera = tempoEsperaSintetico(r, prioridade, hora, dow, carga)
      const transito = tempoTransitoSintetico(r, origem, destino, recursos, hora, carga)
      const turno = hora >= 7 && hora < 13 ? 'manha' : hora >= 13 && hora < 19 ? 'tarde' : 'noite'
      const maq = pick(r, MAQUEIROS.filter((m) => m.turno === turno))
      const cancel = r() < 0.04
      const viaScan = r() < 0.93 ? 'scan' : 'manual'
      seqT++
      const t: Translado = {
        id: `T${String(seqT).padStart(5, '0')}`,
        pacienteId: pac.id,
        origem,
        destino,
        prioridade,
        recursos,
        motivo: f.motivo,
        solicitante: `Enf. ${setorById[origem].sigla}`,
        maqueiroId: maq.id,
        status: cancel ? 'cancelado' : 'concluido',
        criadoEm,
        cargaNaSolicitacao: carga,
        eventos: [{ ts: criadoEm, tipo: 'SOLICITADO', ator: `Enf. ${setorById[origem].sigla}`, via: 'manual' }],
      }
      if (cancel) {
        t.canceladoEm = criadoEm + espera * 0.6 * 60000
        t.motivoCancelamento = pick(r, ['Exame reagendado', 'Paciente instável', 'Solicitação duplicada'])
        t.eventos.push({ ts: t.canceladoEm, tipo: 'CANCELADO', ator: t.solicitante, via: 'manual', detalhe: t.motivoCancelamento })
      } else {
        t.aceitoEm = criadoEm + espera * 0.35 * 60000
        t.iniciadoEm = criadoEm + espera * 60000
        t.concluidoEm = t.iniciadoEm + transito * 60000
        t.eventos.push(
          { ts: t.aceitoEm, tipo: 'ACEITO', ator: maq.nome, via: 'manual' },
          { ts: t.iniciadoEm, tipo: 'INICIADO', ator: maq.nome, via: viaScan },
          { ts: t.concluidoEm, tipo: 'CHEGADA', ator: maq.nome, via: viaScan },
        )
      }
      translados.push(t)
    }
  }

  // Translados ativos "agora" (para o painel em tempo real)
  const usados = new Set<string>()
  const ativo = (minAtras: number, origem: string, destino: string, prioridade: Prioridade, status: Translado['status'], maqId?: string, iniciadoMinAtras?: number) => {
    let pac = origem === 'PA' ? pacientes.find((p) => p.setorAtual === 'PA' && !p.isolamento)! : pacienteDe(origem, r2)
    for (let k = 0; usados.has(pac.id) && k < 50; k++) pac = pacienteDe(origem, r2)
    usados.add(pac.id)
    const criadoEm = agora - minAtras * 60000
    seqT++
    const t: Translado = {
      id: `T${String(seqT).padStart(5, '0')}`,
      pacienteId: pac.id,
      origem,
      destino,
      prioridade,
      recursos: recursosPara(r2, origem, destino, pac.isolamento),
      motivo: pick(r2, MOTIVOS),
      solicitante: `Enf. ${setorById[origem].sigla}`,
      maqueiroId: maqId,
      status,
      criadoEm,
      cargaNaSolicitacao: 3,
      eventos: [{ ts: criadoEm, tipo: 'SOLICITADO', ator: `Enf. ${setorById[origem].sigla}`, via: 'manual' }],
    }
    if (maqId) {
      t.aceitoEm = criadoEm + 60000
      t.eventos.push({ ts: t.aceitoEm, tipo: 'ACEITO', ator: maqId, via: 'manual' })
    }
    if (iniciadoMinAtras !== undefined) {
      t.iniciadoEm = agora - iniciadoMinAtras * 60000
      t.eventos.push({ ts: t.iniciadoEm, tipo: 'INICIADO', ator: maqId ?? '', via: 'scan' })
    }
    translados.push(t)
  }
  ativo(4, 'ICL', 'TC', 'urgente', 'solicitado')
  ativo(12, 'OHE', 'RM', 'eletivo', 'solicitado')
  ativo(2, 'PA', 'TC', 'emergencia', 'solicitado')
  ativo(9, 'ICI', 'CC', 'eletivo', 'aceito', 'M01')
  ativo(15, 'ICL', 'RX', 'eletivo', 'em_transito', 'M02', 6)
  ativo(58, 'OHE', 'MN', 'eletivo', 'em_transito', 'M06', 47) // sem confirmação de chegada → alerta

  return { pacientes, leitos, translados }
}
