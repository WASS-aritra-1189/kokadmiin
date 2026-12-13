<p align="center">
  <img src="public/koklogo.jpeg" alt="KOK Books logo" width="88" />
</p>

# KOK Books Admin

A staff workspace for managing books, orders, customers and storefront content, with interactive dashboard charts and expandable details.

[Get started](#quick-start) · [Explore the workspace](#explore-the-workspace) · [Architecture](#architecture) · [Developer guide](#developer-guide) · [Troubleshooting](#troubleshooting) · [Security review](docs/SECURITY_REVIEW.md)

[![Dashboard preview](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png)

_Dashboard preview uses synthetic demonstration data. Click the image to enlarge it._

## Explore the workspace

Expand a guide below to see what each area offers.

<details open>
<summary><strong>📊 Dashboard — explore charts and Read more details</strong></summary>

- Choose a period or a custom date range for the overview.
- Switch revenue between **Trend**, **Bars** and **Line** views.
- Select an order status in the chart or legend to filter the recent orders shown on the dashboard; reset the selection to show all available statuses.
- Open **Read more** on summary cards and panels for extra context, revenue rows and available book/order details.
- Use refresh and export actions in the dashboard toolbar.

Chart switches and expanded details work with the loaded overview data. The dashboard is an overview, and its recent rows are not the complete order catalog.

</details>

<details>
<summary><strong>📚 Books, orders and customers</strong></summary>

Use the sidebar to open books, catalog, customers, normal orders and bunch orders. Lists provide search and filtering controls where available, with row actions for the corresponding workflow.

The service layer connects these screens to the existing backend. Available records and permitted actions depend on the signed-in staff account and API response.

</details>

<details>
<summary><strong>✍️ Content → Pages — edit policies</strong></summary>

Open **Content → Pages**, select a page or use **Add New Page**, then edit its content with the rich text editor. Formatting is stored through the existing HTML description field.

The editor sanitizes supported HTML and links. Review the page content before saving or publishing changes through the existing action.

Source: [policy editor](src/components/admin/PolicyEditor.tsx).

</details>

<details>
<summary><strong>🖼️ Content → Banners — browse and manage artwork</strong></summary>

Search banners, switch between grid and list views, preview artwork, and use the drawer to add or edit a banner. Deletion requires confirmation.

Uploads accept JPG, PNG and WebP files up to **5 MB**, with image validation before submission. The backend must also validate uploads and enforce access permissions.

Source: [banner service](src/services/banner.service.ts).

</details>

<details>
<summary><strong>🔐 Login and staff access</strong></summary>

The compact login form includes the KOK Books logo and connects to the existing staff authentication flow. Navigation and actions reflect the application's permission handling; the backend remains responsible for authorization.

<img src="docs/screenshots/login.png" alt="Compact KOK Books login form" width="280" />

</details>

<details>
<summary><strong>🧭 More workspace areas</strong></summary>

Navigation also includes shipping, payments, marketing, communication, reports, staff administration, integrations, localization and settings. Some routes are module previews or depend on backend support; a navigation entry does not guarantee a completed backend workflow.

See the [navigation configuration](src/components/admin/nav-config.ts) for the current menu and [route guide](src/routes/README.md) for routing conventions.

</details>

## Quick start

You need **Node.js 20.19+ within the 20.x series, or Node.js 22.12+**, npm, access to the backend API, and a valid staff account.

```bash
git clone https://github.com/WASS-aritra-1189/kokadmiin.git
cd kokadmiin
npm ci
```

Create a local `.env.local` file with your backend's API base URL:

```dotenv
VITE_API_URL=https://your-api.example.com/api/v1
```

Then start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite. Restart the development server after changing environment variables.

> `VITE_` variables are included in the browser bundle. Use them for public configuration, never API secrets or private keys. See [Vite environment variables](https://vite.dev/guide/env-and-mode).

The backend is separate from this repository. Starting the frontend alone does not create an API, database or staff account.

## Architecture

```mermaid
flowchart TD
    Browser[Staff browser] --> Router[TanStack Router]
    Router --> Screens[React screens and shared admin UI]
    Screens --> State[Redux state and TanStack Query]
    State --> Services[Service adapters]
    Services --> HTTP[Axios client]
    HTTP --> API[Existing backend API]
```

| Layer          | Main tools                       | Source                                                 |
| -------------- | -------------------------------- | ------------------------------------------------------ |
| Interface      | React 19, Tailwind CSS, Radix UI | [Shared admin components](src/components/admin)        |
| Navigation     | TanStack Router                  | [Routes](src/routes)                                   |
| State and data | Redux Toolkit, TanStack Query    | [Store](src/store/index.ts), [services](src/services)  |
| HTTP           | Axios                            | [API client](src/lib/axios.ts)                         |
| Charts         | Recharts                         | [Dashboard route](src/routes)                          |
| Rich text      | Tiptap, DOMPurify                | [Policy editor](src/components/admin/PolicyEditor.tsx) |
| Build          | TypeScript, Vite                 | [Package manifest](package.json)                       |

## Developer guide

<details>
<summary><strong>Run, build and inspect the project</strong></summary>

| Command                               | Purpose                                   |
| ------------------------------------- | ----------------------------------------- |
| `npm run dev`                         | Start the development server              |
| `npm run build`                       | Create the production frontend in `dist/` |
| `npm run build:dev`                   | Build using development mode              |
| `npm run preview`                     | Serve a built frontend locally            |
| `node --test tests/security.test.mjs` | Run security regression checks            |
| `npm run lint`                        | Run repository ESLint checks              |
| `npx tsc --noEmit`                    | Inspect TypeScript findings               |
| `npm run format`                      | Rewrite project formatting with Prettier  |

There is no configured `npm test` script. Repository-wide lint and TypeScript checks have existing findings; a successful Vite build does not imply those checks pass. Validate the changed screens and their existing workflows before pushing.

</details>

<details>
<summary><strong>Find the right file</strong></summary>

| Task                                             | Start here                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| Adjust shared workspace layout                   | [AdminLayout.tsx](src/components/admin/AdminLayout.tsx)             |
| Change sidebar navigation                        | [nav-config.ts](src/components/admin/nav-config.ts)                 |
| Reuse expandable details                         | [DashboardReadMore.tsx](src/components/admin/DashboardReadMore.tsx) |
| Reuse list controls                              | [ListTools.tsx](src/components/admin/ListTools.tsx)                 |
| Edit a backend adapter                           | [src/services](src/services)                                        |
| Inspect token and unauthorized-response handling | [axios.ts](src/lib/axios.ts)                                        |
| Add or update a route                            | [Routing guide](src/routes/README.md)                               |

Treat `src/routeTree.gen.ts` as generated output. Preserve existing API methods, payloads, permissions and business actions when changing presentation.

</details>

<details>
<summary><strong>GitHub and Lovable workflow</strong></summary>

Review your changes, run relevant checks, then create a normal commit and push it to the connected branch. Pushed commits sync into Lovable.

**Do not force push or rewrite already published commits** with rebase, amend or squash. This can lose project history on Lovable's side. See [AGENTS.md](AGENTS.md).

Keep credentials and local environment overrides out of commits. Review the staged diff before pushing.

</details>

## Troubleshooting

<details>
<summary><strong>The frontend opens, but login or data loading fails</strong></summary>

Check that `VITE_API_URL` points to the correct reachable backend and restart Vite after updating `.env.local`. Inspect the browser Network panel for the failing request and confirm the backend allows the frontend origin through CORS.

A `401` response clears the local session and returns the user to login. Use a valid staff account; hiding navigation in the browser does not grant backend permissions.

</details>

<details>
<summary><strong>Dependency installation cannot download SheetJS</strong></summary>

The `xlsx` dependency in [package.json](package.json) uses the publisher's CDN tarball. Ensure your network can reach `cdn.sheetjs.com`, then retry `npm ci`. Do not silently replace it with an older registry release.

</details>

<details>
<summary><strong>A page shows a module preview or no records</strong></summary>

Some modules are placeholders or require backend support. Check the selected filters, account permissions and API response before assuming records are missing. Dashboard summaries describe the selected overview period and may contain only a subset of records.

</details>

[Back to top ↑](#kok-books-admin)
