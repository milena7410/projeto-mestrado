import logoHcaa from './assets/logo-hospital.png'
import logoGenerico from './logo.svg'

// Build "sem marca" (VITE_SEM_MARCA=1): versão de demonstração sem a identidade visual do hospital.
export const SEM_MARCA = import.meta.env.VITE_SEM_MARCA === '1'
export const LOGO = SEM_MARCA ? logoGenerico : logoHcaa
export const NOME_HOSPITAL = SEM_MARCA ? 'Protótipo acadêmico' : 'Hospital de Câncer Alfredo Abrão'
export const SIGLA_HOSPITAL = SEM_MARCA ? 'Protótipo' : 'HCAA · Campo Grande/MS'
