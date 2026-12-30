# Koma

**Live Demo:** [https://koma-list.vercel.app/](https://koma-list.vercel.app/)

**Koma** é um estúdio web *full-stack* widescreen para acompanhamento visual unificado de **filmes**, **séries de TV** e **anime** numa única biblioteca editorial — com dados do **TMDB**, atualizações otimistas serializadas, *virtual scrolling* poster-first (2:3), tema escuro **Velvet Cinema**, idioma instantâneo **PT / EN**, amigos com mensagens privadas e perfis públicos partilháveis com estatísticas agregadas em SQL e cartões OpenGraph dinâmicos.

---

## Funcionalidades Principais

- **Catálogo Unificado (TMDB, MangaUpdates, Open Library, IGDB):** Pesquisa feita só no servidor, com normalização num contrato único (`UnifiedMediaItem`). Um anime é uma série de animação japonesa do TMDB, com as suas temporadas; os filmes de anime são filmes. Os mangas vêm do MangaUpdates (`src/lib/adapters/mangaupdates.adapter.ts`).
- **Cache Relacional Seletiva (`media_items`):** Persistência em PostgreSQL apenas das obras adicionadas pelos utilizadores, com título, capa, ano e total de episódios obtidos pelo servidor no catálogo de origem (nunca enviados pelo cliente) e chave composta `(source, external_id, type)`.
- **Tracking Instantâneo e Sem Race Conditions:** Fila sequencial de mutações otimistas por entrada (`PATCH /api/entries/[id]`) apoiada no último estado confirmado pelo servidor, com transição automática para `completed` ao atingir o último episódio e rollback seguro em caso de falha. No modal, escolher «Concluído» preenche todas as temporadas, e voltar atrás repõe o progresso anterior.
- **Modal de Detalhe, Notas e Reviews:** Edição acessível de estado, progresso por episódio, classificação `1–10` e críticas/apontamentos até 2000 caracteres.
- **Temporadas de Séries de TV (TMDB):** No `EntryDetailModal`, o progresso de uma série TMDB é apresentado e editado por **temporada e episódio**, mantendo-se guardado como um único contador cumulativo (sem alterações ao esquema). Os dados vêm de `GET /api/media/tv-seasons/[externalId]` (validação Zod do ID numérico, *rate limit* por IP, cache `'use cache'` de dias e `Cache-Control` público longo); se o TMDB não responder, a rota devolve uma lista vazia com `no-store` e o modal mantém o controlo de episódios simples. Numa série abandonada, o que foi visto fica a verde e o que ficou por ver a laranja.
- **Identidade Visual "Velvet Cinema" & Marca Koma (apenas tema escuro):** Sistema de tokens semânticos CSS em Tailwind v4 com tema escuro *Velvet Cinema* (`#080705`, `#40434E`, carmesim/vinho `#912F40` / `#702632`, `#FFFFFA` e dourado `#EAB34B`), animações cinematográficas com `framer-motion`, logótipo SVG personalizado (`KomaLogo`), tipografia `Bricolage Grotesque` + `Geist` e script anti-FOUC no `<head>`.
- **Vitrine Cinematográfica & Hero Rotativo de 5 Tendências (TMDB):** Serviço server-side `src/lib/showcase/showcase-media.ts` com `'use cache'`: `getShowcaseMedia()` (`cacheLife('days')`) carrega capas e *backdrops* oficiais da vitrine e do painel de autenticação, enquanto `getHeroShowcasePool()` (`cacheLife('hours')`) compõe um pool curado de filmes, séries e anime em tendência (validação Zod e allowlist `image.tmdb.org`), alimentando o Hero Stage rotativo de 5 destaques (rotação por lote ao recarregar, a cada 5 minutos ou manualmente via `↻`) com fallback automático para os SVGs/gradientes *Velvet Cinema*. Cada destaque traz sinopse em PT e EN e acompanha o idioma selecionado.
- **Secções e Livros (Open Library):** Abas *Entretenimento*, *Jogos* e *Livros* por baixo do menu. `/jogos` mostra jogos em caixas que abrem em 3D, com folheto e disco; o disco abre o trailer e as imagens. Guardar livros, mangas (MangaUpdates) e jogos na biblioteca precisa das migrações `0010`, `0011` e `0012` na base de dados e desliga-se com `NEXT_PUBLIC_BOOKS_IN_LIBRARY` ou `NEXT_PUBLIC_GAMES_IN_LIBRARY` a `false`. Os dados vêm da IGDB, que cobre todas as plataformas e precisa de `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` (`src/lib/games/igdb.ts`); a Steam junta os resumos em português e os trailers dos jogos que lá existem. `npx tsx scripts/convert-steam-games.ts` passa para a IGDB os jogos guardados quando o catálogo era só a Steam: sem `--apply` apenas mostra o que faria. `/livros` mostra até 20 lançamentos recentes num carrossel e uma estante com os livros em destaque, de todos os géneros. Os dados vêm da API pública do Open Library (sem chave), com `'use cache'` e renovação de hora a hora (`src/lib/books/featured-books.ts`). As cores de cada lombada são calculadas no browser a partir da capa e cada livro abre em 3D com resumo, páginas e género.
- **Interface Bilingue Instantânea (`PT | EN`):** Dicionários tipados estritos (`src/lib/i18n/`) com troca em tempo real em toda a aplicação mantendo URLs limpas (`/`, `/library`, `/u/[username]`) e paridade de chaves validada por testes unitários. As sinopses seguem o idioma ativo: em PT usam a tradução do TMDB (pt-PT, com recurso a pt-BR) (`src/lib/media/portuguese-synopsis.ts`). Se uma ficha não tiver tradução, mostra o texto inglês com a indicação correspondente.
- **Estúdio Widescreen Poster-First, `<AccountMenu />` Global & Virtual Scrolling:** Workspace `/library` com barra lateral (*rail*) em desktop, barra de navegação inferior (*mobile bottom nav*) em ecrãs pequenos, menu global `<AccountMenu />` unificado em `/`, `/library`, `/messages` e `/u/[username]` (atalhos para Biblioteca, Perfil Público, Mensagens, Amigos, cópia de link, Definições e Terminar Sessão), cartões *poster-first* limpos (2:3) e alternador de vista **Galeria (até 7 colunas)** e **Compacto (até 4 colunas)** via `@tanstack/react-virtual` + `ResizeObserver`.
- **Spotlight `⌘K` com Recomendações Rotativas, Filtragem & Nota Média em Tempo Real na `/library`:** Pesquisa global em modal Spotlight (`⌘K` / `Ctrl+K`) que, no estado vazio, apresenta lotes rotativos de 6 tendências em cache (`getSpotlightRecommendations()` sobre `getHeroShowcasePool()`) filtráveis por formato e com botão de atualização; contadores reais por estado, formato e nota média (`scoreSum` / `ratedCount`) calculados em PostgreSQL com atualização otimista instantânea e rollback seguro, atalho `/` para filtro local, pedidos canceláveis (`AbortController`) em `GET /api/entries` e paginação determinística por cursor. Com a biblioteca vazia, sugere 7 títulos populares que se abrem ou adicionam com um clique e mudam a cada reload.
- **Pesquisa e Fichas na Landing Page:** Barra de pesquisa no menu da página inicial (`Ctrl+K` / `⌘K`), consultável sem conta, para filmes, séries e anime: ano, duração, sinopse, géneros, nota, trailer (YouTube, carregado só ao reproduzir), elenco ou personagens com vozes e galeria de imagens. Com sessão iniciada, a ficha permite adicionar a obra à biblioteca ou removê-la (com confirmação se já tiver nota, crítica ou progresso); não permite avaliar. As capas da Biblioteca Unificada abrem a mesma ficha. Antes de escrever mostra 6 recomendados (filmes, séries e anime), de um conjunto de até 30 tendências, que mudam a cada reload. A secção «Como funciona» explica o site em seis passos, com pequenas demonstrações animadas (adicionar um título, dar nota e tornar o perfil privado).
- **Amigos (`/library?friends=1`):** Pedidos de amizade a partir do perfil, com aceitar, recusar, cancelar e remover numa lista própria da biblioteca.
- **Mensagens Privadas (`/messages`):** Conversas de texto entre amigos (até 1000 caracteres por mensagem), com mensagens por ler e opção de limpar a conversa só para quem a limpa. A seta, ou um clique fora da caixa, volta à página anterior. As mensagens novas chegam por *polling*, que abranda sem atividade.
- **Avisos no Menu da Conta (`GET /api/notifications`):** Contador com as mensagens por ler e os pedidos de amizade por responder, verificado a cada minuto enquanto o separador está visível.
- **Centro de Definições em 3 Abas (Perfil, Segurança & Portabilidade de Dados):**
  - **Perfil (`PATCH /api/profile`):** Edição de nome, foto de perfil, foto de capa (JPG/PNG do dispositivo, reduzidas a JPEG no browser e guardadas em PostgreSQL, ou 8 imagens prontas de cada em `public/`; contas sem foto do Google ou do Discord começam com uma imagem aleatória) e biografia curta (`bio` até 160 caracteres) com pré-visualização ao vivo e zero exposição de `email`.
  - **Username e privacidade:** `@username` alterável uma vez a cada 30 dias; com «Perfil privado» só os amigos veem a biblioteca, notas, críticas e estatísticas (`403` em `GET /api/users/[username]`).
  - **Bloquear e denunciar:** No perfil ou na conversa, o menu «⋯» permite denunciar (com motivo) ou bloquear. Um bloqueio termina a amizade, esconde os dois na pesquisa e impede a pessoa bloqueada de ver o perfil e de enviar pedidos ou mensagens. As denúncias e as mensagens de `/support` ficam na base de dados e seguem por email.
  - **Segurança:** Alteração de palavra-passe (com revogação automática de outras sessões) e **Eliminação Definitiva de Conta** protegida por confirmação de palavra-passe — ou, em contas só com **Google** ou **Discord** (sem palavra-passe local), cartão informativo dedicado e confirmação explícita por `@username`.
  - **Dados & Exportação (`GET /api/entries/export`):** Download direto em **JSON** e **CSV RFC 4180 (UTF-8 BOM)** com neutralização de *CSV Formula Injection* (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Ciclo Completo de Autenticação & Proteção de Produção:** Entrada com **Google** ou **Discord** (OAuth, só com email confirmado) e geração automática de `username` único a partir do nome; email e palavra-passe só quando há SMTP configurado (ou em desenvolvimento) e *account linking* seguro para emails correspondentes; recuperação de palavra-passe (`/forgot-password` e `/reset-password`) e confirmação de email no registo, com envio por **SMTP** (Gmail gratuito, sem dependências nem domínio próprio; opcional), input com botão Mostrar/Ocultar e medidor de força de 4 segmentos, **Cloudflare Turnstile CAPTCHA** opcional (tema escuro, adaptado a PT/EN), *sliding-window rate limiting* por rota/IP/utilizador (`429 TOO_MANY_REQUESTS`), *security headers* HTTP globais e *health check* (`GET /api/health`).
- **Perfis Públicos (`/u/[username]`) com Bio & Favoritos:** Cabeçalho editorial com biografia, fotografia que se amplia com um clique, faixa **Os favoritos** com os títulos que o utilizador marcou com a estrela na biblioteca (pela ordem em que os escolheu), KPIs SQL, histograma `1–10`, guarda de concorrência em paginação (`AbortController`), favicon (`src/app/icon.tsx`), Apple Touch Icon (`src/app/apple-icon.tsx`), cartões OpenGraph `1200x630`, `robots.txt`, `sitemap.xml` e páginas legais bilingues (`/privacy` e `/terms`).

---

## Stack Tecnológica

| Camada | Tecnologia |
| --- | --- |
| **Framework** | Next.js `16.5` (App Router, `cacheComponents: true`, `partialPrefetching: true`), React `19.3` |
| **Linguagem & Validação** | TypeScript (`strict: true`), Zod `v4` |
| **Estilização & UI** | Tailwind CSS `4` (Dark *Velvet Cinema*), `framer-motion`, `Bricolage Grotesque` + `Geist`, `@tanstack/react-virtual`, `next/og` (`ImageResponse`) |
| **Internacionalização** | Sistema `PT / EN` tipado estrito (`PreferencesProvider` + `useI18n` hydration-safe) |
| **Base de Dados & ORM** | PostgreSQL (compatível com Neon / Supabase), Drizzle ORM + `drizzle-kit`, `postgres.js` |
| **Autenticação & Segurança** | Better Auth (Google e Discord OAuth com account linking, email/password com SMTP, reset/change password, delete account), Rate Limiter *sliding-window*, Cloudflare Turnstile opcional, email por SMTP opcional |
| **Testes** | Vitest (testes unitários determinísticos de adaptadores, vitrine, geração de `username`, segurança, email, exportação, validações, serviços, i18n e rotas) |

---

## Arquitetura e Decisões Técnicas

1. **Adapter Pattern Backend-Only (`src/lib/adapters/`):** As chaves do TMDB nunca saem do servidor. `unifiedSearch` executa `Promise.allSettled` com degradação graciosa se um dos fornecedores externos falhar.
2. **Next.js 16 Cache Components & Partial Prerendering:** Nenhuma rota usa `dynamic = 'force-dynamic'`. Dados públicos estáveis (capas oficiais da vitrine em `getShowcaseMedia()` com `cacheLife('days')`, pool rotativo de tendências em `getHeroShowcasePool()` com `cacheLife('hours')` e `sitemap.ts` com `cacheLife('max')`) usam `'use cache'`, enquanto todo o acesso a dados de *request* (`headers()`, sessão e parâmetros dinâmicos) é isolado dentro de limites `<Suspense>`, permitindo pré-renderizar *shells* estáticos imediatos.
3. **Agregações 100% em PostgreSQL (`src/lib/users/profile.service.ts`):** Os indicadores do perfil público (`COUNT`, `SUM(progress)`, `ROUND(AVG(score), 2)`, distribuições por `status`, `type` e `score`) são calculados em 4 queries SQL paralelas via Drizzle, sem carregar coleções inteiras em memória Node.js.
4. **Segurança Anti-IDOR & Privacidade:** Todas as mutações de `/api/entries/[id]` filtram simultaneamente por `and(eq(id, entryId), eq(userId, session.user.id))`, e o perfil público projeta estritamente `{ id, name, username, avatarUrl, coverUrl, coverPosition, bio, isPrivate, createdAt }` sobre o índice funcional `lower(username)`.

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/[...all]/      # Better Auth handlers + rate limit & Turnstile guard
│   │   ├── entries/            # GET/POST /api/entries, PATCH/DELETE /api/entries/[id], GET /api/entries/lookup & export, DELETE /api/entries/all
│   │   ├── friends/            # GET /api/friends, POST/DELETE /api/friends/[username] (pedir/aceitar e remover)
│   │   ├── blocks/             # POST/DELETE /api/blocks/[username] (bloquear e desbloquear)
│   │   ├── reports/            # POST /api/reports/[username] (denunciar)
│   │   ├── support/            # POST /api/support (contacto, sem conta)
│   │   ├── health/             # GET /api/health (SELECT 1 + latência PostgreSQL)
│   │   ├── messages/           # GET /api/messages (conversas), GET/POST/PATCH/DELETE /api/messages/[username] (ler, enviar, marcar como lidas, limpar)
│   │   ├── notifications/      # GET /api/notifications (mensagens por ler e pedidos de amizade)
│   │   ├── media/tv-seasons/   # GET /api/media/tv-seasons/[externalId] (temporadas TMDB em cache)
│   │   ├── media/details/      # GET /api/media/details/[type]/[externalId] (ficha completa em cache)
│   │   ├── profile/            # PATCH /api/profile (nome, imagens prontas e bio até 160 chars), PUT /api/profile/images/[kind] (foto ou capa)
│   │   ├── images/[id]/        # GET /api/images/[id] (fotos carregadas pelos utilizadores)
│   │   ├── search/             # GET /api/search (TMDB, MangaUpdates e Open Library com rate limit)
│   │   ├── users/              # GET /api/users?q= (pesquisa de utilizadores por nome ou @username)
│   │   └── users/[username]/   # GET /api/users/[username] (perfil, stats, favoritos e entradas)
│   ├── error.tsx & not-found.tsx # Páginas globais editoriais + PT/EN
│   ├── forgot-password/        # Pedido seguro de recuperação de palavra-passe
│   ├── reset-password/         # Redefinição de palavra-passe com Suspense + validação de token
│   ├── privacy/ & terms/       # Páginas legais bilingues PT/EN com privacidade, regras, fontes e remoção de conteúdo
│   ├── robots.ts & sitemap.ts  # Metadados SEO estáticos para crawlers
│   ├── icon.tsx & apple-icon.tsx # Favicon 64x64 e Apple Touch Icon 180x180 da marca Koma via next/og
│   ├── opengraph-image.tsx     # Cartão OpenGraph 1200x630 da página inicial
│   ├── library/                # Estúdio autenticado widescreen (rail desktop, bottom nav mobile, Ctrl+K, 3 abas)
│   ├── login/ & register/      # Autenticação split-screen com Google e Discord, capas reais, toggle de password e Turnstile
│   ├── messages/               # Conversas privadas entre amigos
│   ├── support/                # Contacto de suporte, sem conta
│   └── u/[username]/           # Perfil público com bio, favoritos, not-found.tsx & opengraph-image.tsx
├── components/
│   ├── auth/                   # AuthVisualPanel, SocialAuthButtons (Google e Discord), PasswordInput, TurnstileWidget e formulários split-screen
│   ├── home/                   # LandingView cinematográfica (Hero rotativo de 5 tendências, pesquisa, capas com ficha, «Como funciona» e rodapé legal)
│   ├── legal/                  # LegalDocumentView bilingue para Privacidade e Termos
│   ├── library/                # Workspace (rail + mobile bottom nav), Spotlight ⌘K com recomendações rotativas, amigos, cartões e modais animados
│   ├── messages/               # Lista de conversas, conversa aberta e polling
│   ├── profile/                # Header com bio, ProfileHighlightsStrip (favoritos), Stats e biblioteca pública
│   ├── providers/              # PreferencesProvider (idioma PT/EN hydration-safe)
│   ├── support/                # Formulário de suporte
│   └── shared/                 # AccountMenu, avisos, KomaLogo (SVG + wordmark), motion-primitives (framer-motion), VirtualizedMediaGrid & LocaleControls
├── db/                         # Cliente postgres.js pooled, schema Drizzle e migrações SQL incrementais
├── lib/                        # Adaptadores, showcase cacheado (TMDB), auth + username, segurança, email, serviços e Zod v4
│   ├── media/                  # Fichas completas, sinopses em português e temporadas/episódios (em cache)
│   └── users/                  # Perfis, amigos, mensagens, bloqueios e imagens de perfil
└── types/                      # Contratos TypeScript partilhados (DTOs e erros de API)
```

---

## Variáveis de Ambiente

Copia `.env.example` para `.env` e preenche os valores:

```dotenv
# String de ligação PostgreSQL (local, Neon ou Supabase)
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"

# Credenciais TMDB (define pelo menos uma: Read Access Token v4 recomendado ou API Key v3)
TMDB_READ_ACCESS_TOKEN=""
TMDB_API_KEY=""

# URL base da aplicação (usado em metadados OpenGraph e Better Auth)
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Segredo criptográfico Better Auth (mín. 32 caracteres aleatórios)
BETTER_AUTH_SECRET="change-me-to-a-long-random-secret"
BETTER_AUTH_URL="http://localhost:3000"

# Opcionais de Produção v2.0 (degradação graciosa automática se omitidos)
# Opcional — email por SMTP (no Gmail, com uma palavra-passe de aplicação).
# Em produção, ativa as contas com email e palavra-passe e envia por email as
# denúncias e o suporte. Antes de o ligar, atualiza a política de privacidade.
SMTP_USER=""
SMTP_PASSWORD=""
# Opcional: destino das denúncias e do suporte (por omissão, SMTP_USER)
SUPPORT_EMAIL=""
# Opcional: outro fornecedor (por omissão, smtp.gmail.com e 465)
SMTP_HOST=""
SMTP_PORT=""
NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
TURNSTILE_SECRET_KEY=""

# Entrar com Google e Discord: cada botão só aparece com os dois valores.
# Endereços de retorno: <site>/api/auth/callback/google e .../callback/discord
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
DISCORD_CLIENT_ID=""
DISCORD_CLIENT_SECRET=""
```

> A API do **MangaUpdates** é pública e não requer chave. Quem guardou títulos quando vinham do AniList passa-os com `npx tsx scripts/convert-anilist-titles.ts`. Em produção, é preciso pelo menos uma forma de entrar: **Google**, **Discord** ou **SMTP** (email e palavra-passe). Em desenvolvimento, o formulário de email e palavra-passe está sempre disponível e os emails são registados na consola. O **Cloudflare Turnstile** é opcional. Utilizadores novos recebem um `username` único gerado a partir do nome, e quem entra com Google e Discord com o mesmo email confirmado fica com uma só conta (*account linking*).

---

## Setup Local Passo a Passo

1. **Instalar dependências:**

   ```bash
   npm install
   ```

2. **Configurar variáveis de ambiente:**

   ```bash
   cp .env.example .env
   ```

3. **Aplicar migrações PostgreSQL com Drizzle:**

   ```bash
   npm run db:migrate
   ```

4. **Iniciar servidor de desenvolvimento:**

   ```bash
   npm run dev
   ```

   Abre `http://localhost:3000` no navegador.

---

## Scripts Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento Next.js (Turbopack) |
| `npm run build` | Compila a aplicação para produção com validação de tipos e Cache Components |
| `npm run start` | Inicia o servidor de produção |
| `npm run lint` | Executa o ESLint sobre o projeto |
| `npm test` | Executa a suite de testes unitários com Vitest |
| `npx tsc --noEmit` | Verificação estrita de tipos TypeScript |
| `npm run db:generate` | Gera novas migrações SQL a partir de `src/db/schema.ts` |
| `npm run db:migrate` | Aplica as migrações pendentes na base de dados PostgreSQL |
| `npm run db:studio` | Abre o Drizzle Studio para inspeção visual da base de dados |
