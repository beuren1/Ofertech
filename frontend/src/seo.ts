export const siteOrigin = 'https://www.ofertech.com.br'
export const socialImagePath = '/promotion-examples/01_supermercado_alimentos.jpg'
export const socialImageAlt = 'Exemplo de arte de ofertas de supermercado criada na Ofertech'

type PublicPage = { heading: string; title: string; description: string }

export const publicPages: Record<string, PublicPage> = {
  '/': {
    heading: 'Sua oferta merece destaque.',
    title: 'Gerador de promoções para lojas',
    description: 'Crie banners promocionais, encartes, cartazes, etiquetas e stories para sua loja. Publique cardápios e divulgue ofertas na TV com a Ofertech.',
  },
  '/generator': {
    heading: 'Criar banner promocional',
    title: 'Criar banner promocional online',
    description: 'Monte banners de ofertas com fotos, preços e descontos. Personalize as cores e a identidade da sua loja e confira a arte no editor.',
  },
  '/bulk': {
    heading: 'Criar ofertas em massa',
    title: 'Criar ofertas em massa a partir de CSV',
    description: 'Importe uma lista de produtos em CSV, crie uma arte para cada oferta e baixe as peças promocionais em um arquivo ZIP.',
  },
  '/flyers': {
    heading: 'Criar encarte de supermercado',
    title: 'Criar encarte de supermercado online',
    description: 'Monte encartes de ofertas com vários produtos, organize por categorias, personalize os fundos e exporte em PDF ou PNG.',
  },
  '/print': {
    heading: 'Criar cartaz de ofertas',
    title: 'Criar cartaz de ofertas para impressão',
    description: 'Crie cartazes promocionais em A3, A4 ou A5 com a identidade da sua loja e prepare a arte para impressão em tamanho real.',
  },
  '/labels': {
    heading: 'Criar etiquetas de preços',
    title: 'Criar etiquetas de preços para lojas',
    description: 'Monte folhas A4 com etiquetas personalizadas e preços por unidade, quilo ou litro. Inclua código de barras EAN-13 ou QR Code.',
  },
  '/stories': {
    heading: 'Criar stories de promoções',
    title: 'Criar stories de promoções para sua loja',
    description: 'Crie artes verticais no formato 1080 × 1920 para divulgar ofertas no Instagram, Facebook ou WhatsApp.',
  },
  '/menus': {
    heading: 'Criar cardápio digital ou impresso',
    title: 'Criar cardápio digital com QR Code',
    description: 'Organize pratos, bebidas e combos, personalize o cardápio e publique um link com QR Code ou prepare sua versão para imprimir.',
  },
  '/videos': {
    heading: 'Criar vídeos promocionais',
    title: 'Criar vídeos promocionais para lojas',
    description: 'Combine produtos em um vídeo de ofertas, ajuste o tempo de cada cena e confira a reprodução em loop para a TV da sua loja.',
  },
  '/tv': {
    heading: 'TV de ofertas',
    title: 'TV de ofertas para lojas e supermercados',
    description: 'Monte playlists de promoções, crie um link para cada TV e atualize as ofertas pelo painel enquanto as telas reproduzem em loop.',
  },
  '/templates': {
    heading: 'Modelos de artes promocionais',
    title: 'Modelos de artes promocionais para lojas',
    description: 'Explore exemplos de banners, encartes, cartazes e criações em massa para supermercados, farmácias, lojas de moda e eletrônicos.',
  },
  '/plans': {
    heading: 'Planos e créditos',
    title: 'Planos e créditos',
    description: 'Compare os planos Grátis, Pro e Business da Ofertech e confira os créditos e formatos disponíveis para criar materiais promocionais.',
  },
}

const otherPages: Record<string, string> = {
  '/login': 'Entrar',
  '/register': 'Criar conta',
  '/forgot-password': 'Recuperar senha',
  '/reset-password': 'Criar nova senha',
  '/admin-dashboard': 'Administração comercial',
  '/dashboard': 'Visão geral',
  '/history': 'Histórico',
  '/settings': 'Configurações',
  '/store': 'Minha loja',
  '/termos': 'Termos de Uso',
  '/privacidade': 'Política de Privacidade',
  '/cancelamentos': 'Cancelamentos e reembolsos',
  '/ajuda': 'Central de Ajuda',
  '/excluir-conta': 'Exclusão de conta e dados',
}

export const preliminaryDescriptions: Record<string, string> = {
  '/termos': 'Consulte a versão preliminar dos termos de uso, incluindo conta, pagamentos e materiais compartilhados.',
  '/privacidade': 'Leia a versão preliminar da política de privacidade e saiba quais dados a Ofertech trata para prestar o serviço.',
  '/cancelamentos': 'Consulte as orientações preliminares sobre cancelamentos, cobranças Pix e solicitações de reembolso.',
  '/ajuda': 'Veja como começar a criar artes, consultar créditos e acompanhar pedidos na Ofertech.',
  '/excluir-conta': 'Consulte as orientações preliminares para solicitar a exclusão da conta ou de dados na Ofertech.',
}

export function pageSeo(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const page = publicPages[path]
  const menu = path.startsWith('/cardapio/')
  const player = path.startsWith('/tv/player/')
  const checkout = path.startsWith('/plans/pix/')
  const heading = page?.heading ?? otherPages[path] ?? (menu ? 'Cardápio' : player ? 'TV de ofertas' : checkout ? 'Pagamento Pix' : 'Ofertech')
  return {
    title: page ? `${page.title} | Ofertech` : heading === 'Ofertech' ? heading : `${heading} | Ofertech`,
    description: page?.description ?? preliminaryDescriptions[path],
    canonical: page ? siteOrigin + path : undefined,
    robots: page ? 'index, follow' : 'noindex, nofollow',
    referrer: menu || player || path === '/reset-password' ? 'no-referrer' : 'strict-origin-when-cross-origin',
    structuredData: path === '/' ? structuredData : undefined,
  }
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': siteOrigin + '/#organization', name: 'Ofertech', url: siteOrigin + '/', logo: siteOrigin + '/ofertech.svg' },
    { '@type': 'WebSite', '@id': siteOrigin + '/#website', name: 'Ofertech', url: siteOrigin + '/', inLanguage: 'pt-BR', publisher: { '@id': siteOrigin + '/#organization' } },
    {
      '@type': 'SoftwareApplication',
      '@id': siteOrigin + '/#software',
      name: 'Ofertech',
      url: siteOrigin + '/',
      description: publicPages['/'].description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'pt-BR',
      publisher: { '@id': siteOrigin + '/#organization' },
    },
  ],
}

export function seoMeta(seo: ReturnType<typeof pageSeo>) {
  const indexed = Boolean(seo.canonical)
  return [
    ['name', 'description', seo.description],
    ['name', 'robots', seo.robots],
    ['name', 'referrer', seo.referrer],
    ['property', 'og:site_name', indexed ? 'Ofertech' : undefined],
    ['property', 'og:type', indexed ? 'website' : undefined],
    ['property', 'og:locale', indexed ? 'pt_BR' : undefined],
    ['property', 'og:title', indexed ? seo.title : undefined],
    ['property', 'og:description', indexed ? seo.description : undefined],
    ['property', 'og:url', seo.canonical],
    ['property', 'og:image', indexed ? siteOrigin + socialImagePath : undefined],
    ['property', 'og:image:width', indexed ? '1100' : undefined],
    ['property', 'og:image:height', indexed ? '733' : undefined],
    ['property', 'og:image:alt', indexed ? socialImageAlt : undefined],
    ['name', 'twitter:card', indexed ? 'summary_large_image' : undefined],
    ['name', 'twitter:title', indexed ? seo.title : undefined],
    ['name', 'twitter:description', indexed ? seo.description : undefined],
    ['name', 'twitter:image', indexed ? siteOrigin + socialImagePath : undefined],
    ['name', 'twitter:image:alt', indexed ? socialImageAlt : undefined],
  ] as const
}
