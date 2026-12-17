import type { Metadata } from 'next'
import { ReactNode } from 'react'
import '@/styles/globals.css'

export const metadata: Metadata = {
  title: 'A4 Club - Biblioteca Premium de Arquivos',
  description: 'Acesso ilimitado a arquivos criativos: kits, fontes, mockups e muito mais.',
  viewport: 'width=device-width, initial-scale=1',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
      </head>
      <body className="bg-bg text-text">
        {children}
      </body>
    </html>
  )
}
