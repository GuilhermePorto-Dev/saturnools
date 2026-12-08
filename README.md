# Saturnools

**A web platform that brings ten everyday tools together — image editing, AI text generation, text-to-speech, QR codes and developer utilities — behind one consistent interface.**

Saturnools is a full-stack Next.js application with authentication, per-user data isolation, metered AI usage and subscription billing. The product interface is in Brazilian Portuguese.

**Live site:** [saturnools.com](https://www.saturnools.com)

![Saturnools home page](docs/screenshots/home.png)

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [External integrations](#external-integrations)
- [Security and data protection](#security-and-data-protection)
- [Screenshots](#screenshots)
- [Project status](#project-status)
- [License](#license)

## The problem

Removing a background, compressing an image, formatting JSON or drafting a caption are small tasks, but each one usually means finding a different website with its own interface and limits. Saturnools puts them in one place, with a shared account for favorites, saved results and usage.

## Features

### Tools

| Tool | What it does | Runs on |
| --- | --- | --- |
| Background remover | Removes a chosen background color with adjustable tolerance | Browser |
| Image compressor | Reduces image file size | Browser |
| Image resizer | Changes image dimensions | Browser |
| QR code generator | URL, text, e-mail, phone and Wi-Fi codes with custom colors | Browser |
| Palette generator | Random palettes or harmonies from a base color | Browser |
| JSON formatter | Formats and validates JSON | Browser |
| Prompt generator | Expands an idea into a structured AI prompt | OpenAI |
| Caption generator | Writes social media captions by platform, tone and goal | OpenAI |
| Name generator | Suggests names by type, style and theme | OpenAI |
| Text to speech | Converts text to MP3 with selectable voice and speed | OpenAI |

Browser tools process files locally. A file is uploaded only when a signed-in user chooses to save the result.

### Accounts

- E-mail and password sign-up, sign-in and password recovery
- Dashboard with daily AI usage, favorites and recent saved items
- Saved library with search, filtering, preview, rename and download
- Account deletion with a 30-day window to reactivate

### Plans

| Limit | Free | Plus |
| --- | --- | --- |
| AI generations per day | 5 | 10 |
| Favorite tools | 5 | 10 |
| Saved items | 5 | 10 |
| Text-to-speech characters | 700 | 1,500 |

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19 |
| Languages | JavaScript and TypeScript |
| Styling | CSS Modules with shared design tokens, Poppins via `next/font` |
| Icons | Lucide |
| Auth, database, file storage | Supabase (PostgreSQL, Row Level Security, Storage) |
| AI | OpenAI Responses API and Speech API |
| Payments | Stripe Checkout, Customer Portal and webhooks |
| Scheduling | Vercel Cron |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages]
    Local[Local image, QR, color and JSON tools]
  end
  subgraph Server[Next.js route handlers]
    AI["/api/openai"]
    Billing["/api/stripe/*"]
    Account["/api/account/*"]
  end
  DB[(Supabase: Auth, Postgres, Storage)]
  UI --> Local
  UI -- "publishable key, limited by RLS" --> DB
  UI -- "user access token" --> AI & Billing & Account
  AI --> OpenAI
  Billing <--> Stripe
  AI & Billing & Account --> DB
  Cron[Vercel Cron] --> Account
```

**Two paths to the data.** Favorites and saved items go from the browser straight to Supabase, where Row Level Security restricts every row and file to its owner. Anything that needs a private key goes through a route handler.

**An AI request, step by step:**

1. Verify the user's access token with Supabase and confirm the account is active.
2. Check body size and the per-user rate limit.
3. Validate the input and build the prompt on the server. Clients send structured fields, never a raw prompt.
4. Reserve one unit of the daily quota in a database transaction.
5. Call OpenAI, then commit the reservation, or release it if the call fails.

Reserving before calling prevents parallel requests from exceeding the quota, and failed generations are not charged to the user.

**Billing state comes from Stripe.** Signed webhooks update subscriptions through a database function that ignores out-of-order events. The browser cannot write to the subscriptions table.

## Project structure

```text
app/
  api/
    account/        Account status, deletion, reactivation and cron job
    openai/         Authenticated gateway for all AI tools
    stripe/         Checkout, portal, cancel, reactivate, status, webhook
  dashboard/        Overview, favorites, saved items and account
  <tool>/           One folder per tool (page, layout, CSS module)
  globals.css       Design tokens and base styles
components/         Navbar, dashboard shell, auth provider, shared buttons
lib/
  account/          Account lifecycle checks
  ai-usage/         Quota reserve, commit and release
  favorites/        Favorites service and tool catalog
  openai/           API client and prompt builders
  plan/             Plan limits
  saved-items/      Saved library service
  security/         Rate limiting
  stripe/           Stripe client and subscription sync
  supabase/         Browser, server and admin clients
supabase/           SQL for tables, policies and functions
docs/               Guides and screenshots
```

## Getting started

### Prerequisites

- Node.js 20.9 or later, and npm
- A [Supabase](https://supabase.com) project
- An [OpenAI](https://platform.openai.com) API key, for the AI tools
- A [Stripe](https://stripe.com) account in test mode, for the Plus plan

The six browser tools work without any of these services.

### 1. Install

```bash
git clone https://github.com/suporteguiads-star/saturnools.git
cd saturnools
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Base URL for Stripe return links |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase client key, limited by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Administrative database access |
| `OPENAI_API_KEY` | **Server only** | AI generation |
| `STRIPE_SECRET_KEY` | **Server only** | Stripe API |
| `STRIPE_WEBHOOK_SECRET` | **Server only** | Webhook signature verification |
| `STRIPE_PLUS_PRICE_ID` | **Server only** | Recurring price for the Plus plan |
| `CRON_SECRET` | **Server only** | Authorizes the scheduled deletion job |

[`.env.example`](.env.example) also documents two optional alternatives.

### 3. Set up the database

In the Supabase SQL Editor, run the files from [`supabase/`](supabase) in this order:

1. `ai_usage.sql`
2. `favorites.sql`
3. `saved_items.sql`
4. `saved_items_permissions.sql`
5. `stripe_subscriptions.sql`
6. `api_rate_limits.sql`
7. `20260906_fix_stripe_subscription_sync.sql`
8. `20260908_security_hardening.sql`
9. `20260909_account_deletion.sql`
10. `20260909_fix_ai_usage_ambiguity.sql`
11. `20260910_terms_acceptance.sql`
12. `20260910_tts_character_limits.sql`
13. `20261208_rate_limit_hardening.sql`

`diagnose_saved_items.sql` is a read-only troubleshooting script and is not part of the setup.

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To receive Stripe events locally, use the [Stripe CLI](https://docs.stripe.com/stripe-cli) and copy the signing secret it prints to `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build, including type checking |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

## External integrations

| Service | Used for |
| --- | --- |
| Supabase | Authentication, PostgreSQL database and private file storage |
| OpenAI | `gpt-5-nano` for text, `gpt-4o-mini-tts` for speech |
| Stripe | Subscription checkout, billing portal and status events |
| Vercel Cron | Daily trigger for expired account deletions ([`vercel.json`](vercel.json)) |

## Security and data protection

- **Data isolation:** Row Level Security limits saved items, favorites and files to their owner. Accounts pending deletion lose access to them.
- **Server-only secrets:** modules that use private keys import `server-only`, so the build fails if one is pulled into browser code.
- **Authorization:** user-facing API routes verify the access token on the server and take the user ID from it, never from the request body.
- **Abuse protection:** AI and billing routes have per-user rate limits, AI tools have daily quotas, and inputs are validated against allowlists and length limits.
- **Payments:** webhook signatures are verified, repeated events are ignored, and the price is set on the server. Card details are handled by Stripe.
- **File storage:** the bucket is private, and files are opened through signed URLs that expire after one hour.
- **HTTP headers:** framing, MIME sniffing, referrer and browser permission policies are set in [`next.config.ts`](next.config.ts).

Found a vulnerability? Please report it privately through the contact listed on the Terms and Privacy page rather than opening a public issue.

## Screenshots

Signed-in screens show a local demo account.

| Dashboard | AI name generator |
| --- | --- |
| ![Dashboard with AI usage, favorites and plan](docs/screenshots/dashboard.png) | ![Name generator with AI suggestions](docs/screenshots/ai-name-generator.png) |

| Saved items | Mobile |
| --- | --- |
| ![Saved items library](docs/screenshots/saved-items.png) | <img src="docs/screenshots/home-mobile.png" alt="Home page on a phone" width="260"> |

## Project status

In active development.

- All ten tools, accounts, favorites and the saved library are implemented.
- Subscription billing is implemented, but the public plans page (`/planos`) is currently disabled.
- There is no automated test suite yet.

## License

No license has been chosen yet. Until one is added, all rights are reserved: the code is available for viewing and evaluation only.
