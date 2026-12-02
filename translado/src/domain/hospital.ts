import type { Maqueiro, Prioridade, Recurso, Setor, StatusTranslado } from './types'

// ATENÇÃO: setores, andares e blocos abaixo são EXEMPLIFICATIVOS.
// Devem ser substituídos pelo resultado do mapeamento da infraestrutura do HCAA (Etapa 1 da DSR).
export const SETORES: Setor[] = [
  { id: 'PA', sigla: 'PA', nome: 'Pronto Atendimento', andar: 0, bloco: 'A', tipo: 'emergencia' },
  { id: 'CC', sigla: 'CC', nome: 'Centro Cirúrgico', andar: 1, bloco: 'A', tipo: 'cirurgia' },
  { id: 'UTI', sigla: 'UTI', nome: 'UTI Adulto', andar: 1, bloco: 'B', tipo: 'uti' },
  { id: 'ICL', sigla: 'INT-CL', nome: 'Internação Clínica', andar: 2, bloco: 'A', tipo: 'internacao' },
  { id: 'ICI', sigla: 'INT-CI', nome: 'Internação Cirúrgica', andar: 3, bloco: 'A', tipo: 'internacao' },
  { id: 'OHE', sigla: 'INT-CL2', nome: 'Internação Clínica II', andar: 4, bloco: 'B', tipo: 'internacao' },
  { id: 'QT', sigla: 'HD', nome: 'Hospital-dia', andar: 0, bloco: 'B', tipo: 'ambulatorio' },
  { id: 'RT', sigla: 'HEMO', nome: 'Hemodinâmica', andar: -1, bloco: 'B', tipo: 'exame' },
  { id: 'TC', sigla: 'TC', nome: 'Tomografia', andar: 0, bloco: 'A', tipo: 'exame' },
  { id: 'RM', sigla: 'RM', nome: 'Ressonância Magnética', andar: 0, bloco: 'A', tipo: 'exame' },
  { id: 'RX', sigla: 'RX', nome: 'Raio-X', andar: 0, bloco: 'A', tipo: 'exame' },
  { id: 'MN', sigla: 'MN', nome: 'Medicina Nuclear', andar: -1, bloco: 'B', tipo: 'exame' },
  { id: 'END', sigla: 'END', nome: 'Endoscopia', andar: 1, bloco: 'A', tipo: 'exame' },
]

export const setorById = Object.fromEntries(SETORES.map((s) => [s.id, s])) as Record<string, Setor>
export const nomeSetor = (id: string) => setorById[id]?.nome ?? id
export const andarLabel = (a: number) => (a < 0 ? 'Subsolo' : a === 0 ? 'Térreo' : `${a}º andar`)

export const MAQUEIROS: Maqueiro[] = [
  { id: 'M01', nome: 'Transportador 01', turno: 'manha' },
  { id: 'M02', nome: 'Transportador 02', turno: 'manha' },
  { id: 'M03', nome: 'Transportador 03', turno: 'tarde' },
  { id: 'M04', nome: 'Transportador 04', turno: 'tarde' },
  { id: 'M05', nome: 'Transportador 05', turno: 'noite' },
  { id: 'M06', nome: 'Transportador 06', turno: 'manha' },
]

export const PRIORIDADES: { id: Prioridade; label: string; ordem: number; metaEsperaMin: number }[] = [
  { id: 'emergencia', label: 'Emergência', ordem: 0, metaEsperaMin: 8 },
  { id: 'urgente', label: 'Urgente', ordem: 1, metaEsperaMin: 15 },
  { id: 'eletivo', label: 'Eletivo', ordem: 2, metaEsperaMin: 30 },
]
export const prioridadeInfo = Object.fromEntries(PRIORIDADES.map((p) => [p.id, p])) as Record<Prioridade, (typeof PRIORIDADES)[number]>

export const RECURSOS: { id: Recurso; label: string }[] = [
  { id: 'maca', label: 'Maca' },
  { id: 'cadeira', label: 'Cadeira de rodas' },
  { id: 'oxigenio', label: 'Oxigênio' },
  { id: 'monitor', label: 'Monitor multiparamétrico' },
  { id: 'isolamento', label: 'Precaução / isolamento' },
]

export const STATUS_LABEL: Record<StatusTranslado, string> = {
  solicitado: 'Aguardando transportador',
  aceito: 'Transportador a caminho',
  em_transito: 'Em trânsito',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

export const MOTIVOS = ['Exame de imagem', 'Procedimento cirúrgico', 'Procedimento em hemodinâmica', 'Terapia em hospital-dia', 'Transferência de leito', 'Retorno ao leito', 'Admissão em internação', 'Endoscopia']

export const ESPECIALIDADE_LABEL: Record<string, string> = { clinica: 'Clínica médica', cirurgica: 'Cirúrgica', 'clinica-2': 'Clínica II', intensiva: 'Terapia intensiva' }
