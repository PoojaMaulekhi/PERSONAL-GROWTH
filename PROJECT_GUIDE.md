# TaskFlow — Technical & Overall Working Guide

This document explains how **TaskFlow** (`PERSONAL-GROWTH`) works from both a **product/user perspective** and a **technical/engineering perspective**.

---

## 1. Overall Working (Product & User Flow)

TaskFlow is a multi-tenant **SaaS Project & Task Management** application (similar to Trello / Linear-lite). Users organize their work into **Workspaces**, create **Projects** inside those workspaces, and manage **Tasks** on interactive **Kanban Boards**.

### Core User Journey

1. **Authentication (`/login`, `/register`)**
   - Users can sign up or log in using **Email & Password** or **OAuth** (Google / GitHub).
   - Unauthenticated users visiting any protected route are redirected to `/login?callbackUrl=...` by `middleware.ts`.

2. **Workspace & Onboarding (`/`, `/[slug]`)**
   - After logging in, `/` checks the user's workspace memberships.
   - If the user has no workspace yet, they are shown an onboarding screen to create their first workspace.
   - Once inside a workspace (`/[slug]`), the dashboard displays an overview of projects, recent activity, and quick navigation.
   - Users can belong to multiple workspaces and switch between them using the **Workspace Switcher** in the sidebar/header.

3. **Projects & Kanban Boards (`/[slug]/projects/[projectId]`)**
   - Each workspace contains multiple **Projects** (each with a short key like `ENG`, color, and description).
   - Inside a project, tasks are organized into **Columns** (e.g., *To Do*, *In Progress*, *Done*, mapped to `ColumnCategory`).
   - **Drag & Drop:** Users can drag tasks within a column to reorder them or across columns to change their status.
   - **Filtering:** A filter bar lets users filter tasks by assignee, priority, or search query.

4. **Task Details & Collaboration**
   - Clicking a task opens the **Task Detail Sheet** (`task-detail-sheet.tsx`), where users can:
     - Edit title, description (with **Markdown** support via `react-markdown` + `remark-gfm`), priority (`URGENT`, `HIGH`, `MEDIUM`, `LOW`, `NONE`), due date, assignee, and labels.
     - Post and read **Comments** in Markdown.
     - View task-specific **Activity** history.

5. **Team Collaboration & Invites (`/[slug]/settings`, `/invite/[token]`)**
   - Workspace `OWNER`s and `ADMIN`s can invite teammates by email, generating a unique invite token link (`/invite/[token]`).
   - Invited users can accept the invite to join the workspace with the assigned role (`OWNER`, `ADMIN`, or `MEMBER`).
   - Workspace settings also allow managing members, roles, and workspace details.

---

## 2. Technical Architecture

### Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Server Components, Server Actions, Middleware) |
| **Language** | TypeScript (strict mode) |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui (Radix UI primitives), Lucide Icons, `next-themes` (dark/light mode), `sonner` (toasts) |
| **Database & ORM** | PostgreSQL + Prisma ORM (`@prisma/client`) |
| **Authentication** | Auth.js v5 (`next-auth@5.0.0-beta.28`) + `@auth/prisma-adapter` + `bcryptjs` |
| **Drag & Drop** | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` |
| **Validation** | `zod` |

---

### Directory Structure

```text
PERSONAL-GROWTH/
├── app/                          # Next.js App Router pages & layouts
│   ├── (auth)/                   # Public auth routes (/login, /register)
│   ├── (dashboard)/              # Protected workspace shell
│   │   ├── page.tsx              # Root redirect / workspace onboarding
│   │   └── [slug]/               # Workspace-scoped routes
│   │       ├── layout.tsx        # AppShell (sidebar, workspace switcher)
│   │       ├── page.tsx          # Workspace overview
│   │       ├── projects/[projectId]/page.tsx  # Kanban board
│   │       └── settings/page.tsx # Workspace & member settings
│   ├── api/auth/[...nextauth]/   # Auth.js API route handler
│   └── invite/[token]/page.tsx   # Public invite acceptance page
├── actions/                      # Next.js Server Actions (all mutations)
│   ├── auth.ts                   # Registration & auth helpers
│   ├── workspace.ts              # Create/update workspace
│   ├── member.ts                 # Invites, role updates, member removal
│   ├── project.ts                # Create/update/delete projects
│   ├── column.ts                 # Create/reorder/delete board columns
│   ├── task.ts                   # Create/update/move/delete tasks
│   └── comment.ts                # Add/delete task comments
├── components/                   # Modular React components
│   ├── board/                    # kanban-board, board-column, task-card, filter-bar
│   ├── task/                     # task-detail-sheet, markdown-renderer
│   ├── settings/                 # workspace-settings, project-dialog, accept-invite-card
│   ├── layout/                   # app-shell, workspace-switcher, theme-toggle
│   └── ui/                       # Reusable shadcn/ui primitives
├── lib/                          # Core utilities & server helpers
│   ├── db.ts                     # Prisma Client singleton
│   ├── auth.ts & auth.config.ts  # Auth.js v5 configuration
│   ├── auth-guard.ts             # RBAC guard (requireWorkspaceRole)
│   ├── activity.ts               # Audit/activity log helper
│   ├── validators.ts             # Shared Zod schemas
│   ├── action-result.ts          # Standardized Server Action return type
│   └── board-types.ts            # TypeScript types for Kanban board state
├── prisma/
│   ├── schema.prisma             # PostgreSQL relational schema
│   └── seed.ts                   # Demo data seeder
└── middleware.ts                 # Route protection via Auth.js
```

---

### Database Schema (`prisma/schema.prisma`)

The data model is relational and scoped around **Workspaces** for multi-tenancy:

- **`User` / `Account` / `Session` / `VerificationToken`**: Standard Auth.js v5 models, with `passwordHash` on `User` for credentials login.
- **`Workspace`**: Top-level tenant (`id`, `name`, `slug`).
- **`Member`**: Join table between `User` and `Workspace` with `Role` (`OWNER`, `ADMIN`, `MEMBER`).
- **`Invite`**: Stores pending email invitations with a unique `token`, `role`, `expiresAt`, and `acceptedAt`.
- **`Project`**: Belongs to a `Workspace` (`name`, `key`, `color`).
- **`Column`**: Belongs to a `Project` (`name`, `category`: `TODO | IN_PROGRESS | DONE`, `order`).
- **`Task`**: Belongs to a `Project` and `Column` (`number`, `title`, `description`, `priority`, `order`, `dueDate`, `assigneeId`, `creatorId`).
- **`Label`**: Workspace-scoped tags attached to tasks (many-to-many).
- **`Comment`**: Markdown comments on a `Task` by a `User`.
- **`Activity`**: Audit log recording `ActivityType` events (`WORKSPACE_CREATED`, `MEMBER_INVITED`, `MEMBER_JOINED`, `PROJECT_CREATED`, `TASK_CREATED`, `TASK_UPDATED`, `TASK_MOVED`, `COMMENT_ADDED`).

---

### Security, Auth & RBAC Flow

1. **Middleware (`middleware.ts`)**:
   - Runs on every request (excluding static assets).
   - Allows `/api/auth/*` and `/invite/*` without login.
   - Redirects logged-in users away from `/login` and `/register` to `/`.
   - Redirects unauthenticated users to `/login?callbackUrl=...`.

2. **Server Actions & RBAC (`actions/*` + `lib/auth-guard.ts`)**:
   - Every mutation is implemented as a Next.js **Server Action** rather than a REST endpoint.
   - Inputs are validated with **Zod** (`lib/validators.ts`).
   - Authorization is enforced server-side using `requireWorkspaceRole(...)` before any database write, ensuring users can only access or modify data in workspaces where they hold the required `Role`.

---

### Kanban Board & Optimistic UI

- The board (`components/board/kanban-board.tsx`) uses **`@dnd-kit`** with `PointerSensor` and `KeyboardSensor` for mouse, touch, and keyboard accessibility.
- When a user drags a task to a new position or column, the UI updates **optimistically** on the client for instant feedback, then persists the new `columnId` and `order` via the `task.ts` Server Action.
- Server Actions call `revalidatePath` to keep Next.js server-rendered data in sync.
