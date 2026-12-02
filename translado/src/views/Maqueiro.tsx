import { useEffect, useState } from 'react'
import { ArrowRight, BedDouble, Check, MapPin, ScanLine } from 'lucide-react'
import { MAQUEIROS, RECURSOS, andarLabel, prioridadeInfo, setorById } from '../domain/hospital'
import type { Translado } from '../domain/types'
import { ehAtivo, useStore } from '../store'
import { usuarioPorLogin } from '../auth'
import { Btn, Card, Empty, PacienteNome, PrioBadge, Select, StatusBadge, fmtMin, numPedido } from '../components/ui'
import { Scanner } from '../components/Scanner'

export function useAgora(ms = 15000) {
  const [t, setT] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), ms)
    return () => clearInterval(i)
  }, [ms])
  return t
}

export function Maqueiro() {
  const { live, pacientes, maqueiroId, setMaqueiro, aceitar, iniciar, concluir } = useStore()
  const agora = useAgora()
  const [scan, setScan] = useState<{ t: Translado; etapa: 'inicio' | 'chegada' }>()
  const [feedback, setFeedback] = useState<{ ok: boolean; txt: string }>()
  const maq = MAQUEIROS.find((m) => m.id === maqueiroId)!
  const travado = !!usuarioPorLogin(useStore((s) => s.usuario))?.maqueiroId

  const fila = live.filter((t) => t.status === 'solicitado').sort((a, b) => prioridadeInfo[a.prioridade].ordem - prioridadeInfo[b.prioridade].ordem || a.criadoEm - b.criadoEm)
  const meus = live.filter((t) => ehAtivo(t) && t.maqueiroId === maqueiroId && t.status !== 'solicitado')
  const pac = (t: Translado) => pacientes.find((p) => p.id === t.pacienteId)
  const outro = pacientes.find((p) => p.leitoId && p.id !== (scan ? scan.t.pacienteId : ''))

  const Linha = ({ t }: { t: Translado }) => {
    const o = setorById[t.origem]
    const d = setorById[t.destino]
    const p = pac(t)
    return (
      <div className="rounded-xl border border-black/10 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <PrioBadge p={t.prioridade} />
          <StatusBadge s={t.status} />
          <span className="ml-auto tabular text-xs text-ink-2">há {fmtMin((agora - t.criadoEm) / 60000)} min</span>
        </div>
        <div className="mt-2 text-sm">
          <PacienteNome p={p} />
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className="flex flex-wrap items-center gap-x-1">
            <MapPin size={14} className="text-ink-2" />
            <b>{o.nome}</b>
            <span className="text-xs text-ink-2">{p?.leitoId && p.setorAtual === t.origem ? `leito ${p.leitoId.split('-')[1]} · ` : ''}{andarLabel(o.andar)} · Bloco {o.bloco}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <ArrowRight size={14} className="text-ink-2" />
          <b>{d.nome}</b>
          <span className="text-xs text-ink-2">
            {andarLabel(d.andar)} · Bloco {d.bloco}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {t.recursos.map((r) => (
            <span key={r} className={`rounded px-1.5 py-0.5 text-[11px] ${r === 'isolamento' ? 'bg-serious/20 font-semibold text-[#8a3a12]' : 'bg-black/[0.05]'}`}>
              {RECURSOS.find((x) => x.id === r)?.label}
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          {t.status === 'solicitado' && (
            <Btn className="flex-1" onClick={() => aceitar(t.id, maqueiroId)}>
              <Check size={16} /> Aceitar
            </Btn>
          )}
          {t.status === 'aceito' && (
            <Btn className="flex-1" onClick={() => setScan({ t, etapa: 'inicio' })}>
              <ScanLine size={16} /> Ler pulseira e iniciar
            </Btn>
          )}
          {t.status === 'em_transito' && (
            <Btn variant="ok" className="flex-1" onClick={() => setScan({ t, etapa: 'chegada' })}>
              <BedDouble size={16} /> Ler pulseira na chegada
            </Btn>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-2">
      <div className={`lg:col-span-2 ${travado ? 'hidden' : ''}`}>
        <Select label="Transportador (sessão)" value={maqueiroId} onChange={setMaqueiro} options={MAQUEIROS.map((m) => ({ value: m.id, label: `${m.nome} — turno ${m.turno}` }))} className="max-w-xs" />
      </div>
      {feedback && (
        <div className={`lg:col-span-2 rounded-xl px-4 py-3 text-sm font-medium ${feedback.ok ? 'bg-ok/10 text-ok-text' : 'alert-pulse bg-crit/10 text-crit'}`}>{feedback.txt}</div>
      )}
      <Card title={`Meus translados (${meus.length})`} subtitle={maq.nome}>
        <div className="flex flex-col gap-3">{meus.length ? meus.map((t) => <Linha key={t.id} t={t} />) : <Empty>Nenhum translado em andamento. Aceite um chamado da fila.</Empty>}</div>
      </Card>
      <Card title={`Fila de chamados (${fila.length})`} subtitle="Ordenada por prioridade clínica e tempo de espera">
        <div className="flex flex-col gap-3">{fila.length ? fila.map((t) => <Linha key={t.id} t={t} />) : <Empty>Sem chamados pendentes.</Empty>}</div>
      </Card>
      {scan && (
        <Scanner
          titulo={scan.etapa === 'inicio' ? 'Início do translado — ler pulseira' : 'Chegada ao destino — ler pulseira'}
          esperado={pac(scan.t)?.pulseira}
          sugestoes={outro ? [{ label: 'Pulseira de OUTRO paciente', codigo: outro.pulseira }] : []}
          onFechar={() => setScan(undefined)}
          onLeitura={(c, via) => {
            const r = scan.etapa === 'inicio' ? iniciar(scan.t.id, c, via) : concluir(scan.t.id, c, maq.nome, via)
            setScan(undefined)
            setFeedback(r.ok ? { ok: true, txt: scan.etapa === 'inicio' ? `${numPedido(scan.t.id)} iniciado — evento registrado com data/hora.` : `Chegada registrada em ${setorById[scan.t.destino].nome}. ${numPedido(scan.t.id)} concluído.` } : { ok: false, txt: r.erro })
          }}
        />
      )}
    </div>
  )
}
