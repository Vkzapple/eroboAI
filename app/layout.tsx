import './globals.css'
import { cookies } from 'next/headers'
export const metadata = { title: 'EROBO · E-Research of Budi Utomo' }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get('erobo-lang')?.value === 'en' ? 'en' : 'id'
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  )
}
