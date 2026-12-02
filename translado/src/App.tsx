import { useEffect, useState, type ComponentType } from 'react'
import { Activity, BarChart3, ClipboardList, Info, LogOut, MapPinned, QrCode, ScanLine, Stethoscope, Truck, X, type LucideProps } from 'lucide-react'
import type { Perfil } from './domain/types'
import { usuarioPorLogin, type Aba } from './auth'
import { Login } from './views/Login'
import { Scanner } from './components/Scanner'
import { PacienteNome, StatusBadge, PrioBadge } from './components/ui'
import { nomeSetor } from './domain/hospital'
import { ehAtivo } from './store'
import { preditorDe, useStore } from './store'
import logo from './logo.svg'
import { Solicitante } from './views/Solicitante'
import { Maqueiro } from './views/Maqueiro'
import { Destino } from './views/Destino'
import { NIR } from './views/NIR'
import { Gestao } from './views/Gestao'
import { Pulseiras, SUS, Sobre } from './views/Extras'

const ABAS: { id: Aba; label: string; desc: string; icon: ComponentType<LucideProps>; grupo: 'perfil' | 'apoio' }[] = [
  { id: 'solicitante', label: 'Solicitante', desc: 'Médico / enfermagem', icon: Stethoscope, grupo: 'perfil' },
  { id: 'maqueiro', label: 'Transportador', desc: 'Maqueiro (uso no celular)', icon: Truck, grupo: 'perfil' },
  { id: 'destino', label: 'Setor de destino', desc: 'Recebimento do paciente', icon: MapPinned, grupo: 'perfil' },
  { id: 'nir', label: 'NIR', desc: 'Regulação em tempo real', icon: Activity, grupo: 'perfil' },
  { id: 'gestao', label: 'Gestão', desc: 'Dashboard e indicadores', icon: BarChart3, grupo: 'perfil' },
  { id: 'pulseiras', label: 'Pulseiras de teste', desc: 'Códigos para demonstração', icon: QrCode, grupo: 'apoio' },
  { id: 'sus', label: 'Avaliação SUS', desc: 'Questionário de usabilidade', icon: ClipboardList, grupo: 'apoio' },
  { id: 'sobre', label: 'Sobre a pesquisa', desc: 'Objetivos × artefato', icon: Info, grupo: 'apoio' },
]

export default function App() {
  const usuario = usuarioPorLogin(useStore((s) => s.usuario))
  if (!usuario) return <Login />
  return <Shell key={usuario.login} />
}

function Shell() {
  const { perfil, setPerfil, seedAgora, sair, setMaqueiro, setSetorSolicitante, setSetorDestino, pacientes, live } = useStore()
  const usuario = usuarioPorLogin(useStore((s) => s.usuario))!
  const permitidas = ABAS.filter((a) => usuario.abas.includes(a.id))
  const [aba, setAba] = useState<Aba>(usuario.abas.includes(perfil) ? perfil : usuario.abas[0])
  const [pronto, setPronto] = useState(false)
  const [scan, setScan] = useState(false)
  const [achado, setAchado] = useState<{ codigo: string; pacId?: string }>()
  useEffect(() => {
    if (usuario.maqueiroId) setMaqueiro(usuario.maqueiroId)
    if (usuario.setor) {
      setSetorSolicitante(usuario.setor)
      setSetorDestino(usuario.setor)
    }
  }, [usuario.login])
  useEffect(() => {
    // treina os modelos sobre o histórico sintético (≈1 s) sem travar a primeira pintura
    const id = setTimeout(() => {
      preditorDe(seedAgora)
      setPronto(true)
    }, 30)
    return () => clearTimeout(id)
  }, [seedAgora])
  const ir = (a: Aba) => {
    setAba(a)
    if (['solicitante', 'maqueiro', 'destino', 'nir', 'gestao'].includes(a)) setPerfil(a as Perfil)
    window.scrollTo({ top: 0 })
  }
  const atual = ABAS.find((a) => a.id === aba)!
  const pacAchado = pacientes.find((p) => p.id === achado?.pacId)

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-black/10 bg-white lg:flex print:hidden">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src={logo} alt="" className="h-9 w-9" />
          <div>
            <div className="text-[15px] font-semibold leading-tight">TransLado</div>
            <div className="text-[11px] text-ink-2">Translado interno de pacientes</div>
          </div>
        </div>
        <div className="mx-5 mb-4 flex items-center gap-2 rounded-lg bg-plane px-3 py-2">
          <img src="/logo-hospital.png" alt="" className="h-8 w-auto" onError={(e) => (e.currentTarget.style.display = 'none')} />
          <span className="text-[11px] leading-tight text-ink-2">Estudo de caso: Hospital de Câncer Alfredo Abrão — Campo Grande/MS</span>
        </div>
        {(['perfil', 'apoio'] as const).filter((g) => permitidas.some((a) => a.grupo === g)).map((g) => (
          <nav key={g} className="px-3 pb-3">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-2">{g === 'perfil' ? 'Perfis de usuário' : 'Apoio à pesquisa'}</div>
            {permitidas.filter((a) => a.grupo === g).map((a) => (
              <button key={a.id} onClick={() => ir(a.id)} className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm ${aba === a.id ? 'bg-brand-50 font-semibold text-brand-900' : 'text-ink hover:bg-black/[0.03]'}`}>
                <a.icon size={17} className={aba === a.id ? 'text-brand-700' : 'text-ink-2'} />
                <span>
                  {a.label}
                  <span className="block text-[11px] font-normal text-ink-2">{a.desc}</span>
                </span>
              </button>
            ))}
          </nav>
        ))}
        <div className="mt-auto border-t border-black/10 p-4 text-[11px] leading-snug text-ink-2">
          Protótipo de pesquisa · MPCA/FACOM/UFMS
          <br />
          Dados <b>sintéticos</b> — sem dados reais de pacientes
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-black/10 bg-white/90 backdrop-blur print:hidden">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <img src={logo} alt="" className="h-8 w-8 lg:hidden" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold leading-tight">{atual.label}</h1>
              <p className="truncate text-xs text-ink-2">{atual.desc}</p>
            </div>
            <span className="ml-auto hidden rounded-full bg-warn/20 px-2.5 py-1 text-[11px] font-semibold text-[#6b4a00] xl:inline">Ambiente de demonstração · dados sintéticos</span>
            <button onClick={() => setScan(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-900 xl:ml-2">
              <ScanLine size={16} /> <span className="hidden sm:inline">Escanear pulseira</span>
            </button>
            <div className="hidden text-right text-xs leading-tight md:block">
              <div className="font-semibold">{usuario.nome}</div>
              <div className="text-ink-2">{usuario.funcao}</div>
            </div>
            <button onClick={sair} title="Sair" className="rounded-lg border border-black/10 p-2 text-ink-2 hover:bg-black/[0.04]">
              <LogOut size={16} />
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {permitidas.map((a) => (
              <button key={a.id} onClick={() => ir(a.id)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${aba === a.id ? 'bg-brand-700 font-semibold text-white' : 'bg-black/[0.05] text-ink'}`}>
                <a.icon size={14} />
                {a.label}
              </button>
            ))}
          </nav>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          {!pronto ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 text-sm text-ink-2">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" />
              Treinando modelos preditivos sobre o histórico…
            </div>
          ) : (
            <>
              {aba === 'solicitante' && <Solicitante />}
              {aba === 'maqueiro' && <Maqueiro />}
              {aba === 'destino' && <Destino />}
              {aba === 'nir' && <NIR />}
              {aba === 'gestao' && <Gestao />}
              {aba === 'pulseiras' && <Pulseiras />}
              {aba === 'sus' && <SUS />}
              {aba === 'sobre' && <Sobre />}
            </>
          )}
        </main>
      </div>
      {scan && (
        <Scanner
          titulo="Escanear pulseira do paciente"
          onFechar={() => setScan(false)}
          onLeitura={(c) => {
            setScan(false)
            setAchado({ codigo: c, pacId: pacientes.find((p) => p.pulseira === c.trim())?.id })
          }}
        />
      )}
      {achado && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={() => setAchado(undefined)}>
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">{pacAchado ? 'Paciente identificado' : 'Pulseira não encontrada'}</h3>
              <button onClick={() => setAchado(undefined)} className="rounded-md p-1 hover:bg-black/5" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <p className="tabular mb-3 rounded bg-black/[0.04] px-2 py-1 font-mono text-xs">{achado.codigo}</p>
            {pacAchado ? (
              <>
                <div className="text-sm">
                  <PacienteNome p={pacAchado} />
                </div>
                <p className="mt-1 text-sm text-ink-2">
                  Local atual: <b className="text-ink">{nomeSetor(pacAchado.setorAtual)}</b>
                  {pacAchado.leitoId ? ` · leito ${pacAchado.leitoId.split('-')[1]}` : ''}
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {live.filter((t) => t.pacienteId === pacAchado.id && ehAtivo(t)).map((t) => (
                    <div key={t.id} className="rounded-lg border border-black/10 p-2.5 text-sm">
                      <div className="flex items-center gap-2">
                        <PrioBadge p={t.prioridade} />
                        <StatusBadge s={t.status} />
                      </div>
                      <div className="mt-1">
                        {nomeSetor(t.origem)} → <b>{nomeSetor(t.destino)}</b>
                      </div>
                    </div>
                  ))}
                  {!live.some((t) => t.pacienteId === pacAchado.id && ehAtivo(t)) && <p className="text-sm text-ink-2">Nenhum translado em andamento para este paciente.</p>}
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-2">O código lido não corresponde a nenhum paciente cadastrado.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
