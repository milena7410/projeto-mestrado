// Modelo de domínio do translado interno de pacientes.
// Espelha o modelo relacional descrito em backend/schema.sql.

export type Prioridade = 'emergencia' | 'urgente' | 'eletivo'
export type StatusTranslado = 'solicitado' | 'aceito' | 'em_transito' | 'concluido' | 'cancelado'
export type TipoSetor = 'emergencia' | 'internacao' | 'uti' | 'cirurgia' | 'exame' | 'ambulatorio'
export type Recurso = 'maca' | 'cadeira' | 'oxigenio' | 'isolamento' | 'monitor'
export type Perfil = 'solicitante' | 'maqueiro' | 'destino' | 'nir' | 'gestao'

export interface Setor {
  id: string
  nome: string
  sigla: string
  andar: number // -1 = subsolo, 0 = térreo
  bloco: 'A' | 'B'
  tipo: TipoSetor
}

export interface Paciente {
  id: string
  prontuario: string
  pulseira: string // conteúdo do código de barras (Code 128)
  nome: string
  sexo: 'F' | 'M'
  idade: number
  setorAtual: string
  leitoId?: string
  isolamento: boolean
  especialidade: 'clinica' | 'cirurgica' | 'clinica-2' | 'intensiva'
  aguardandoLeito?: boolean
}

export interface Maqueiro {
  id: string
  nome: string
  turno: 'manha' | 'tarde' | 'noite'
}

export type TipoEvento = 'SOLICITADO' | 'ACEITO' | 'INICIADO' | 'CHEGADA' | 'CANCELADO' | 'LEITURA_INVALIDA'

export interface Evento {
  ts: number
  tipo: TipoEvento
  ator: string
  via: 'scan' | 'manual' | 'sistema'
  detalhe?: string
}

export interface Translado {
  id: string
  pacienteId: string
  origem: string
  destino: string
  prioridade: Prioridade
  recursos: Recurso[]
  motivo: string
  solicitante: string
  maqueiroId?: string
  status: StatusTranslado
  criadoEm: number
  aceitoEm?: number
  iniciadoEm?: number
  concluidoEm?: number
  canceladoEm?: number
  motivoCancelamento?: string
  cargaNaSolicitacao: number // nº de translados ativos no momento da solicitação
  previsaoEsperaMin?: number
  previsaoTransitoMin?: number
  eventos: Evento[]
}

export interface Leito {
  id: string
  setorId: string
  quarto: string
  numero: string
  capacidadeQuarto: number
  isolamento: boolean
  status: 'livre' | 'higienizacao' | 'ocupado' | 'bloqueado'
  pacienteId?: string
}

export interface RespostaSUS {
  id: string
  ts: number
  perfil: Perfil
  respostas: number[] // 10 itens, escala 1..5
  score: number
}
