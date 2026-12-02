import { useMemo, useState } from 'react'
import { AlertTriangle, BedDouble, Brain, CheckCircle2, Clock3, Lock, Sparkles, Wand2 } from 'lucide-react'
import { ESPECIALIDADE_LABEL, MAQUEIROS, SETORES, nomeSetor, prioridadeInfo, setorById } from '../domain/hospital'
import type { Leito, Paciente, Translado } from '../domain/types'
import { recomendarLeitos } from '../ai/leitos'
import { entradaDe } from '../ai/preditor'
import { ehAtivo, preditorDe, useStore } from '../store'
import { Btn, Card, Empty, Kpi, PacienteNome, PrioBadge, StatusBadge, fmtHora, fmtMin } from '../components/ui'
import { useAgora } from './Maqueiro'

type Alerta = { t: Translado; tipo: 'espera' | 'sem_chegada'; txt: string }

export function NIR() {
  const { live, pacientes, leitos, seedAgora, alocarLeito, setStatusLeito } = useStore()
  const agora = useAgora(10000)
  const pred = preditorDe(seedAgora)
  const ativos = live.filter(ehAtivo).sort((a, b) => prioridadeInfo[a.prioridade].ordem - prioridadeInfo[b.prioridade].ordem || a.criadoEm - b.criadoEm)
  const pac = (id: string) => pacientes.find((p) => p.id === id)

  const prev = (t: Translado) => (t.previsaoTransitoMin ? { espera: t.previsaoEsperaMin!, transito: t.previsaoTransitoMin } : pred.prever(entradaDe(t)))
  const alertas: Alerta[] = []
  for (const t of ativos) {
    const p = prev(t)
    if (t.status !== 'em_transito') {
      const esp = (agora - t.criadoEm) / 60000
      const meta = prioridadeInfo[t.prioridade].metaEsperaMin
      if (esp > meta) alertas.push({ t, tipo: 'espera', txt: `Aguardando há ${fmtMin(esp)} min (meta ${meta} min)` })
    } else {
      const tr = (agora - t.iniciadoEm!) / 60000
      const lim = Math.max(p.transito * 2, p.transito + 10)
      if (tr > lim) alertas.push({ t, tipo: 'sem_chegada', txt: `Em trânsito há ${fmtMin(tr)} min sem confirmação de chegada (previsto ${fmtMin(p.transito)} min). Verificar localização do paciente.` })
    }
  }
  const aguardandoLeito = pacientes.filter((p) => p.aguardandoLeito && !p.leitoId)
  const [selPac, setSelPac] = useState<string>()
  const rec = useMemo(() => {
    const p = pacientes.find((x) => x.id === selPac)
    return p ? { p, ...recomendarLeitos(p, leitos, pacientes) } : null
  }, [selPac, leitos, pacientes])
  const livres = leitos.filter((l) => l.status === 'livre').length
  const higien = leitos.filter((l) => l.status === 'higienizacao').length
  const maqOcupados = new Set(ativos.filter((t) => t.maqueiroId && t.status !== 'solicitado').map((t) => t.maqueiroId)).size

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Translados ativos" value={ativos.length} hint={`${ativos.filter((t) => t.status === 'solicitado').length} aguardando transportador`} />
        <Kpi label="Alertas" value={alertas.length} tone={alertas.length ? 'crit' : 'ok'} hint={alertas.length ? 'requerem ação do NIR' : 'nenhuma pendência'} />
        <Kpi label="Transportadores em atendimento" value={`${maqOcupados}/${MAQUEIROS.length}`} />
        <Kpi label="Leitos livres" value={livres} hint={`${higien} em higienização`} tone={livres > 3 ? 'ok' : 'warn'} />
        <Kpi label="Aguardando leito" value={aguardandoLeito.length} tone={aguardandoLeito.length ? 'warn' : 'ok'} hint="no Pronto Atendimento" />
      </div>

      {alertas.length > 0 && (
        <div className="flex flex-col gap-2">
          {alertas.map((a) => (
            <div key={a.t.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${a.tipo === 'sem_chegada' ? 'alert-pulse border-crit/40 bg-crit/5' : 'border-warn/50 bg-warn/10'}`}>
              {a.tipo === 'sem_chegada' ? <AlertTriangle className="mt-0.5 shrink-0 text-crit" size={18} /> : <Clock3 className="mt-0.5 shrink-0 text-[#9a6a00]" size={18} />}
              <div>
                <div className="font-semibold">
                  {a.tipo === 'sem_chegada' ? 'Possível paciente sem confirmação de chegada' : 'Espera acima da meta'} — {a.t.id}
                </div>
                <div className="text-ink-2">
                  <PacienteNome p={pac(a.t.pacienteId)} mostrarPront={false} /> · {nomeSetor(a.t.origem)} → {nomeSetor(a.t.destino)} · {a.txt}
                  {a.t.maqueiroId && ` · ${MAQUEIROS.find((m) => m.id === a.t.maqueiroId)?.nome}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Card title="Painel de translados em tempo real" subtitle="Previsões geradas pelo módulo preditivo (Random Forest) · atualização automática">
        {ativos.length === 0 ? (
          <Empty>Nenhum translado ativo.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-black/10 text-left text-xs text-ink-2">
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="pr-3 font-medium">Paciente</th>
                  <th className="pr-3 font-medium">Trajeto</th>
                  <th className="pr-3 font-medium">Prioridade</th>
                  <th className="pr-3 font-medium">Status</th>
                  <th className="pr-3 text-right font-medium">Decorrido</th>
                  <th className="pr-3 text-right font-medium">Previsto (espera + trânsito)</th>
                  <th className="text-right font-medium">Chegada estimada</th>
                </tr>
              </thead>
              <tbody>
                {ativos.map((t) => {
                  const p = prev(t)
                  const dec = (agora - t.criadoEm) / 60000
                  const eta = t.iniciadoEm ? t.iniciadoEm + p.transito * 60000 : Math.max(agora, t.criadoEm + p.espera * 60000) + p.transito * 60000
                  return (
                    <tr key={t.id} className="border-b border-black/5">
                      <td className="tabular py-2.5 pr-3 text-xs text-ink-2">{t.id}</td>
                      <td className="pr-3">
                        <PacienteNome p={pac(t.pacienteId)} mostrarPront={false} />
                      </td>
                      <td className="pr-3">
                        {setorById[t.origem].sigla} → {setorById[t.destino].sigla}
                      </td>
                      <td className="pr-3">
                        <PrioBadge p={t.prioridade} />
                      </td>
                      <td className="pr-3">
                        <StatusBadge s={t.status} />
                      </td>
                      <td className="tabular pr-3 text-right">{fmtMin(dec)} min</td>
                      <td className="tabular pr-3 text-right text-ink-2">
                        {fmtMin(p.espera)} + {fmtMin(p.transito)} min
                      </td>
                      <td className="tabular text-right font-medium">{fmtHora(eta)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
        <Card
          title="Apoio à decisão: alocação de leitos"
          subtitle="Regras rígidas (status, sexo do quarto, isolamento, UTI) + pontuação multicritério explicável. A decisão é do NIR."
          right={<Brain size={18} className="text-brand-700" />}
        >
          {aguardandoLeito.length === 0 ? (
            <Empty>Nenhum paciente aguardando leito.</Empty>
          ) : (
            <div className="flex flex-col gap-2">
              {aguardandoLeito.map((p) => (
                <div key={p.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${selPac === p.id ? 'border-brand-500 bg-brand-50' : 'border-black/10'}`}>
                  <div>
                    <PacienteNome p={p} />
                    <div className="text-xs text-ink-2">
                      Especialidade: {ESPECIALIDADE_LABEL[p.especialidade]}
                      {p.isolamento && ' · requer isolamento'}
                    </div>
                  </div>
                  <Btn variant="ghost" className="text-xs" onClick={() => setSelPac(p.id)}>
                    <Wand2 size={14} /> Recomendar
                  </Btn>
                </div>
              ))}
            </div>
          )}
          {rec && <Recomendacoes p={rec.p} recs={rec.recomendacoes} desc={rec.descartes} onAlocar={(l) => { alocarLeito(rec.p.id, l.id); setSelPac(undefined) }} />}
        </Card>
        <MapaLeitos leitos={leitos} pacientes={pacientes} onHigienizado={(id) => setStatusLeito(id, 'livre')} />
      </div>
    </div>
  )
}

function Recomendacoes({ p, recs, desc, onAlocar }: { p: Paciente; recs: ReturnType<typeof recomendarLeitos>['recomendacoes']; desc: ReturnType<typeof recomendarLeitos>['descartes']; onAlocar: (l: Leito) => void }) {
  return (
    <div className="mt-4 border-t border-black/10 pt-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Sparkles size={15} className="text-brand-700" /> Leitos recomendados para <PacienteNome p={p} mostrarPront={false} />
      </div>
      <p className="mb-2 text-xs text-ink-2">
        Descartados por regra: {desc.status} indisponíveis · {desc.sexo} por sexo do quarto · {desc.isolamento} sem isolamento · {desc.uti} UTI/enfermaria incompatível
      </p>
      {recs.length === 0 ? (
        <Empty>Nenhum leito viável. Escalonar para a gestão.</Empty>
      ) : (
        <ol className="flex flex-col gap-2">
          {recs.slice(0, 4).map((r, i) => (
            <li key={r.leito.id} className="rounded-lg border border-black/10 p-2.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">{i + 1}</span>
                <b>
                  Leito {r.leito.numero} · {setorById[r.leito.setorId].nome}
                </b>
                <span className="ml-auto tabular text-xs text-ink-2">score {r.score}</span>
                <Btn className="px-2.5 py-1 text-xs" onClick={() => onAlocar(r.leito)}>
                  Alocar
                </Btn>
              </div>
              <ul className="mt-1.5 list-disc pl-9 text-xs text-ink-2">
                {r.razoes.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function MapaLeitos({ leitos, pacientes, onHigienizado }: { leitos: Leito[]; pacientes: Paciente[]; onHigienizado: (id: string) => void }) {
  const pById = Object.fromEntries(pacientes.map((p) => [p.id, p]))
  const setores = SETORES.filter((s) => leitos.some((l) => l.setorId === s.id))
  const estilo: Record<Leito['status'], string> = {
    livre: 'border-ok bg-white text-ok-text',
    higienizacao: 'border-warn bg-warn/15 text-[#7a5300]',
    ocupado: 'border-transparent bg-brand-700 text-white',
    bloqueado: 'border-transparent bg-black/10 text-ink-2',
  }
  return (
    <Card
      title="Mapa de leitos"
      subtitle="Clique num leito em higienização para liberá-lo"
      right={
        <div className="flex flex-wrap gap-2 text-[11px] text-ink-2">
          <span className="flex items-center gap-1"><CheckCircle2 size={12} className="text-ok" />Livre</span>
          <span className="flex items-center gap-1"><Clock3 size={12} className="text-[#9a6a00]" />Higienização</span>
          <span className="flex items-center gap-1"><BedDouble size={12} className="text-brand-700" />Ocupado</span>
          <span className="flex items-center gap-1"><Lock size={12} />Bloqueado</span>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {setores.map((s) => {
          const ls = leitos.filter((l) => l.setorId === s.id)
          return (
            <div key={s.id}>
              <div className="mb-1 text-xs font-semibold text-ink-2">
                {s.nome} <span className="font-normal">· {ls.filter((l) => l.status === 'livre').length} livres de {ls.length}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {ls.map((l) => {
                  const p = l.pacienteId ? pById[l.pacienteId] : undefined
                  return (
                    <button
                      key={l.id}
                      title={`${l.numero} · ${l.status}${p ? ` · ${p.sexo}` : ''}${l.isolamento ? ' · isolamento' : ''}`}
                      onClick={() => l.status === 'higienizacao' && onHigienizado(l.id)}
                      className={`tabular relative h-8 min-w-[42px] rounded-md border px-1 text-[10px] font-semibold ${estilo[l.status]} ${l.status === 'higienizacao' ? 'cursor-pointer hover:brightness-95' : 'cursor-default'}`}
                    >
                      {l.numero}
                      {p && <span className="absolute -right-1 -top-1 rounded-full bg-white px-1 text-[9px] text-ink shadow">{p.sexo}</span>}
                      {l.isolamento && <span className="absolute -bottom-1 -left-1 rounded-full bg-serious px-1 text-[8px] text-white">ISO</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
