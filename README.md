# TaskFlow — SaaS Project & Task Manager

A production-quality Trello/Linear-lite project management SaaS built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4 + shadcn/ui**, **PostgreSQL + Prisma**, **Auth.js v5**, and **dnd-kit**.

## Key Features

- **Multi-Tenant Workspaces & RBAC:** Create/switch workspaces, manage roles (`OWNER`, `ADMIN`, `MEMBER`), send 7-day token invite links (with expiration tracking & revoke controls), and download full workspace JSON backups.
- **Command Palette (`Cmd+K` / `Ctrl+K`):** Visually grouped instant navigation across Navigation, Actions, Projects, Tasks, and theme switching.
- **Board, List & Calendar Views:**
  - **Kanban Board (`B`):** Accessible `dnd-kit` drag-and-drop (pointer + keyboard, optimistic UI), custom columns with category mapping, column story point totals, overdue badge counts, and quick-add buttons.
  - **Grouped List View (`L`):** Linear-style collapsible column groups, multi-select checkboxes, floating Bulk Action Bar (move, priority, assignee, delete), and column point sums.
  - **Calendar View (`C`):** Monthly due-date grid with overdue highlighting, day task counts, monthly summary badges, and an unscheduled tasks strip.
- **Project Progress Summary & Smart Filtering:** Live completion bar, tasks done/total, story points done/total, overdue & unassigned counters, search across title/key/label/description, `My tasks` toggle, Assignee/Priority/Label/Due Date filters (`Overdue`, `Due today`, `Due this week`, `Unscheduled`), and multi-criteria Sorting (`Manual`, `Priority`, `Due date`, `Estimate`, `Task key`, `Recently updated`).
- **Rich Task Details (`?task=` deep links):**
  - Inline title editing, Copy key (`CORE-1`), Copy shareable link, Duplicate task, and one-click **Mark as Done**.
  - GitHub-Flavored Markdown descriptions (edit/preview) with tables, blockquotes, checkboxes, and built-in **Bug Report**, **Feature Spec**, and **Release Checklist** templates.
  - Subtask checklists with progress bar and **Complete all / Uncheck all** actions.
  - Story point estimates (`0, 1, 2, 3, 5, 8, 13`), timezone-safe due dates with overdue/due-soon badges, workspace labels, Markdown comments (`Ctrl+Enter` / `Cmd+Enter` submit), task-level activity timeline, and creator/created/updated audit metadata.
- **Analytics Dashboard (`/[slug]`):** Stacked status distribution bar, overall & story-point completion rates, 7-day velocity, subtask completion %, comment totals, unassigned open count, accurate overdue KPI tracking, project health cards, priority distribution, team workload bars with open/done/points breakdown, label usage chart, **Assigned to Me**, **Due Soon (next 7 days)**, **Overdue Tasks**, and workspace activity feed.
- **Exports & Data Portability:** Project **CSV** and **JSON** exports in every board header, plus an authenticated **Workspace JSON Backup** endpoint (`GET /api/workspaces/[slug]/export`).
- **Sprints / Cycles:** Create `PLANNED`, `ACTIVE`, and `COMPLETED` sprints per project with goals, date ranges, active sprint progress banner, sprint filtering, bulk sprint assignment, and automatic unfinished-task rollover on completion.
- **Task Dependencies / Blockers:** Link tasks with `Blocked by` / `Blocks` relationships (with circular-dependency protection), surfacing live `Blocked` badges on Kanban cards and List rows when blockers remain open.
- **Attachments & Links:** Attach validated external URLs (Figma specs, GitHub PRs, docs, Loom videos) to tasks with paperclip counters on cards and list rows.
- **Outgoing Webhooks:** Configure HMAC-SHA256 signed workspace webhooks (`X-TaskFlow-Signature`) for `task.*`, `comment.added`, and `sprint.*` events with enable/pause toggles, **Send Ping** testing, and delivery status tracking.
- **Admin Portal & All-Pages Directory (`/[slug]/admin`):** RBAC-protected (`OWNER` / `ADMIN`) control center featuring a searchable **All-Pages Directory** (jumping to Dashboard, All Tasks, every project board, Admin consoles, Settings, API routes, Auth pages & other workspaces — each with **Preview** (`Live | Code`), **Code**, and **Open** buttons), **Projects/Sprints/Webhooks/Blockers Operations Hub** (`/admin/operations`), **Users, Roles & Invites Console** (`/admin/users`), searchable **Audit Log Explorer** with JSON inspection & CSV export (`/admin/audit`), and an allowlisted **Source Code Explorer** (`/admin/code`) with syntax highlighting, in-file search, copy, and download.
- **All Tasks Explorer (`/[slug]/tasks`):** Unified cross-project task explorer with live counters, multi-filtering (project, status, priority, assignee, due status, **Blocked only**), sorting, live preview, and CSV export.
- **Interactive SVG Analytics & Focus Timer:** Animated status Donut chart with hover details, stacked Project Breakdown bars, a built-in Pomodoro **Focus Timer** (`25m / 5m / 15m`) persisted to `localStorage`, and a custom animated 404 page (`app/not-found.tsx`).
- **Animated UI & Motion System:** Custom GPU-accelerated CSS motion engine (`globals.css`) with animated aurora auth hero, floating preview cards, spring-like Radix dialog/popover animations, staggered card entrances, animated `scaleX` progress bars, view-mode cross-fades, and `prefers-reduced-motion` accessibility support.
- **Inbox Notifications:** Grouped Overdue and Assigned-to-you popover with live badge counter.
- **Account Settings:** Update display name and change password for credentials accounts.

## Role-Based Access Control (RBAC)

| Capability | Owner | Admin | Member |
| --- | :---: | :---: | :---: |
| View workspace, dashboard, boards & export JSON | ✅ | ✅ | ✅ |
| Create/edit/move/duplicate tasks, subtasks & comments | ✅ | ✅ | ✅ |
| Delete own tasks & comments | ✅ | ✅ | ✅ |
| Delete any task/comment & bulk delete | ✅ | ✅ | — |
| Manage projects, columns, labels & invites | ✅ | ✅ | — |
| Manage `ADMIN`/`MEMBER` roles & remove members | ✅ | ✅ | — |
| Update workspace name | ✅ | ✅ | — |
| Manage `OWNER` role & delete workspace | ✅ | — | — |

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd+K` / `Ctrl+K` | Open Command Palette |
| `?` | Toggle Keyboard Shortcuts dialog |
| `B` | Switch to Board view (in project) |
| `L` | Switch to List view (in project) |
| `C` | Switch to Calendar view (in project) |
| `N` | Create new task (in project) |
| `Ctrl+Enter` / `Cmd+Enter` | Submit task comment |

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions, Route Handlers, Middleware) + Strict TypeScript
- **Styling & UI:** Tailwind CSS v4, shadcn/ui (Radix UI), Lucide Icons, `next-themes` (dark mode), `sonner` toasts
- **Database:** PostgreSQL + Prisma ORM v6 (Neon, Supabase, or local PostgreSQL)
- **Auth:** Auth.js v5 (Google OAuth, GitHub OAuth, Email/Password with `bcryptjs`)
- **Drag & Drop:** `dnd-kit` (`PointerSensor` + `KeyboardSensor`)
- **Validation:** Zod on all Server Actions + server-side RBAC guards

## Architecture Overview

- `app/` — Auth routes (`/login`, `/register`), protected workspace shell (`/[slug]`, `/[slug]/projects/[projectId]`, `/[slug]/settings`), token invites (`/invite/[token]`), and API routes (`/api/auth/[...nextauth]`, `/api/workspaces/[slug]/export`).
- `actions/` — Zod-validated Server Actions for auth/profile, workspaces, members/invites, projects, columns, tasks, subtasks, and comments.
- `components/` — Modular client/UI components (`board/`, `task/`, `settings/`, `layout/`, `auth/`, `ui/`).
- `lib/` — Prisma singleton (`db.ts`), Auth.js config (`auth.config.ts`, `auth.ts`), RBAC guards (`auth-guard.ts`), activity logger (`activity.ts`), shared board types/templates (`board-types.ts`), date/CSV/export utilities (`utils.ts`), and Zod schemas (`validators.ts`).
- `prisma/` — Relational schema (`schema.prisma`) and idempotent demo seed script (`seed.ts`).

## Environment Variables

| Variable | Required | Description |
| --- | :---: | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` | Yes | Auth.js secret (`npx auth secret`) |
| `AUTH_URL` | Yes | Canonical app URL (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL used for generated invite links |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | No | Optional Google OAuth credentials |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | No | Optional GitHub OAuth credentials |

## Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL` and `AUTH_SECRET` (plus optional OAuth providers).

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

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Run `prisma generate && next build`
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run db:push` — Sync Prisma schema to PostgreSQL
- `npm run db:migrate` — Run Prisma dev migration
- `npm run db:seed` — Seed demo workspace, projects, tasks, subtasks, and comments

## Deploying to Vercel

1. Connect your repository to Vercel and provision a Neon or Supabase PostgreSQL database.
2. Add `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`, and optional OAuth credentials in Vercel Environment Variables.
3. Run `npx prisma db push` against your production database. Vercel's `npm run build` automatically runs `prisma generate && next build`.
