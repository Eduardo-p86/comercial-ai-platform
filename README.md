This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Estúdio de templates comerciais

Em `/estudio`, selecione um modelo, abra a demonstração em desktop ou celular e use **Usar template** para criar o site no portfólio. O formulário de personalização aceita produtos, preços em reais, equipe, imagens e o número de WhatsApp do estabelecimento. A demonstração exibe uma mensagem de exemplo. Nos 13 templates de campanha, a rolagem ou o controle **Detalhe** passa da imagem de abertura para a inspeção do produto. A preferência por movimento reduzido usa um enquadramento estático. O HTML exportado inclui o modelo 3D, as imagens de campanha do template e a imagem de reserva. Fotografias externas e fontes dependem de conexão.

O catálogo e os modos de pedido, consulta, agendamento e briefing estão em `lib/site-commerce.ts`. O formulário prepara o texto em `public/site-commerce.js` e abre uma conversa via `wa.me`. A equipe confirma o pedido ou a reserva. Para usar uma agenda, estoque ou pagamento externo, conecte o provedor em uma rota de servidor, mantenha as credenciais no servidor e só apresente disponibilidade ou confirmação após a resposta do provedor.
