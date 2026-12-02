import { useState } from 'react'
import { LogIn } from 'lucide-react'
import { autenticar } from '../auth'
import { useStore } from '../store'
import { Btn } from '../components/ui'
import { LOGO as logo, NOME_HOSPITAL } from '../marca'

export function Login() {
  const entrar = useStore((s) => s.entrar)
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string>()
  const tentar = () => {
    const u = autenticar(login, senha)
    if (!u) return setErro('Usuário ou senha incorretos.')
    entrar(u.login)
  }
  return (
    <div className="flex min-h-full items-center justify-center bg-navy p-4">
      <div
        className="card flex w-full max-w-sm flex-col gap-3 p-6"
        onKeyDown={(e) => {
          if (e.key === 'Enter') tentar()
        }}
      >
        <div className="mb-2 flex flex-col items-center text-center">
          <img src={logo} alt="" className="h-20 w-20" />
          <h1 className="mt-3 text-xl font-semibold">Translado Hospitalar</h1>
          <p className="text-sm text-ink-2">{NOME_HOSPITAL}</p>
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
          Usuário
          <input autoComplete="username" autoCapitalize="none" value={login} onChange={(e) => setLogin(e.target.value)} className="rounded-lg border border-black/15 px-3 py-2.5 text-base text-ink outline-none focus:border-brand-500" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
          Senha
          <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="rounded-lg border border-black/15 px-3 py-2.5 text-base text-ink outline-none focus:border-brand-500" />
        </label>
        {erro && <p className="text-sm text-crit">{erro}</p>}
        <Btn onClick={tentar} className="mt-1 py-2.5">
          <LogIn size={16} /> Entrar
        </Btn>
      </div>
    </div>
  )
}
