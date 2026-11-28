import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { PageMetadata } from './components/PageMetadata'
import { pageSeo, preliminaryDescriptions, publicPages, siteOrigin, socialImagePath } from './seo'

function readProjectFile(path: string) {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

it('publishes only canonical public routes and keeps crawler assets outside the SPA fallback', () => {
  const sitemap = new DOMParser().parseFromString(readProjectFile('public/sitemap.xml'), 'application/xml')
  expect(sitemap.documentElement.namespaceURI).toBe('http://www.sitemaps.org/schemas/sitemap/0.9')
  expect(Array.from(sitemap.getElementsByTagName('loc'), item => item.textContent))
    .toEqual(Object.keys(publicPages).map(path => siteOrigin + path))
  expect(readProjectFile('public/robots.txt')).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`)

  const config = JSON.parse(readProjectFile('vercel.json'))
  const publicRewrite = config.rewrites.find((rule: { destination: string }) => rule.destination === '/seo/:page.html')
  const pages = Object.keys({ ...publicPages, ...preliminaryDescriptions }).filter(path => path !== '/')
  expect(publicRewrite.source).toBe(`/:page(${pages.map(path => path.slice(1)).join('|')}){/}?`)
  const fallback = config.rewrites.at(-1)
  const fallbackPattern = new RegExp(`^${fallback.source}$`)
  for (const path of ['/sitemap.xml', '/robots.txt', '/assets/app.js', '/assets/app.css', '/api/auth/refresh/']) {
    expect(fallbackPattern.test(path)).toBe(false)
  }
  expect(config.rewrites.slice(0, 2).map((rule: { destination: string }) => rule.destination)).toEqual([
    'https://ofertech.onrender.com/api/:path*/', 'https://ofertech.onrender.com/api/:path*',
  ])
  for (const path of ['/login', '/plans/pix/pro', '/tv/player/temporary', '/cardapio/temporary']) {
    expect(fallbackPattern.test(path)).toBe(true)
    expect(pageSeo(path)).toMatchObject({ robots: 'noindex, nofollow', canonical: undefined, description: undefined })
  }
  expect(fallback.destination).toBe('/app.html')
})

it('updates public metadata on navigation and removes it upon entering a sensitive route', () => {
  render(<MemoryRouter initialEntries={['/']}>
    <PageMetadata />
    <Link to="/flyers?modelo=supermercado">Encarte</Link>
    <Link to="/reset-password#uid=example">Recuperação</Link>
  </MemoryRouter>)
  expect(document.querySelector('#ofertech-structured-data')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'Encarte' }))
  expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${siteOrigin}/flyers`)
  expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(siteOrigin + socialImagePath)
  expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image')
  expect(document.querySelector('#ofertech-structured-data')).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'Recuperação' }))
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
  expect(document.querySelector('meta[name="referrer"]')?.getAttribute('content')).toBe('no-referrer')
  expect(document.querySelector('link[rel="canonical"], meta[property^="og:"], meta[name^="twitter:"]')).toBeNull()
})
