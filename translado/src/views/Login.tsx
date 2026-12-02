import { useState } from 'react'
import { LogIn } from 'lucide-react'
import { USUARIOS, autenticar } from '../auth'
import { useStore } from '../store'
import { Btn } from '../components/ui'
import logo from '../logo.svg'

export function Login() {
  const entrar = useStore((s) => s.entrar)
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string>()
  const go = (l: string, s: string) => {
    const u = autenticar(l, s)
    if (!u) return setErro('Usuário ou senha incorretos.')
    entrar(u.login)
  }
  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-b from-brand-50 to-plane p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logo} alt="" className="h-14 w-14" />
          <h1 className="mt-3 text-2xl font-semibold">TransLado</h1>
          <p className="text-sm text-ink-2">Rastreabilidade do translado interno de pacientes</p>
        </div>
        <form
          className="card flex flex-col gap-3 p-5"
          onSubmit={(e) => {
            e.preventDefault()
            go(login, senha)
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
            Usuário
            <input autoComplete="username" autoCapitalize="none" value={login} onChange={(e) => setLogin(e.target.value)} className="rounded-lg border border-black/15 px-3 py-2.5 text-base text-ink outline-none focus:border-brand-500" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
            Senha
            <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="rounded-lg border border-black/15 px-3 py-2.5 text-base text-ink outline-none focus:border-brand-500" />
          </label>
          {erro && <p className="text-sm text-crit">{erro}</p>}
          <Btn type="submit" className="mt-1 py-2.5">
            <LogIn size={16} /> Entrar
          </Btn>
        </form>
        <div className="card mt-4 p-4">
          <p className="mb-2 text-xs font-semibold text-ink-2">Acessos de demonstração (toque para entrar)</p>
          <div className="grid grid-cols-2 gap-2">
            {USUARIOS.map((u) => (
              <button key={u.login} onClick={() => go(u.login, u.senha)} className="rounded-lg border border-black/10 px-3 py-2 text-left text-xs hover:bg-brand-50">
                <span className="block font-semibold text-ink">{u.funcao}</span>
                <span className="tabular text-ink-2">
                  {u.login} / {u.senha}
                </span>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] leading-snug text-ink-2">
          Protótipo de pesquisa — Mestrado Profissional em Computação Aplicada (FACOM/UFMS).
          <br />
          Não é um sistema oficial do hospital. Dados sintéticos, sem informações reais de pacientes.
        </p>
      </div>
    </div>
  )
}
