# Moodboard — Personal Knowledge & Action Vault

**Discover → Capture → Organize → Learn → Execute**

Moodboard is a responsive personal knowledge management and action-tracking web application built with Next.js 16 App Router, TypeScript, Tailwind CSS v4, Prisma 7, Better Auth, TanStack Query, and Neon Serverless PostgreSQL. Save **Reels & Videos**, **Social Posts**, and **Reading Material** across customizable **Sources** and **Collections**, write Markdown notes, pin key items inside collections, and convert inspiration into prioritized tasks.

## Features

- **Private Authenticated Vault**: Email-and-password authentication powered by **Better Auth** with database-backed sessions, HTTP-only cookies, verified route protection via Next.js 16 `src/proxy.ts`, and strict `user_id` data isolation across all queries and server actions.
- **Quick Capture & Auto Metadata**: Paste any link to automatically normalize tracking parameters, detect category (**Reels & Video**, **Posts**, **Reading**) and matching **Source**, and auto-fetch page Title, Description, and Thumbnail URL via SSRF-safe `POST /api/links/metadata` (oEmbed + OpenGraph/HTML metadata), with inline `New source` and `New collection` creation right inside the modal.
- **Customizable Sources**: Eight default sources seeded on sign-up (_Instagram_, _YouTube_, _TikTok_, _X / Twitter_, _LinkedIn_, _Medium_, _Substack_, _Web Article_), plus full add, edit, icon/color customization, official domain matching, and delete management in **Settings** (`/settings`).
- **Collections & Pinning**: Eight generalized starter collections seeded on sign-up (_Ideas & Inspiration_, _Tech & Tools_, _Learning & Guides_, _Career & Work_, _Health & Fitness_, _Travel & Places_, _Watch & Read Later_, _Uncategorized_), custom icons & color accents, per-format breakdown metrics on every card, **Pin in collection** support so key links stay pinned at the top of a collection, and safe collection deletion (moves items to _Uncategorized_ in a transaction).
- **Library & Markdown Notes**: Grid and List views, Favorites, Collection Pinning, tag chips, and a clean Write/Preview Markdown editor for key takeaways and context.
- **Actionable Task Manager**: Convert any saved link into tasks (or create standalone tasks and inline `New link` items directly from task creation), track progress across **Todo / In Progress / Done** via drag-and-drop Kanban or List view, and filter by status, priority, due date, collection, or source.
- **Actionable Dashboard**: Instant global search across links and tasks, KPI metrics (`Saved Links`, `Favorites`, `Collections`, `Open Tasks` with overdue/due-soon indicators), **Recent Links**, **Action Queue**, **Library Breakdown** (category proportions + top sources), and **Active Collections** overview.
- **Responsive Mobile & Desktop Shell**: Collapsible desktop sidebar, viewport-locked mobile layout with a fixed bottom navigation bar, full-screen mobile drawer, light/dark themes, and scrollbar-free scrollable views.

## Tech Stack

- **Framework**: Next.js `16.5.0` (App Router, Turbopack, `cacheComponents: true`, `src/proxy.ts`)
- **Frontend**: React `19`, TypeScript (strict mode), Tailwind CSS v4, Radix UI primitives, TanStack React Query, Lucide React, Sonner, next-themes
- **Database & ORM**: Neon Serverless PostgreSQL (`@neondatabase/serverless`) with Prisma `7.10.1` (`@prisma/adapter-neon`)
- **Authentication**: Better Auth (`better-auth`, `@better-auth/prisma-adapter`)
- **Validation & Testing**: Zod, React Hook Form, date-fns, Vitest, React Testing Library

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Neon PostgreSQL connection string and a random session secret:

```bash
cp .env.example .env.local
```

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST.neon.tech/moodboard?sslmode=require"
BETTER_AUTH_SECRET="replace-with-a-64-character-random-hex-secret-for-production"
BETTER_AUTH_URL="http://localhost:3000"
```

Generate a strong `BETTER_AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Sync & Seed the Database

Generate Prisma Client, push [prisma/schema.prisma](prisma/schema.prisma) to Neon PostgreSQL, and optionally seed defaults for existing users:

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

Or create/apply versioned Prisma migrations in `prisma/migrations/`:

```bash
npm run db:migrate
```

### 4. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and create an account on `/register`. Default collections and sources are seeded automatically at sign-up.

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Generate Prisma Client and build for production
- `npm run start` — Start the production server
- `npm run format` / `npm run format:check` — Format or check code style with Prettier
- `npm run type-check` — Run TypeScript compiler check (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm test` — Run all Vitest unit and integration tests (`tests/unit`, `tests/integration`)
- `npm run test:unit` / `npm run test:integration` — Run unit or integration suites separately
- `npm run db:generate` — Generate Prisma Client into `src/generated/prisma`
- `npm run db:push` — Push `prisma/schema.prisma` directly to Neon PostgreSQL
- `npm run db:migrate` — Create and apply Prisma migrations in `prisma/migrations/`
- `npm run db:seed` — Seed default collections and sources (`prisma/seed.ts`)
- `npm run db:studio` — Open Prisma Studio

For codebase architecture and contributor conventions, see [AGENTS.md](AGENTS.md).
