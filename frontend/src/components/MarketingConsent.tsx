import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { marketingConsent, marketingConsentKey, marketingEnabled, setMarketingConsent, syncMarketingConsent, trackPublicPage } from '../metaPixel'

export function MarketingConsent() {
  const { pathname } = useLocation()
  const [choice, setChoice] = useState(marketingConsent)
  const [preferences, setPreferences] = useState(false)
  const [allowMarketing, setAllowMarketing] = useState(choice === 'accepted')

  useEffect(() => {
    function refreshChoice(event: StorageEvent) {
      if (event.key !== null && event.key !== marketingConsentKey) return
      syncMarketingConsent()
      setChoice(marketingConsent())
    }
    window.addEventListener('storage', refreshChoice)
    return () => window.removeEventListener('storage', refreshChoice)
  }, [])

  useEffect(() => { trackPublicPage(pathname) }, [pathname, choice])

  function save(value: 'accepted' | 'rejected') {
    setMarketingConsent(value)
    setChoice(value)
    setPreferences(false)
  }
  function openPreferences() {
    setAllowMarketing(choice === 'accepted')
    setPreferences(true)
  }

  const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50'
  if (choice && !preferences) {
    return <button type="button" onClick={openPreferences} className="fixed bottom-3 left-3 z-50 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow">
      Preferências de cookies
    </button>
  }

  return <section aria-labelledby="marketing-consent-title" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl space-y-3 rounded-xl border border-slate-300 bg-white p-4 text-slate-900 shadow-xl sm:p-5">
    <h2 id="marketing-consent-title" className="font-bold">{preferences ? 'Preferências de cookies' : 'Cookies de marketing'}</h2>
    <p className="text-sm text-slate-700">Com sua autorização, usamos o Meta Pixel para medir visitas e resultados de anúncios. Você pode mudar sua escolha a qualquer momento. <Link to="/privacidade" className="underline">Política de Privacidade</Link></p>
    {!marketingEnabled && <p className="text-sm text-slate-700">A medição de marketing está desativada neste momento.</p>}
    {preferences && <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={allowMarketing} onChange={event => setAllowMarketing(event.target.checked)} />
      Permitir cookies de marketing
    </label>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={() => save('accepted')}>Aceitar marketing</button>
      <button type="button" className={button} onClick={() => save('rejected')}>Recusar marketing</button>
      {preferences
        ? <button type="button" className={button} onClick={() => save(allowMarketing ? 'accepted' : 'rejected')}>Salvar preferências</button>
        : <button type="button" className={button} onClick={openPreferences}>Alterar preferências</button>}
    </div>
  </section>
}
