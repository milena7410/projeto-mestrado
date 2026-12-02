import { Fragment, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ReferenceLine, ZAxis } from 'recharts'
import { Download, FileJson } from 'lucide-react'
import { MAQUEIROS, PRIORIDADES, SETORES, prioridadeInfo, setorById } from '../domain/hospital'
import type { Prioridade, Translado } from '../domain/types'
import { FEATURE_LABEL, features, entradaDe, FEATURE_NAMES } from '../ai/preditor'
import { preditorDe, useStore, useTodosTranslados } from '../store'
import { Btn, Card, Kpi, Select, fmtMin, fmtNum } from '../components/ui'

const C1 = '#257de0'
const C2 = '#f47230'
const C3 = '#00b894'
const GRID = '#e7e7e7'
const AXIS = { fontSize: 11, fill: '#666666' }
const SEQ = ['#f2f7fd', '#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const esperaMin = (t: Translado) => (t.iniciadoEm! - t.criadoEm) / 60000
const transitoMin = (t: Translado) => (t.concluidoEm! - t.iniciadoEm!) / 60000
const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
const pct = (xs: number[], q: number) => {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}

function Tip({ active, payload, label, unit = 'min' }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-md">
      {label !== undefined && <div className="mb-1 font-semibold text-ink">{label}</div>}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <b className="tabular text-ink">{typeof p.value === 'number' ? fmtNum(p.value, unit === '' ? 0 : 1) : p.value} {unit}</b>
        </div>
      ))}
    </div>
  )
}

function baixar(nome: string, conteudo: string, tipo: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  a.download = nome
  a.click()
  URL.revokeObjectURL(a.href)
}

export function Gestao() {
  const { todos } = useTodosTranslados()
  const { seedAgora, sus, pacientes } = useStore()
  const [dias, setDias] = useState('30')
  const [prio, setPrio] = useState<'todas' | Prioridade>('todas')
  const [origem, setOrigem] = useState('todos')
  const [alvo, setAlvo] = useState<'espera' | 'transito'>('transito')

  const base = useMemo(() => {
    const desde = Date.now() - Number(dias) * 86400000
    return todos.filter((t) => t.criadoEm >= desde && (prio === 'todas' || t.prioridade === prio) && (origem === 'todos' || t.origem === origem))
  }, [todos, dias, prio, origem])
  const conc = base.filter((t) => t.status === 'concluido')
  const canc = base.filter((t) => t.status === 'cancelado')
  const esp = conc.map(esperaMin)
  const tra = conc.map(transitoMin)
  const dentroMeta = conc.filter((t) => esperaMin(t) <= prioridadeInfo[t.prioridade].metaEsperaMin).length
  const evRastreio = conc.flatMap((t) => t.eventos.filter((e) => e.tipo === 'INICIADO' || e.tipo === 'CHEGADA'))
  const rastreio = evRastreio.filter((e) => e.via === 'scan').length / (evRastreio.length || 1)

  const porDia = useMemo(() => {
    const m = new Map<string, Translado[]>()
    for (const t of conc) {
      const d = new Date(t.criadoEm)
      const k = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
      m.set(k, [...(m.get(k) ?? []), t])
    }
    return [...m.entries()].map(([dia, ts]) => ({ dia, n: ts.length, espera: media(ts.map(esperaMin)), transito: media(ts.map(transitoMin)) }))
  }, [conc])

  const heat = useMemo(() => {
    const g = Array.from({ length: 7 }, () => new Array(24).fill(0))
    for (const t of base) {
      const d = new Date(t.criadoEm)
      g[d.getDay()][d.getHours()]++
    }
    const semanas = Math.max(1, Number(dias) / 7)
    const max = Math.max(...g.flat()) / semanas
    return { g: g.map((r) => r.map((v) => v / semanas)), max }
  }, [base, dias])

  const porPrio = PRIORIDADES.map((p) => {
    const ts = conc.filter((t) => t.prioridade === p.id)
    return { nome: p.label, meta: p.metaEsperaMin, espera: media(ts.map(esperaMin)), p90: pct(ts.map(esperaMin), 0.9), dentro: ts.length ? (100 * ts.filter((t) => esperaMin(t) <= p.metaEsperaMin).length) / ts.length : NaN, n: ts.length }
  })

  const pares = useMemo(() => {
    const m = new Map<string, number[]>()
    for (const t of conc) m.set(`${t.origem}>${t.destino}`, [...(m.get(`${t.origem}>${t.destino}`) ?? []), transitoMin(t)])
    return [...m.entries()].map(([k, v]) => ({ k, o: k.split('>')[0], d: k.split('>')[1], n: v.length, media: media(v), p90: pct(v, 0.9) })).sort((a, b) => b.n - a.n).slice(0, 8)
  }, [conc])

  const porMaq = MAQUEIROS.map((m) => ({ nome: m.nome.replace('Transportador ', 'T'), n: conc.filter((t) => t.maqueiroId === m.id).length }))

  const pred = preditorDe(seedAgora)
  const av = pred.avaliacao.find((a) => a.alvo === alvo)!
  const susMedia = media(sus.map((s) => s.score))

  const exportarCSV = () => {
    const cab = ['id', 'criado_em', 'origem', 'destino', 'prioridade', 'recursos', 'status', 'espera_min', 'transito_min', ...FEATURE_NAMES]
    const linhas = todos.map((t) => [t.id, new Date(t.criadoEm).toISOString(), t.origem, t.destino, t.prioridade, t.recursos.join('|'), t.status, t.iniciadoEm ? esperaMin(t).toFixed(2) : '', t.concluidoEm && t.iniciadoEm ? transitoMin(t).toFixed(2) : '', ...features(entradaDe(t))].join(','))
    baixar('translados_sinteticos.csv', [cab.join(','), ...linhas].join('\n'), 'text/csv')
  }
  const exportarAuditoria = () => {
    const pseud = Object.fromEntries(pacientes.map((p) => [p.id, `PAC-${p.id.slice(1)}`]))
    baixar('trilha_auditoria_pseudonimizada.json', JSON.stringify(todos.map((t) => ({ id: t.id, paciente: pseud[t.pacienteId], origem: t.origem, destino: t.destino, prioridade: t.prioridade, eventos: t.eventos })), null, 1), 'application/json')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Select label="Período" value={dias} onChange={setDias} options={[{ value: '7', label: 'Últimos 7 dias' }, { value: '30', label: 'Últimos 30 dias' }, { value: '90', label: 'Últimos 90 dias' }, { value: '120', label: 'Últimos 120 dias' }]} />
        <Select label="Prioridade" value={prio} onChange={setPrio} options={[{ value: 'todas', label: 'Todas' }, ...PRIORIDADES.map((p) => ({ value: p.id, label: p.label }))]} />
        <Select label="Setor de origem" value={origem} onChange={setOrigem} options={[{ value: 'todos', label: 'Todos' }, ...SETORES.map((s) => ({ value: s.id, label: s.nome }))]} />
        <div className="ml-auto flex gap-2">
          <Btn variant="ghost" onClick={exportarCSV}>
            <Download size={15} /> Dataset (CSV)
          </Btn>
          <Btn variant="ghost" onClick={exportarAuditoria}>
            <FileJson size={15} /> Trilha de auditoria
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Translados no período" value={fmtNum(base.length)} hint={`${fmtNum(conc.length)} concluídos`} />
        <Kpi label="Espera média (solicitação→início)" value={fmtMin(media(esp))} unit="min" hint={`P90: ${fmtMin(pct(esp, 0.9))} min`} />
        <Kpi label="Trânsito médio (início→chegada)" value={fmtMin(media(tra))} unit="min" hint={`P90: ${fmtMin(pct(tra, 0.9))} min`} />
        <Kpi label="Espera dentro da meta" value={fmtNum((100 * dentroMeta) / (conc.length || 1), 1)} unit="%" tone={dentroMeta / (conc.length || 1) > 0.85 ? 'ok' : 'warn'} hint="metas ilustrativas por prioridade" />
        <Kpi label="Cancelamentos" value={fmtNum((100 * canc.length) / (base.length || 1), 1)} unit="%" hint={`${canc.length} no período`} />
        <Kpi label="Eventos registrados por leitura" value={fmtNum(100 * rastreio, 1)} unit="%" tone={rastreio > 0.9 ? 'ok' : 'warn'} hint="rastreabilidade via pulseira" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Translados concluídos por dia">
          <div className="h-56">
            <ResponsiveContainer>
              <LineChart data={porDia} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="dia" tick={AXIS} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} minTickGap={24} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip content={<Tip unit="" />} />
                <Line type="monotone" dataKey="n" name="Translados" stroke={C1} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Tempo médio por dia (minutos)">
          <div className="h-56">
            <ResponsiveContainer>
              <LineChart data={porDia} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="dia" tick={AXIS} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} minTickGap={24} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip content={<Tip />} />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: '#666' }} />
                <Line type="monotone" dataKey="espera" name="Espera" stroke={C1} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="transito" name="Trânsito" stroke={C2} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Demanda por dia da semana e hora" subtitle="Média de solicitações por semana em cada faixa horária — apoia o dimensionamento de transportadores por turno">
          <div className="overflow-x-auto">
            <div className="grid min-w-[620px] gap-[2px]" style={{ gridTemplateColumns: '36px repeat(24, 1fr)' }}>
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="text-center text-[10px] text-ink-2">
                  {h % 3 === 0 ? `${h}h` : ''}
                </div>
              ))}
              {heat.g.map((row, d) => (
                <Fragment key={d}>
                  <div key={`l${d}`} className="pr-1 text-right text-[11px] leading-6 text-ink-2">
                    {DIAS[d]}
                  </div>
                  {row.map((v, h) => {
                    const i = heat.max ? Math.min(SEQ.length - 1, Math.floor((v / heat.max) * (SEQ.length - 1) + 0.0001)) : 0
                    return <div key={`${d}-${h}`} title={`${DIAS[d]} ${h}h: ${fmtNum(v, 1)} solicitações/semana`} className="h-6 rounded-[3px]" style={{ background: SEQ[i] }} />
                  })}
                </Fragment>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-2">
              menor
              {SEQ.map((c) => (
                <span key={c} className="h-2.5 w-5 rounded-sm" style={{ background: c }} />
              ))}
              maior
            </div>
          </div>
        </Card>
        <Card title="Espera por prioridade vs. meta">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-ink-2">
                <th className="py-1.5 font-medium">Prioridade</th>
                <th className="text-right font-medium">n</th>
                <th className="text-right font-medium">Média</th>
                <th className="text-right font-medium">P90</th>
                <th className="text-right font-medium">Meta</th>
                <th className="text-right font-medium">Na meta</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {porPrio.map((p) => (
                <tr key={p.nome} className="border-b border-black/5">
                  <td className="py-2">{p.nome}</td>
                  <td className="text-right">{p.n}</td>
                  <td className="text-right">{fmtMin(p.espera)}</td>
                  <td className="text-right">{fmtMin(p.p90)}</td>
                  <td className="text-right text-ink-2">≤ {p.meta}</td>
                  <td className="text-right font-semibold">{isNaN(p.dentro) ? '—' : `${fmtNum(p.dentro, 1)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 h-36">
            <ResponsiveContainer>
              <BarChart data={porMaq} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nome" tick={AXIS} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip content={<Tip unit="" />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                <Bar dataKey="n" name="Translados por transportador" fill={C1} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-[11px] text-ink-2">Translados concluídos por transportador</p>
        </Card>
      </div>

      <Card title="Trajetos mais frequentes" subtitle="Tempo de trânsito por par origem→destino">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-ink-2">
                <th className="py-1.5 font-medium">Origem</th>
                <th className="font-medium">Destino</th>
                <th className="text-right font-medium">Translados</th>
                <th className="text-right font-medium">Trânsito médio</th>
                <th className="text-right font-medium">P90</th>
                <th className="w-1/4 pl-4 font-medium" />
              </tr>
            </thead>
            <tbody className="tabular">
              {pares.map((p) => (
                <tr key={p.k} className="border-b border-black/5">
                  <td className="py-2">{setorById[p.o].nome}</td>
                  <td>{setorById[p.d].nome}</td>
                  <td className="text-right">{p.n}</td>
                  <td className="text-right">{fmtMin(p.media)} min</td>
                  <td className="text-right">{fmtMin(p.p90)} min</td>
                  <td className="pl-4">
                    <div className="h-2 rounded-r" style={{ width: `${Math.min(100, (p.media / Math.max(...pares.map((x) => x.media))) * 100)}%`, background: C1 }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Módulo preditivo — avaliação do modelo"
        subtitle={`Random Forest (30 árvores) · divisão temporal: ${fmtNum(av.nTreino)} translados de treino, ${fmtNum(av.nTeste)} de teste (mais recentes) · dados sintéticos`}
        right={
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/[0.04] p-1 text-xs">
            {(['transito', 'espera'] as const).map((a) => (
              <button key={a} onClick={() => setAlvo(a)} className={`rounded-md px-3 py-1 ${alvo === a ? 'bg-white font-semibold shadow-sm' : 'text-ink-2'}`}>
                {a === 'transito' ? 'Trânsito' : 'Espera'}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid gap-5 lg:grid-cols-3">
          <div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/10 text-left text-xs text-ink-2">
                  <th className="py-1.5 font-medium">Modelo</th>
                  <th className="text-right font-medium">MAE</th>
                  <th className="text-right font-medium">RMSE</th>
                  <th className="text-right font-medium">R²</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {[
                  ['Média global (baseline)', av.baselineGlobal],
                  ['Média por trajeto (baseline)', av.baselinePar],
                  ['Random Forest', av.rf],
                ].map(([n, m]) => {
                  const mm = m as typeof av.rf
                  return (
                    <tr key={n as string} className={`border-b border-black/5 ${n === 'Random Forest' ? 'font-semibold' : ''}`}>
                      <td className="py-2">{n as string}</td>
                      <td className="text-right">{fmtNum(mm.mae, 2)}</td>
                      <td className="text-right">{fmtNum(mm.rmse, 2)}</td>
                      <td className="text-right">{fmtNum(mm.r2, 2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink-2">
              Erros em minutos. Meta do projeto: MAE &lt; 5 min. Redução do MAE frente à média por trajeto: <b className="text-ink">{fmtNum((100 * (av.baselinePar.mae - av.rf.mae)) / av.baselinePar.mae, 1)}%</b>.
            </p>
            <p className="mt-2 rounded-lg bg-warn/15 px-2.5 py-2 text-[11px] text-[#6b4a00]">Resultado de prova de conceito sobre dados sintéticos: valida o pipeline, não o desempenho real, que só poderá ser aferido com dados do HCAA.</p>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-ink-2">Importância dos atributos (redução de variância)</div>
            <div className="h-60">
              <ResponsiveContainer>
                <BarChart data={av.importancias.slice(0, 8).map((x) => ({ nome: FEATURE_LABEL[x.nome] ?? x.nome, v: x.valor * 100 }))} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} horizontal={false} />
                  <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} unit="%" />
                  <YAxis type="category" dataKey="nome" tick={{ ...AXIS, fontSize: 10 }} width={130} tickLine={false} axisLine={false} />
                  <Tooltip content={<Tip unit="%" />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                  <Bar dataKey="v" name="Importância" fill={C1} radius={[0, 4, 4, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-ink-2">Previsto × real (amostra do conjunto de teste)</div>
            <div className="h-60">
              <ResponsiveContainer>
                <ScatterChart margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} />
                  <XAxis type="number" dataKey="real" name="Real" tick={AXIS} tickLine={false} unit="m" />
                  <YAxis type="number" dataKey="previsto" name="Previsto" tick={AXIS} tickLine={false} unit="m" />
                  <ZAxis range={[24, 24]} />
                  <ReferenceLine segment={[{ x: 0, y: 0 }, { x: Math.max(...av.amostra.map((a) => a.real)), y: Math.max(...av.amostra.map((a) => a.real)) }]} stroke="#c2c2c2" strokeDasharray="4 4" />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v) => `${fmtNum(Number(v), 1)} min`} />
                  <Scatter data={av.amostra} fill={C3} fillOpacity={0.75} name="Translados" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Avaliação de usabilidade — System Usability Scale (SUS)" subtitle="Respostas coletadas na aba SUS deste protótipo">
        {sus.length === 0 ? (
          <p className="text-sm text-ink-2">Nenhuma resposta ainda. A meta do projeto é SUS &gt; 75 (Bangor, Kortum e Miller, 2008).</p>
        ) : (
          <div className="flex flex-wrap items-center gap-6">
            <Kpi label="Pontuação SUS média" value={fmtNum(susMedia, 1)} tone={susMedia >= 75 ? 'ok' : 'warn'} hint={`${sus.length} resposta(s) · meta > 75`} />
            <div className="flex flex-wrap gap-2 text-xs">
              {(['solicitante', 'maqueiro', 'destino', 'nir', 'gestao'] as const).map((p) => {
                const xs = sus.filter((s) => s.perfil === p).map((s) => s.score)
                return xs.length ? (
                  <span key={p} className="rounded-full bg-black/[0.05] px-2.5 py-1">
                    {p}: <b className="tabular">{fmtNum(media(xs), 1)}</b> (n={xs.length})
                  </span>
                ) : null
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

export { C1, C2, C3 }
