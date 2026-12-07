<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Overview (`Moodboard`)

Moodboard is a personal knowledge and action vault for saving **Reels & Videos**, **Social Posts**, and **Reading Material** across customizable **Sources** and **Collections**, paired with Markdown notes and Kanban **Tasks**.

- **Framework**: Next.js `16.5.0` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) + React `19` + TypeScript
- **UI**: Tailwind CSS v4, Shadcn UI primitives (`radix-ui`), `lucide-react` icons, TanStack React Query (`@tanstack/react-query`)
- **Database & Auth**: PostgreSQL (Neon serverless `@prisma/adapter-neon`), Prisma `7.10.1` (client generated to `src/generated/prisma`), Better Auth (`better-auth` + `@better-auth/prisma-adapter`), Zod validation
- **Testing**: Vitest + React Testing Library (`tests/unit`, `tests/integration`)

## Common Commands

- `npm run dev` — Run Next.js dev server
- `npx prisma generate` — Regenerate Prisma Client into `src/generated/prisma` after editing `prisma/schema.prisma`
- `npx prisma db push` / `npm run db:seed` (`tsx prisma/seed.ts`) — Sync schema & seed default collections/sources
- `npx next typegen` — Regenerate `.next` route types (`PageProps`, `RouteContext`) after adding/renaming App Router pages or API routes
- `npm run format` / `npm run format:check` — Prettier formatting
- `npm run type-check` (`tsc --noEmit`) & `npm run lint` (`eslint`) — Type and lint verification
- `npm test` (`vitest run`) — Run unit and integration test suites
- `npm run build` (`prisma generate && next build`) — Full production build check

## Architecture & Conventions

### Next.js 16 & Rendering

- **Cache Components (`cacheComponents: true`)**: Never read request-scoped data (`requireUser()`, `getCurrentUser()`, `params`, `headers()`, `cookies()`, `usePathname()`, `useSearchParams()`) outside a `<Suspense>` boundary. Keep `(dashboard)/layout.tsx` synchronous and fetch user/session inside Suspense-wrapped child components.
- **Route Middleware (`src/proxy.ts`)**: Next.js 16 uses `src/proxy.ts` (`export async function proxy`), not `middleware.ts`. When a session cookie is present on protected paths (`/dashboard`, `/collections`, `/library`, `/tasks`, `/favorites`, `/settings`) or auth paths (`/login`, `/register`), `proxy.ts` verifies an active session via `getAuth().api.getSession` before allowing access or redirecting.
- **Route Context Types**: API route handlers use Next.js 16 typed `context: RouteContext<'/...'>` with `const { id } = await context.params`.

### Database, Seeding & Queries

- **Generic Links & Pinning**: `SavedLink` (`saved_links` table) stores `url`, `sourceType` (`video` | `post` | `reading`), `platform`, optional `sourceId` (`Source`, `onDelete: SetNull`), `collectionId` (`Collection`, `onDelete: Restrict`), `isFavorite`, `isPinned`, Markdown `notes`, tags (`LinkTag`), and `tasks` (`Task`).
- **Collection Pinning**: `isPinned` links sort first in `getUserLinks` and `LinkBrowser` whenever scoped to a collection. Moving a link to a different collection clears `isPinned` unless explicitly overridden.
- **Customizable Sources**: Users receive seeded `DEFAULT_COLLECTION_SEEDS` and `DEFAULT_SOURCE_SEEDS` automatically on sign-up via `databaseHooks.user.create.after` in `src/lib/auth/auth.ts`. Sources store `name`, official `domains`, `icon`, and `color` (category `sourceType` is decided per saved link rather than on the Source itself).
- **Dev Prisma Singleton (`src/lib/db/prisma.ts`)**: `getPrisma()` checks `CURRENT_SCHEMA_SIGNATURE` in non-production environments and automatically refreshes stale `globalThis` client instances after `prisma generate` + HMR.
- **SSRF-Safe Metadata Capture**: `POST /api/links/metadata` (`src/lib/utils/link-metadata.ts`) blocks loopback/private hosts, uses YouTube/TikTok oEmbed where available, and parses bounded HTML OpenGraph/`<title>` tags to pre-fill title, description, and thumbnail previews in `LinkFormModal`.

### UI & Styling Patterns

- **Tokens & Scrollbars (`src/app/globals.css`)**: Monochrome black/white/neutral palette with global `scrollbar-width: none` / `*::-webkit-scrollbar { display: none }` across web and mobile so scrollable panes never shift horizontal alignment. Inside Radix Popovers inside Dialogs, keep `onWheelCapture={e => e.stopPropagation()}` on scrollable icon lists alongside `Show more` pagination.
- **Forms & Modals**: Avoid calling `setState` inside `useEffect` to reset dialog fields (`react-hooks/set-state-in-effect`); mount an inner keyed component (`key={editingItem?.id ?? 'new'}`) only while `open` is true. Include `border-b border-border pb-3.5` separators under dialog/page headers, `required` red asterisks on required `<Label>`s, and `Pipette` for custom color pickers.
- **Iconography**: Use `CircleFadingPlus` for general create/add actions (`Add Link`, `New source`, etc.), `ListTodo` for task creation/nav, and `LibraryBig` for collections.
- **Responsive Mobile Shell (`src/components/layout/app-shell.tsx`)**: On mobile (`< lg`), use the `h-dvh` flex-column shell with fixed `<header>`, scrollable `<main>` (`flex-1 overflow-y-auto`), and docked `shrink-0` `MobileBottomNav`. `MobileDrawerNav` renders full-screen at `z-40` (below Radix `z-50` dropdown portals) with `PanelLeft` close toggle and `SidebarUser` opening upward (`dropdownSide="top"`). Popovers/Dropdowns default to `collisionPadding` for clean mobile viewport margins.

### Verification Expectations

Always run Prettier (`npm run format:check`), TypeScript (`npm run type-check`), ESLint (`npm run lint`), and Vitest (`npm test`) after edits, and run `npx next typegen` + `npm run build` after schema, page, or API route changes. Do not run destructive Prisma commands (`prisma db push --accept-data-loss`) against a live database without explicit user confirmation.
