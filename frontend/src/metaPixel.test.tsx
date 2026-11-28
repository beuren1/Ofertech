import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { StrictMode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Link } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.resetModules()
  vi.stubEnv('VITE_META_PIXEL_ID', '12345')
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value) },
  })
})

afterEach(() => {
  cleanup()
  document.querySelector('iframe[title="Medição de marketing"]')?.remove()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function connectFrame() {
  const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Medição de marketing"]')!
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
  expect(frame.referrerPolicy).toBe('no-referrer')
  const post = vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(() => {})
  fireEvent.load(frame)
  return () => post.mock.calls.map(([message]) => message.event)
}

it('renders the consent banner even when the build has no Pixel ID', async () => {
  vi.stubEnv('VITE_META_PIXEL_ID', '')
  const { MarketingConsent } = await import('./components/MarketingConsent')
  render(<MemoryRouter><MarketingConsent /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Cookies de marketing' })).toBeTruthy()
  expect(screen.getByText('A medição de marketing está desativada neste momento.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Aceitar marketing' }))
  expect(screen.getByRole('button', { name: 'Preferências de cookies' })).toBeTruthy()
  expect(document.querySelector('iframe')).toBeNull()
})

it('honors a refusal when storage can read an old acceptance but cannot write', async () => {
  const pixel = await import('./metaPixel')
  vi.stubGlobal('localStorage', {
    getItem: () => 'accepted',
    setItem: () => { throw new Error('Storage unavailable') },
    removeItem: () => { throw new Error('Storage unavailable') },
  })
  pixel.trackPublicPage('/')
  expect(document.querySelector('iframe')).toBeTruthy()
  pixel.setMarketingConsent('rejected')
  expect(pixel.marketingConsent()).toBe('rejected')
  pixel.trackPublicPage('/plans')
  expect(document.querySelector('iframe')).toBeNull()
})

it('measures the visit after consent is granted again if the original frame never loaded', async () => {
  const pixel = await import('./metaPixel')
  pixel.setMarketingConsent('accepted')
  pixel.trackPublicPage('/')
  pixel.setMarketingConsent('rejected')
  pixel.setMarketingConsent('accepted')
  pixel.trackPublicPage('/')
  expect(connectFrame()()).toEqual([{ name: 'PageView', params: { page_path: '/' } }])
})

it('waits for explicit consent, deduplicates public page views and stops after revocation', async () => {
  const { MarketingConsent } = await import('./components/MarketingConsent')
  render(<StrictMode><MemoryRouter initialEntries={['/?email=private@example.test#secret']}>
    <MarketingConsent />
    <Link to="/plans?token=secret">Planos</Link>
    <Link to="/plans?token=another">Filtrar</Link>
    <Link to="/cardapio/private-token">Privado</Link>
  </MemoryRouter></StrictMode>)

  expect(document.querySelector('iframe')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Recusar marketing' }))
  expect(document.querySelector('iframe')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Preferências de cookies' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Permitir cookies de marketing' }))
  fireEvent.click(screen.getByRole('button', { name: 'Salvar preferências' }))
  const messages = connectFrame()
  fireEvent.click(screen.getByRole('link', { name: 'Planos' }))
  fireEvent.click(screen.getByRole('link', { name: 'Filtrar' }))
  fireEvent.click(screen.getByRole('link', { name: 'Privado' }))
  expect(messages()).toEqual([
    { name: 'PageView', params: { page_path: '/' } },
    { name: 'PageView', params: { page_path: '/plans' } },
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Preferências de cookies' }))
  fireEvent.click(screen.getByRole('button', { name: 'Recusar marketing' }))
  fireEvent.click(screen.getByRole('link', { name: 'Planos' }))
  expect(messages()).toHaveLength(2)
  expect(document.querySelector('iframe')).toBeNull()
})

it('only sends allowlisted conversion data and persists deduplication per Pix order', async () => {
  const pixel = await import('./metaPixel')
  pixel.trackRegistration()
  pixel.trackPixPurchase('order', '19.99')
  expect(document.querySelector('iframe')).toBeNull()
  pixel.setMarketingConsent('accepted')
  pixel.trackRegistration()
  pixel.trackPixCheckout('19.99')
  pixel.trackPixPurchase('order', '19.99')
  pixel.trackPixPurchase('order', '19.99')
  pixel.trackPixPurchase('invalid', 'NaN')
  const messages = connectFrame()
  expect(messages()).toEqual([
    { name: 'CompleteRegistration' },
    { name: 'InitiateCheckout', params: { value: 19.99, currency: 'BRL' } },
    { name: 'Purchase', params: { value: 19.99, currency: 'BRL' } },
  ])
  pixel.setMarketingConsent('rejected')
  pixel.setMarketingConsent('accepted')
  vi.resetModules()
  const reloaded = await import('./metaPixel')
  reloaded.trackPixPurchase('order', '19.99')
  expect(document.querySelector('iframe')).toBeNull()
})

it('initializes the official loader once and rejects messages from other frames', () => {
  const html = readFileSync('public/meta-pixel.html', 'utf8')
  const script = html.match(/<script>([\s\S]+)<\/script>/)?.[1]
  expect(script).toBeTruthy()
  const origin = 'https://www.ofertech.com.br'
  const parent = {}
  const insertBefore = vi.fn()
  const addEventListener = vi.fn()
  const context = {
    URL, location: { href: origin + '/meta-pixel.html' }, parent, addEventListener,
    document: { createElement: () => ({}), getElementsByTagName: () => [{ parentNode: { insertBefore } }] },
    window: undefined as unknown, fbq: undefined as { queue: IArguments[] } | undefined,
  }
  context.window = context
  runInNewContext(script!, context)
  const receive = addEventListener.mock.calls[0][1]
  const data = { type: 'ofertech-meta-pixel', pixelId: '12345', event: { name: 'CompleteRegistration', params: { email: 'private' } } }
  receive({ source: {}, origin, data })
  receive({ source: parent, origin: 'https://other.example', data })
  expect(insertBefore).not.toHaveBeenCalled()
  receive({ source: parent, origin, data })
  receive({ source: parent, origin, data })
  expect(insertBefore).toHaveBeenCalledTimes(1)
  expect(insertBefore.mock.calls[0][0].src).toBe('https://connect.facebook.net/en_US/fbevents.js')
  expect(context.fbq!.queue.map(args => Array.from(args))).toEqual([
    ['consent', 'grant'],
    ['set', 'autoConfig', false, '12345'],
    ['init', '12345'],
    ['trackSingle', '12345', 'CompleteRegistration', {}],
    ['trackSingle', '12345', 'CompleteRegistration', {}],
  ])
})
