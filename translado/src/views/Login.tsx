import { useState } from 'react'
import { LogIn } from 'lucide-react'
import { autenticar } from '../auth'
import { useStore } from '../store'
import { Btn } from '../components/ui'
import logo from '../logo.svg'

export function Login() {
  const entrar = useStore((s) => s.entrar)
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string>()
  return (
    <div className="flex min-h-full items-center justify-center bg-plane p-4">
      <form
        className="card flex w-full max-w-sm flex-col gap-3 p-6"
        onSubmit={(e) => {
          e.preventDefault()
          const u = autenticar(login, senha)
          if (!u) return setErro('Usuário ou senha incorretos.')
          entrar(u.login)
        }}
      >
        <div className="mb-2 flex flex-col items-center text-center">
          <img
            src="/logo-hospital.png"
            alt=""
            className="h-16 w-auto max-w-[220px] object-contain"
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = logo
              e.currentTarget.className = 'h-12 w-12'
            }}
          />
          <h1 className="mt-3 text-xl font-semibold">Translado Hospitalar</h1>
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
        <Btn type="submit" className="mt-1 py-2.5">
          <LogIn size={16} /> Entrar
        </Btn>
      </form>
    </div>
  )
}
