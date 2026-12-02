import { useMemo, useState } from 'react'
import { ScanLine, Send, Sparkles } from 'lucide-react'
import { MOTIVOS, PRIORIDADES, RECURSOS, SETORES, nomeSetor } from '../domain/hospital'
import type { Prioridade, Recurso } from '../domain/types'
import { ehAtivo, preditorDe, useStore } from '../store'
import { Btn, Card, Empty, PacienteNome, PrioBadge, Select, StatusBadge, fmtHora, fmtMin, numPedido } from '../components/ui'
import { Scanner } from '../components/Scanner'

export function Solicitante() {
  const { pacientes, live, setorSolicitante, setSetorSolicitante, solicitar, cancelar, seedAgora } = useStore()
  const [pacId, setPacId] = useState('')
  const [destino, setDestino] = useState('TC')
  const [prio, setPrio] = useState<Prioridade>('eletivo')
  const [recursos, setRecursos] = useState<Recurso[]>(['cadeira'])
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [scan, setScan] = useState(false)
  const [msg, setMsg] = useState<string>()

  const doSetor = pacientes.filter((p) => p.setorAtual === setorSolicitante)
  const pac = pacientes.find((p) => p.id === pacId)
  const carga = live.filter(ehAtivo).length
  const previsao = useMemo(() => (pac ? preditorDe(seedAgora).prever({ origem: pac.setorAtual, destino, prioridade: prio, recursos: pac.isolamento ? [...new Set([...recursos, 'isolamento' as Recurso])] : recursos, ts: Date.now(), carga }) : null), [pac, destino, prio, recursos, carga, seedAgora])
  const meus = live.filter((t) => t.origem === setorSolicitante).sort((a, b) => b.criadoEm - a.criadoEm)

  const toggle = (r: Recurso) => setRecursos((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]))

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <Card title="Nova solicitação de translado" subtitle="Profissional solicitante (médico/enfermeiro) — a identificação do paciente é feita pela pulseira">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Meu setor" value={setorSolicitante} onChange={(v) => { setSetorSolicitante(v); setPacId('') }} options={SETORES.filter((s) => ['internacao', 'uti', 'emergencia', 'cirurgia'].includes(s.tipo)).map((s) => ({ value: s.id, label: s.nome }))} />
          <div className="flex flex-col gap-1 text-xs font-medium text-ink-2">
            Paciente
            <div className="flex gap-2">
              <select value={pacId} onChange={(e) => setPacId(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm font-normal text-ink">
                <option value="">Selecione…</option>
                {doSetor.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.leitoId ? `Leito ${p.leitoId.split('-')[1]} — ` : ''}{p.nome}
                  </option>
                ))}
              </select>
              <Btn variant="ghost" onClick={() => setScan(true)} className="px-2.5" >
                <ScanLine size={16} />
              </Btn>
            </div>
          </div>
        </div>
        {pac && (
          <div className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm">
            <PacienteNome p={pac} /> {pac.isolamento && <span className="ml-2 rounded bg-serious/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#8a3a12]">Precaução/isolamento</span>}
          </div>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Select label="Destino" value={destino} onChange={setDestino} options={SETORES.filter((s) => s.id !== pac?.setorAtual).map((s) => ({ value: s.id, label: s.nome }))} />
          <Select label="Motivo" value={motivo} onChange={setMotivo} options={MOTIVOS.map((m) => ({ value: m, label: m }))} />
        </div>
        <div className="mt-3">
          <div className="mb-1 text-xs font-medium text-ink-2">Prioridade clínica</div>
          <div className="grid grid-cols-3 gap-2">
            {PRIORIDADES.map((p) => (
              <button key={p.id} onClick={() => setPrio(p.id)} className={`rounded-lg border px-2 py-2 text-sm ${prio === p.id ? 'border-brand-700 bg-brand-50 font-semibold text-brand-900' : 'border-black/15'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <div className="mb-1 text-xs font-medium text-ink-2">Recursos necessários</div>
          <div className="flex flex-wrap gap-2">
            {RECURSOS.map((r) => (
              <label key={r.id} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${recursos.includes(r.id) ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-black/15'}`}>
                <input type="checkbox" className="hidden" checked={recursos.includes(r.id)} onChange={() => toggle(r.id)} />
                {r.label}
              </label>
            ))}
          </div>
        </div>

        {previsao && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-brand-200 bg-white p-3">
            <Sparkles className="mt-0.5 shrink-0 text-brand-700" size={18} />
            <div className="text-sm">
              <div className="font-medium">Estimativa do modelo preditivo</div>
              <div className="text-ink-2">
                Espera até o início: <b className="tabular text-ink">~{fmtMin(previsao.espera)} min</b> · Trânsito: <b className="tabular text-ink">~{fmtMin(previsao.transito)} min</b> · {carga} translados ativos agora
              </div>
            </div>
          </div>
        )}
        {msg && <div className="mt-3 rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok-text">{msg}</div>}
        <Btn
          className="mt-4 w-full"
          disabled={!pac}
          onClick={() => {
            const t = solicitar({ pacienteId: pacId, destino, prioridade: prio, recursos: pac!.isolamento ? [...new Set([...recursos, 'isolamento' as Recurso])] : recursos, motivo, solicitante: `Enf. ${setorSolicitante}` })
            setMsg(`${numPedido(t.id)} registrado às ${fmtHora(t.criadoEm)}. Os transportadores foram notificados.`)
            setPacId('')
          }}
        >
          <Send size={16} /> Solicitar translado
        </Btn>
      </Card>

      <Card title="Solicitações do meu setor" subtitle={nomeSetor(setorSolicitante)}>
        {meus.length === 0 ? (
          <Empty>Nenhuma solicitação ativa ou recente deste setor.</Empty>
        ) : (
          <ul className="divide-y divide-black/5">
            {meus.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="tabular text-xs text-ink-2">{numPedido(t.id)}</span>
                    <PrioBadge p={t.prioridade} />
                    <StatusBadge s={t.status} />
                  </div>
                  <div className="mt-0.5 truncate">
                    <PacienteNome p={pacientes.find((p) => p.id === t.pacienteId)} mostrarPront={false} /> → {nomeSetor(t.destino)}
                  </div>
                  <div className="text-xs text-ink-2">Solicitado {fmtHora(t.criadoEm)}</div>
                </div>
                {ehAtivo(t) && t.status !== 'em_transito' && (
                  <Btn variant="danger" className="text-xs" onClick={() => cancelar(t.id, 'Cancelado pelo solicitante', t.solicitante)}>
                    Cancelar
                  </Btn>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {scan && (
        <Scanner
          titulo="Identificar paciente pela pulseira"
          sugestoes={doSetor.slice(0, 3).map((p) => ({ label: `Leito ${p.leitoId?.split('-')[1] ?? 'PA'}`, codigo: p.pulseira }))}
          onFechar={() => setScan(false)}
          onLeitura={(c) => {
            const p = pacientes.find((x) => x.pulseira === c)
            setScan(false)
            if (!p) { setMsg('⚠ Pulseira não encontrada no cadastro.'); return }
            setSetorSolicitante(p.setorAtual)
            setPacId(p.id)
          }}
        />
      )}
    </div>
  )
}
