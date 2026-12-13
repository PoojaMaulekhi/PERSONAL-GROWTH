# TaskFlow — SaaS Project & Task Manager

A production-quality Trello/Linear-lite project management SaaS built with **Next.js App Router**, **TypeScript**, **Tailwind CSS + shadcn/ui**, **PostgreSQL + Prisma**, **Auth.js v5**, and **dnd-kit**.

## Key Features

- **Multi-Tenant Workspaces & RBAC:** Create/switch workspaces, manage roles (`OWNER`, `ADMIN`, `MEMBER`), and send 7-day token invite links.
- **Command Palette (`Cmd+K` / `Ctrl+K`):** Instant keyboard navigation across projects, tasks, workspace settings, and theme switching.
- **Board & List Views:** Accessible `dnd-kit` Kanban board (pointer + keyboard DnD, optimistic UI, custom columns) alongside a Linear-style grouped List view.
- **Rich Task Details:** Subtask checklists with progress bar, story point estimates, Markdown descriptions (edit & GFM preview), workspace labels, due dates, comments, task-level activity history, and shareable `?task=` deep links.
- **Analytics Dashboard:** Status counts, completion rate, project health bars, priority distribution, team workload, "Assigned to Me", overdue tracking, and workspace activity feed.
- **Account Settings:** Update display name and change password for credentials accounts.

## Tech Stack

- **Framework:** Next.js (App Router, Server Actions, Middleware) + Strict TypeScript
- **Styling & UI:** Tailwind CSS v4, shadcn/ui (Radix UI), Lucide Icons, `next-themes` (dark mode), `sonner` toasts
- **Database:** PostgreSQL + Prisma ORM (Neon or Supabase ready)
- **Auth:** Auth.js v5 (Google OAuth, GitHub OAuth, Email/Password with `bcryptjs`)
- **Drag & Drop:** `dnd-kit` (`PointerSensor` + `KeyboardSensor`)
- **Validation:** Zod on all Server Actions + server-side role checks

## Architecture Overview

- `app/` — Route groups for auth (`/login`, `/register`), protected workspace shell (`/[slug]`, `/[slug]/projects/[projectId]`, `/[slug]/settings`), and token invites (`/invite/[token]`).
- `actions/` — Zod-validated Server Actions for auth/profile, workspaces, members/invites, projects, columns, tasks, subtasks, and comments.
- `components/` — Modular client/UI components (`board/`, `task/`, `settings/`, `layout/`, `ui/`).
- `lib/` — Prisma singleton (`db.ts`), Auth.js configuration (`auth.config.ts`, `auth.ts`), RBAC guards (`auth-guard.ts`), activity logger (`activity.ts`), and shared Zod schemas (`validators.ts`).
- `prisma/` — Relational schema (`schema.prisma`) and demo seed script (`seed.ts`).

## Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Set `DATABASE_URL` (e.g. Neon or Supabase PostgreSQL connection string) and `AUTH_SECRET` (`npx auth secret`). Optionally add `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` and `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`.

3. **Push schema & seed demo data**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
   Demo accounts created by the seed script:
   - `alex@taskflow.dev` / `Password123!` (Workspace Owner)
   - `maya@taskflow.dev` / `Password123!` (Workspace Admin)

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Deploying to Vercel

1. Connect your repository to Vercel and provision a Neon or Supabase PostgreSQL database.
2. Add `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`, and OAuth credentials in Vercel Environment Variables.
3. Run `npx prisma db push` against your production database. Vercel's `npm run build` automatically runs `prisma generate && next build`.

## Screenshots

- _Dashboard Analytics (`/[slug]`)_ — Add screenshot here
- _Kanban Board & List View (`/[slug]/projects/[projectId]`)_ — Add screenshot here
- _Command Palette (`Cmd+K`) & Task Detail Modal_ — Add screenshot here
- _Workspace Settings & Invites (`/[slug]/settings`)_ — Add screenshot here
