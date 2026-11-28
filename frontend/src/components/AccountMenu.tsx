import { LogOut } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export function AccountMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  if (!user) return null
  const name = user.name || user.email || user.username || ''
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const planName = user.profile?.plan_name

  function signOut() {
    void logout()
    navigate('/login', { replace: true })
  }

  return <details className="relative z-30">
    <summary aria-label="Menu da conta" className="flex cursor-pointer list-none items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
      <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">{initials}</span>
      <span className="hidden text-left sm:block"><b className="block text-sm">{name}</b>{planName && <small className="text-slate-500">Plano {planName}</small>}</span>
    </summary>
    <div className="absolute right-0 top-full mt-2 grid w-48 rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <Link className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800" to="/dashboard">Meu painel</Link>
      <Link className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800" to="/settings">Configurações</Link>
      <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800" onClick={signOut}>
        <LogOut size={16} aria-hidden="true" /> Sair da conta
      </button>
    </div>
  </details>
}
