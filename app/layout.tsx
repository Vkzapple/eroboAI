import './globals.css'
import { cookies } from 'next/headers'
import { origin, developer } from './site'
export const metadata = {
  icons: { icon: '/erobo.jpg', apple: '/erobo.jpg' },
  metadataBase: new URL(origin),
  authors: [developer],
  creator: developer.name,
}
const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'EROBO',
  alternateName: 'E-Research of Budi Utomo',
  url: origin,
  inLanguage: ['en', 'id'],
  creator: { '@type': 'Person', ...developer },
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get('erobo-lang')?.value === 'id' ? 'id' : 'en'
  return (
    <html lang={lang}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }}
        />
        {children}
      </body>
    </html>
  )
}
