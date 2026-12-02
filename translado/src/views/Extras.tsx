import { useState } from 'react'
import { Printer } from 'lucide-react'
import { nomeSetor } from '../domain/hospital'
import type { Perfil } from '../domain/types'
import { useStore } from '../store'
import { Barcode } from '../components/Barcode'
import { Btn, Card, PacienteNome, Select, fmtNum } from '../components/ui'

// ---------- Pulseiras de teste (para demonstração com leitor/câmera) ----------
export function Pulseiras() {
  const pacientes = useStore((s) => s.pacientes)
  const live = useStore((s) => s.live)
  const demo = live.filter((t) => t.status === 'aceito' || t.status === 'em_transito' || t.status === 'solicitado').map((t) => ({ t, p: pacientes.find((x) => x.id === t.pacienteId)! })).filter((x) => x.p)
  const [setor, setSetor] = useState('ICL')
  const lista = pacientes.filter((p) => p.setorAtual === setor).slice(0, 12)
  const setores = [...new Set(pacientes.map((p) => p.setorAtual))]
  return (
    <div className="flex flex-col gap-4">
    <Card title="Pulseiras para a demonstração" subtitle="Pacientes com translado em andamento. Entre como maqueiro no celular, toque em “Ler pulseira” e aponte a câmera para o código abaixo.">
      <div className="grid gap-3 md:grid-cols-2">
        {demo.map(({ t, p }) => (
          <div key={t.id} className="rounded-2xl border-2 border-dashed border-brand-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-ink-2">
              <span className="font-semibold uppercase tracking-wide text-brand-700">Pulseira de identificação</span>
              <span>{t.id} · {nomeSetor(t.origem)} → {nomeSetor(t.destino)}</span>
            </div>
            <div className="my-1 text-sm">
              <PacienteNome p={p} />
            </div>
            <div className="overflow-hidden rounded-md bg-white">
              <Barcode value={p.pulseira} height={90} />
            </div>
          </div>
        ))}
      </div>
    </Card>
    <Card
      title="Pulseiras de identificação (teste)"
      subtitle="Códigos Code 128 fictícios para demonstrar a leitura com a câmera do celular ou leitor USB. Abra esta tela em outro dispositivo e escaneie."
      right={
        <Btn variant="ghost" onClick={() => window.print()}>
          <Printer size={15} /> Imprimir
        </Btn>
      }
    >
      <Select label="Setor" value={setor} onChange={setSetor} options={setores.map((s) => ({ value: s, label: nomeSetor(s) }))} className="mb-4 max-w-xs" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map((p) => (
          <div key={p.id} className="rounded-xl border border-black/10 p-3">
            <div className="mb-1 text-sm">
              <PacienteNome p={p} />
            </div>
            <div className="text-xs text-ink-2">
              {nomeSetor(p.setorAtual)}
              {p.leitoId ? ` · leito ${p.leitoId.split('-')[1]}` : ''}
            </div>
            <div className="mt-2 overflow-hidden rounded-md bg-white">
              <Barcode value={p.pulseira} />
            </div>
          </div>
        ))}
      </div>
    </Card>
    </div>
  )
}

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

// ---------- Sobre / rastreabilidade com a pesquisa ----------
export function Sobre() {
  const { reiniciar, pseudonimizar, setPseudonimizar } = useStore()
  const linhas: [string, string, string][] = [
    ['OE-a', 'Mapear infraestrutura e fluxos do HCAA', 'Cadastro de setores/andares/blocos e leitos (src/domain/hospital.ts) — exemplificativo até o mapeamento in loco'],
    ['OE-b', 'PWA responsivo multi-perfil', 'Perfis Solicitante, Transportador, Destino, NIR e Gestão; instalável (manifest + service worker)'],
    ['OE-c', 'Captura por código de barras da pulseira', 'Leitura por câmera (ZXing), leitor USB/Bluetooth ou digitação; validação paciente×translado; trilha de eventos'],
    ['OE-d', 'IA preditiva do tempo de translado', 'Random Forest (espera e trânsito) com divisão temporal; MAE/RMSE/R² vs. baselines; pipeline Python em ml/'],
    ['OE-e', 'Recomendação de leitos ao NIR', 'Regras rígidas (sexo do quarto, isolamento, UTI, status) + pontuação multicritério explicável'],
    ['OE-f', 'Avaliação (SUS, MAE, RMSE)', 'Questionário SUS integrado e painel de métricas do modelo'],
    ['LGPD', 'Pseudonimização/anonimização', 'Iniciais e prontuário mascarado por padrão; exportações sem identificação direta'],
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card title="Rastreabilidade entre objetivos da pesquisa e o artefato" subtitle="Design Science Research — artefato em ciclo de construção/avaliação">
        <table className="w-full text-sm">
          <tbody>
            {linhas.map(([id, obj, impl]) => (
              <tr key={id} className="border-b border-black/5 align-top">
                <td className="py-2 pr-3 font-semibold text-brand-700">{id}</td>
                <td className="py-2 pr-3 font-medium">{obj}</td>
                <td className="py-2 text-ink-2">{impl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Configurações da demonstração">
        <label className="flex items-center justify-between gap-3 rounded-lg border border-black/10 p-3 text-sm">
          <span>
            <b>Pseudonimizar pacientes</b>
            <span className="block text-xs text-ink-2">Exibe apenas iniciais e prontuário mascarado (LGPD, art. 13)</span>
          </span>
          <input type="checkbox" checked={pseudonimizar} onChange={(e) => setPseudonimizar(e.target.checked)} className="h-5 w-5 accent-[#0f4a96]" />
        </label>
        <div className="mt-3 rounded-lg bg-warn/15 p-3 text-xs text-[#6b4a00]">
          Todos os dados exibidos são <b>sintéticos</b>, gerados por simulação. Nomes, prontuários, setores e leitos são fictícios. Nenhum dado de paciente do HCAA é utilizado nesta versão.
        </div>
        <Btn variant="danger" className="mt-3 w-full" onClick={() => confirm('Reiniciar a demonstração com dados novos?') && reiniciar()}>
          Reiniciar dados da demonstração
        </Btn>
        <p className="mt-4 text-xs text-ink-2">Milena Barbosa Alegre · Orientadora: Profa. Dra. Andréa Teresa Riccio Barbosa · Mestrado Profissional em Computação Aplicada — FACOM/UFMS</p>
      </Card>
    </div>
  )
}
