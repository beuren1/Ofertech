import { preliminaryDescriptions, publicPages } from './seo'

export const marketingConsentKey = 'ofertech.marketing-consent.v1'
const pixelId = (import.meta.env.VITE_META_PIXEL_ID ?? '').trim()
export const marketingEnabled = /^\d+$/.test(pixelId)
type Consent = 'accepted' | 'rejected'
type Event =
  | { name: 'PageView'; params: { page_path: string } }
  | { name: 'CompleteRegistration' }
  | { name: 'InitiateCheckout' | 'Purchase'; params: { value: number; currency: 'BRL' } }

let fallbackConsent: Consent | null = null
let frame: HTMLIFrameElement | undefined
let frameLoaded = false
let pending: Event[] = []
let lastPath: string | undefined
let pageTracked = false

export function marketingConsent(): Consent | null {
  if (fallbackConsent !== null) return fallbackConsent
  try {
    const value = window.localStorage.getItem(marketingConsentKey)
    return value === 'accepted' || value === 'rejected' ? value : null
  } catch {
    return null
  }
}

export function syncMarketingConsent() {
  if (marketingConsent() === 'accepted') return
  frame?.remove()
  frame = undefined
  frameLoaded = false
  if (pending.some(event => event.name === 'PageView' && event.params.page_path === lastPath)) {
    pageTracked = false
  }
  pending = []
}

export function setMarketingConsent(value: Consent) {
  try {
    window.localStorage.setItem(marketingConsentKey, value)
    fallbackConsent = null
  } catch {
    fallbackConsent = value
    if (value === 'rejected') {
      try { window.localStorage.removeItem(marketingConsentKey) } catch { /* Keep the refusal in memory. */ }
    }
  }
  syncMarketingConsent()
}

function postEvent(event: Event) {
  // Sandboxed documents have opaque origins. The frame validates its sender.
  frame?.contentWindow?.postMessage({ type: 'ofertech-meta-pixel', pixelId, event }, '*')
}

function track(event: Event) {
  if (!marketingEnabled || marketingConsent() !== 'accepted') return
  if (frameLoaded) {
    postEvent(event)
    return
  }
  pending.push(event)
  if (frame) return
  const target = document.createElement('iframe')
  target.title = 'Medição de marketing'
  target.hidden = true
  target.setAttribute('sandbox', 'allow-scripts')
  target.referrerPolicy = 'no-referrer'
  target.src = `${import.meta.env.BASE_URL}meta-pixel.html`
  target.addEventListener('load', () => {
    if (frame !== target || marketingConsent() !== 'accepted') return
    frameLoaded = true
    for (const next of pending) postEvent(next)
    pending = []
  }, { once: true })
  frame = target
  document.body.append(target)
}

export function trackPublicPage(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  if (path !== lastPath) {
    lastPath = path
    pageTracked = false
  }
  if ((!publicPages[path] && !preliminaryDescriptions[path]) || !marketingEnabled
    || marketingConsent() !== 'accepted' || pageTracked) return
  pageTracked = true
  track({ name: 'PageView', params: { page_path: path } })
}

export function trackRegistration() {
  track({ name: 'CompleteRegistration' })
}

export function trackPixCheckout(amount: string) {
  const value = Number(amount)
  if (Number.isFinite(value) && value > 0) track({ name: 'InitiateCheckout', params: { value, currency: 'BRL' } })
}

export function trackPixPurchase(orderId: string, amount: string) {
  const value = Number(amount)
  if (!marketingEnabled || marketingConsent() !== 'accepted' || !Number.isFinite(value) || value <= 0) return
  const key = `ofertech.meta-purchase.${pixelId}.${orderId}`
  const sendOnce = () => {
    if (marketingConsent() !== 'accepted') return
    try {
      if (window.localStorage.getItem(key)) return
      window.localStorage.setItem(key, '1')
    } catch {
      // Without persistent storage a reload could duplicate the purchase.
      return
    }
    track({ name: 'Purchase', params: { value, currency: 'BRL' } })
  }
  if (navigator.locks) void navigator.locks.request(key, sendOnce).catch(() => undefined)
  else sendOnce()
}
