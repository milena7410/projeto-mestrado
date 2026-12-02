import type { ReactNode } from 'react'
import { AlertTriangle, CircleAlert, Clock3, CheckCircle2 } from 'lucide-react'
import { prioridadeInfo } from '../domain/hospital'
import type { Paciente, Prioridade, StatusTranslado } from '../domain/types'
import { useStore } from '../store'

export function Card({ title, subtitle, children, right, className = '' }: { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      {(title || right) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-[15px] font-semibold text-ink">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  )
}

export function Btn({ children, onClick, variant = 'primary', disabled, className = '', type = 'button' }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'ok'; disabled?: boolean; className?: string; type?: 'button' | 'submit' }) {
  const v = {
    primary: 'bg-brand-700 text-white hover:bg-brand-900',
    ghost: 'bg-white text-ink border border-black/10 hover:bg-black/[0.03]',
    danger: 'bg-white text-crit border border-crit/40 hover:bg-crit/5',
    ok: 'bg-ok-text text-white hover:brightness-110',
  }[variant]
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}>
      {children}
    </button>
  )
}

const PRIO_STYLE: Record<Prioridade, string> = {
  emergencia: 'bg-crit text-white',
  urgente: 'bg-serious text-white',
  eletivo: 'bg-black/[0.06] text-ink',
}
export function PrioBadge({ p }: { p: Prioridade }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${PRIO_STYLE[p]}`}>
      {p === 'emergencia' && <AlertTriangle size={11} />}
      {prioridadeInfo[p].label}
    </span>
  )
}

const STATUS_STYLE: Record<StatusTranslado, [string, string]> = {
  solicitado: ['bg-warn/20 text-[#7a5300]', 'Aguardando'],
  aceito: ['bg-brand-100 text-brand-900', 'Transp. a caminho'],
  em_transito: ['bg-brand-700 text-white', 'Em trânsito'],
  concluido: ['bg-ok/15 text-ok-text', 'Concluído'],
  cancelado: ['bg-black/[0.06] text-ink-2', 'Cancelado'],
}
export function StatusBadge({ s }: { s: StatusTranslado }) {
  const [c, l] = STATUS_STYLE[s]
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${c}`}>{l}</span>
}

export function Kpi({ label, value, unit, hint, tone }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; tone?: 'ok' | 'warn' | 'crit' }) {
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'warn' ? Clock3 : tone === 'crit' ? CircleAlert : null
  const c = tone === 'ok' ? 'text-ok-text' : tone === 'warn' ? 'text-[#9a6a00]' : tone === 'crit' ? 'text-crit' : 'text-ink-2'
  return (
    <div className="card px-4 py-3.5">
      <div className="text-xs font-medium text-ink-2">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="tabular text-[28px] font-semibold leading-none tracking-tight text-ink">{value}</span>
        {unit && <span className="text-sm text-ink-2">{unit}</span>}
      </div>
      {hint && (
        <div className={`mt-1.5 flex items-center gap-1 text-xs ${c}`}>
          {Icon && <Icon size={13} />}
          {hint}
        </div>
      )}
    </div>
  )
}

export function iniciais(nome: string) {
  return nome
    .split(' ')
    .map((x) => x[0])
    .join('.') + '.'
}

export function PacienteNome({ p, mostrarPront = true }: { p?: Paciente; mostrarPront?: boolean }) {
  const pseudo = useStore((s) => s.pseudonimizar)
  if (!p) return <span className="text-ink-2">—</span>
  return (
    <span>
      <span className="font-medium">{pseudo ? iniciais(p.nome) : p.nome}</span>
      {mostrarPront && <span className="ml-1.5 text-xs text-ink-2 tabular">pront. {pseudo ? `•••${p.prontuario.slice(-3)}` : p.prontuario}</span>}
      <span className="ml-1.5 text-xs text-ink-2">
        {p.sexo} · {p.idade}a
      </span>
    </span>
  )
}

export const fmtMin = (m?: number) => (m === undefined || !isFinite(m) ? '—' : m < 1 ? '<1' : m < 100 ? m.toFixed(1).replace('.', ',') : Math.round(m).toString())
export const fmtHora = (ts?: number) => (ts ? new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—')
export const fmtNum = (n: number, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-black/15 px-4 py-8 text-center text-sm text-ink-2">{children}</div>
}

export function Select<T extends string>({ value, onChange, options, label, className = '' }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 text-xs font-medium text-ink-2 ${className}`}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm font-normal text-ink outline-none focus:border-brand-500">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
