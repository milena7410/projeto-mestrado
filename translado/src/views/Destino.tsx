import { useState } from 'react'
import { ScanLine } from 'lucide-react'
import { SETORES, nomeSetor } from '../domain/hospital'
import type { Translado } from '../domain/types'
import { useStore } from '../store'
import { Btn, Card, Empty, PacienteNome, PrioBadge, Select, StatusBadge, fmtHora, fmtMin, numPedido } from '../components/ui'
import { Scanner } from '../components/Scanner'
import { useAgora } from './Maqueiro'

export function Destino() {
  const { live, pacientes, setorDestino, setSetorDestino, concluir } = useStore()
  const agora = useAgora()
  const [scan, setScan] = useState<Translado>()
  const [fb, setFb] = useState<{ ok: boolean; txt: string }>()
  const chegando = live.filter((t) => t.destino === setorDestino && (t.status === 'em_transito' || t.status === 'aceito' || t.status === 'solicitado')).sort((a, b) => a.criadoEm - b.criadoEm)
  const recebidos = live.filter((t) => t.destino === setorDestino && t.status === 'concluido').sort((a, b) => b.concluidoEm! - a.concluidoEm!)
  const pac = (t: Translado) => pacientes.find((p) => p.id === t.pacienteId)

  return (
    <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Select label="Setor de destino (sessão)" value={setorDestino} onChange={setSetorDestino} options={SETORES.map((s) => ({ value: s.id, label: s.nome }))} className="max-w-xs" />
      </div>
      {fb && <div className={`lg:col-span-2 rounded-xl px-4 py-3 text-sm font-medium ${fb.ok ? 'bg-ok/10 text-ok-text' : 'bg-crit/10 text-crit'}`}>{fb.txt}</div>}
      <Card title={`Pacientes a caminho (${chegando.length})`} subtitle={`Preparação do ${nomeSetor(setorDestino)} para receber o paciente`}>
        {chegando.length === 0 ? (
          <Empty>Nenhum paciente a caminho deste setor.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {chegando.map((t) => {
              const eta = t.iniciadoEm && t.previsaoTransitoMin ? t.iniciadoEm + t.previsaoTransitoMin * 60000 : undefined
              return (
                <li key={t.id} className="rounded-xl border border-black/10 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <PrioBadge p={t.prioridade} />
                    <StatusBadge s={t.status} />
                    <span className="ml-auto text-xs text-ink-2">de {nomeSetor(t.origem)}</span>
                  </div>
                  <div className="mt-1.5">
                    <PacienteNome p={pac(t)} />
                  </div>
                  <div className="mt-1 text-xs text-ink-2">
                    {t.status === 'em_transito' ? `Em trânsito há ${fmtMin((agora - t.iniciadoEm!) / 60000)} min${eta ? ` · chegada prevista ${fmtHora(eta)}` : ''}` : `Solicitado às ${fmtHora(t.criadoEm)} · ${t.motivo}`}
                  </div>
                  {t.status === 'em_transito' && (
                    <Btn variant="ok" className="mt-2 w-full" onClick={() => setScan(t)}>
                      <ScanLine size={16} /> Confirmar recebimento (ler pulseira)
                    </Btn>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <Card title="Recebidos nesta sessão">
        {recebidos.length === 0 ? (
          <Empty>Nenhum recebimento registrado ainda.</Empty>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {recebidos.map((t) => (
              <li key={t.id} className="py-2">
                <PacienteNome p={pac(t)} mostrarPront={false} /> <span className="text-xs text-ink-2">· chegou {fmtHora(t.concluidoEm)} · trânsito {fmtMin((t.concluidoEm! - t.iniciadoEm!) / 60000)} min</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {scan && (
        <Scanner
          titulo="Recebimento do paciente — ler pulseira"
          esperado={pac(scan)?.pulseira}
          onFechar={() => setScan(undefined)}
          onLeitura={(c, via) => {
            const r = concluir(scan.id, c, `Equipe ${nomeSetor(setorDestino)}`, via)
            setScan(undefined)
            setFb(r.ok ? { ok: true, txt: `Recebimento confirmado. ${numPedido(scan.id)} concluído.` } : { ok: false, txt: r.erro })
          }}
        />
      )}
    </div>
  )
}
