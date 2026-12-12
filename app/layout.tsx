import type { Metadata } from 'next'
import './globals.css'
import './studio-theme.css'

export const metadata: Metadata = {
  title: 'ComercialAI',
  icons: { icon: 'data:,' },
  description: 'Crie experiências comerciais premium para seus clientes',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var t = localStorage.getItem('comercialai-theme');
                if (t) document.documentElement.setAttribute('data-theme', t);
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  )
}
