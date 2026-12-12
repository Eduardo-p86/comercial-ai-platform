import { redirect } from 'next/navigation'

// A página inicial abre direto na busca de clientes (Google Places).
// A vitrine 3D fica em /estudio.
export default function Home() {
  redirect('/app/buscar')
}
