import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { pageSeo, preliminaryDescriptions, publicPages, seoMeta, socialImageAlt, socialImagePath } from '../src/seo'

function htmlText(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function pageHead(path: string) {
  const seo = pageSeo(path)
  const tags = [`<title>${htmlText(seo.title)}</title>`]
  for (const [attribute, name, content] of seoMeta(seo)) {
    if (content !== undefined) tags.push(`<meta ${attribute}="${name}" content="${htmlText(content)}" />`)
  }
  if (seo.canonical) tags.push(`<link rel="canonical" href="${htmlText(seo.canonical)}" />`)
  if (seo.structuredData) {
    const data = JSON.stringify(seo.structuredData).replace(/</g, '\\u003c')
    tags.push(`<script id="ofertech-structured-data" type="application/ld+json">${data}</script>`)
  }
  return tags.join('\n    ')
}

function publicContent(path: string) {
  const page = publicPages[path]
  if (!page) return ''
  const links = Object.entries(publicPages)
    .filter(([href]) => href !== '/' && href !== path)
    .map(([href, item]) => `<li><a class="text-indigo-700 underline" href="${href}">${htmlText(item.heading)}</a></li>`)
    .join('')
  const home = path === '/'
  const image = home ? `<img class="w-full rounded-2xl" src="${socialImagePath}" alt="${socialImageAlt}" width="1100" height="733" fetchpriority="high" />` : ''
  const actions = home ? `<div class="mt-8 flex flex-wrap gap-3">
    <a href="/generator" class="rounded-xl bg-indigo-600 px-6 py-3.5 font-bold text-white">Criar minha primeira arte</a>
    <a href="/templates" class="rounded-xl border border-slate-200 px-6 py-3.5 font-bold">Ver exemplos</a>
  </div>` : ''
  return `<div class="min-h-screen bg-white text-slate-900">
    <header class="mx-auto flex max-w-7xl items-center px-6 py-5">
      <a href="/" class="inline-flex items-center gap-2.5 text-xl font-bold"><img src="/ofertech.svg" width="36" height="36" alt="" /> Ofertech</a>
    </header>
    <main class="mx-auto max-w-7xl">
      <section class="grid items-center gap-10 px-6 py-20 ${home ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:py-28' : ''}">
        <div>
          <h1 class="max-w-3xl text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl">${htmlText(page.heading)}</h1>
          <p class="mt-6 max-w-xl text-lg leading-8 text-slate-600">${htmlText(page.description)}</p>
          ${actions}
        </div>
        ${image}
      </section>
      <nav aria-label="Ferramentas da Ofertech" class="px-6 pb-12">
        <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${links}</ul>
      </nav>
    </main>
  </div>`
}

function renderPage(template: string, path: string) {
  return template
    .replace('<title>Ofertech</title>', () => pageHead(path))
    .replace('<div id="root"></div>', () => `<div id="root">${publicContent(path)}</div>`)
}

export function publicPagesPlugin(): Plugin {
  return {
    name: 'ofertech-public-pages',
    apply: 'build',
    async writeBundle({ dir }) {
      if (!dir) return
      const template = await readFile(join(dir, 'index.html'), 'utf8')
      const publicDir = join(dir, 'seo')
      await mkdir(publicDir, { recursive: true })
      await Promise.all([
        writeFile(join(dir, 'index.html'), renderPage(template, '/')),
        writeFile(join(dir, 'app.html'), renderPage(template, '/app.html')),
        ...Object.keys({ ...publicPages, ...preliminaryDescriptions })
          .filter(path => path !== '/')
          .map(path => writeFile(join(publicDir, `${path.slice(1)}.html`), renderPage(template, path))),
      ])
    },
  }
}
