# ComercialAI Platform

Uma plataforma completa de inteligência comercial, busca e automação para negócios locais.

## Funcionalidades
- **Radar de Oportunidades**: Busca estabelecimentos reais com sinais de oportunidade (sem site, avaliações baixas, etc.) via Google Places.
- **Estúdio de Templates Premium**: Experiências comerciais imersivas em 3D, com scroll storytelling e tipografia editorial.
- **Automação Comercial**: Integração com WhatsApp para agendamentos, pedidos e briefing automático.

## Como usar
1. Clone o repositório.
2. Instale as dependências: `npm install`.
3. Configure as variáveis de ambiente em `.env.local`:
   - `GOOGLE_AI_KEY`
   - `GOOGLE_PLACES_API_KEY`
   - `SERPER_API_KEY`
4. Inicie o servidor: `npm run dev`.

## Arquitetura
O projeto utiliza Next.js, Three.js para o estúdio 3D, e integrações com Google AI e WhatsApp (via Baileys).
