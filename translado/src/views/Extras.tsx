import { useState } from 'react'
import type { Perfil } from '../domain/types'
import { useStore } from '../store'
import { Btn, Card, Select, fmtNum } from '../components/ui'

// ---------- Questionário SUS (Brooke, 1996; tradução para o português) ----------
const ITENS = [
  'Eu acho que gostaria de usar este sistema com frequência.',
  'Eu achei o sistema desnecessariamente complexo.',
  'Eu achei o sistema fácil de usar.',
  'Eu acho que precisaria do apoio de um técnico para conseguir usar este sistema.',
  'Eu achei que as várias funções do sistema estão bem integradas.',
  'Eu achei que havia muita inconsistência neste sistema.',
  'Eu imagino que a maioria das pessoas aprenderia a usar este sistema rapidamente.',
  'Eu achei o sistema muito complicado de usar.',
  'Eu me senti muito confiante usando o sistema.',
  'Eu precisei aprender muitas coisas antes de conseguir usar este sistema.',
]
export function SUS() {
  const registrar = useStore((s) => s.registrarSUS)
  const [perfil, setPerfil] = useState<Perfil>('maqueiro')
  const [r, setR] = useState<number[]>(new Array(10).fill(0))
  const [res, setRes] = useState<number>()
  const completo = r.every((x) => x > 0)
  return (
    <Card title="Questionário System Usability Scale (SUS)" subtitle="Instrumento da Etapa 5 (avaliação). Escala de 1 (discordo totalmente) a 5 (concordo totalmente). Respostas anônimas.">
      <Select label="Perfil do respondente" value={perfil} onChange={setPerfil} options={[{ value: 'solicitante', label: 'Solicitante (médico/enfermeiro)' }, { value: 'maqueiro', label: 'Transportador' }, { value: 'destino', label: 'Setor de destino' }, { value: 'nir', label: 'NIR' }, { value: 'gestao', label: 'Gestão' }]} className="mb-4 max-w-xs" />
      <ol className="flex flex-col gap-3">
        {ITENS.map((txt, i) => (
          <li key={i} className="rounded-lg border border-black/10 p-3 text-sm">
            <div className="mb-2">
              {i + 1}. {txt}
            </div>
            <div className="flex items-center gap-2 text-xs text-ink-2">
              Discordo
              {[1, 2, 3, 4, 5].map((v) => (
                <button key={v} onClick={() => setR((rr) => rr.map((x, j) => (j === i ? v : x)))} className={`h-8 w-8 rounded-full border text-sm ${r[i] === v ? 'border-brand-700 bg-brand-700 text-white' : 'border-black/15 text-ink'}`}>
                  {v}
                </button>
              ))}
              Concordo
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-center gap-4">
        <Btn
          disabled={!completo}
          onClick={() => {
            setRes(registrar(perfil, r))
            setR(new Array(10).fill(0))
          }}
        >
          Registrar resposta
        </Btn>
        {res !== undefined && (
          <span className="text-sm">
            Pontuação SUS desta resposta: <b className="tabular">{fmtNum(res, 1)}</b> — {res >= 85 ? 'excelente' : res >= 71 ? 'boa' : res >= 51 ? 'ok/marginal' : 'insatisfatória'} (Bangor et al., 2009)
          </span>
        )}
      </div>
    </Card>
  )
}

