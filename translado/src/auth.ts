import type { Perfil } from './domain/types'

// Usuários de DEMONSTRAÇÃO. Em produção a autenticação será feita pela API (FastAPI)
// integrada ao cadastro de profissionais do hospital, com senha forte e perfis por função.
export type Aba = Perfil | 'pulseiras' | 'sus' | 'sobre'

export interface Usuario {
  login: string
  senha: string
  nome: string
  funcao: string
  abas: Aba[]
  setor?: string
  maqueiroId?: string
}

export const USUARIOS: Usuario[] = [
  { login: 'admin', senha: 'admin', nome: 'Administrador', funcao: 'Administrador do sistema', abas: ['nir', 'gestao', 'solicitante', 'maqueiro', 'destino', 'pulseiras', 'sus', 'sobre'] },
  { login: 'enfermeiro', senha: 'enfermeiro', nome: 'Enfermeiro(a) — Internação Clínica', funcao: 'Enfermagem', abas: ['solicitante', 'destino', 'sus'], setor: 'ICL' },
  { login: 'maqueiro', senha: 'maqueiro', nome: 'Transportador 01', funcao: 'Transportador (maqueiro)', abas: ['maqueiro', 'sus'], maqueiroId: 'M01' },
  { login: 'nir', senha: 'nir', nome: 'Regulação (NIR)', funcao: 'Núcleo Interno de Regulação', abas: ['nir', 'gestao', 'pulseiras', 'sus'] },
]

export const autenticar = (login: string, senha: string) => USUARIOS.find((u) => u.login === login.trim().toLowerCase() && u.senha === senha) ?? null
export const usuarioPorLogin = (login?: string) => USUARIOS.find((u) => u.login === login) ?? null
