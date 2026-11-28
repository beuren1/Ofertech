import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { pageSeo, seoMeta } from '../seo'

function updateHeadTag<T extends HTMLElement>(selector: string, create: () => T, value: string | undefined, attribute: string) {
  const existing = document.head.querySelector<T>(selector)
  if (value === undefined) {
    existing?.remove()
    return
  }
  const tag = existing ?? create()
  if (attribute === 'textContent') tag.textContent = value
  else tag.setAttribute(attribute, value)
  if (!existing) document.head.append(tag)
}

export function PageMetadata() {
  const { pathname } = useLocation()
  useEffect(() => {
    const seo = pageSeo(pathname)
    document.title = seo.title
    for (const [attribute, name, content] of seoMeta(seo)) {
      updateHeadTag(`meta[${attribute}="${name}"]`, () => {
        const meta = document.createElement('meta')
        meta.setAttribute(attribute, name)
        return meta
      }, content, 'content')
    }
    updateHeadTag('link[rel="canonical"]', () => {
      const link = document.createElement('link')
      link.rel = 'canonical'
      return link
    }, seo.canonical, 'href')
    updateHeadTag('#ofertech-structured-data', () => {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.id = 'ofertech-structured-data'
      return script
    }, seo.structuredData && JSON.stringify(seo.structuredData), 'textContent')
  }, [pathname])
  return null
}
