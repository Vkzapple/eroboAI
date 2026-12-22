import { origin } from './site'
export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/papers' },
    sitemap: origin + '/sitemap.xml',
  }
}
