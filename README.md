# Fresho

**Use it before you lose it.** Fresho helps small food businesses — cafés, bakeries, delis,
kitchens — track ingredient expiry dates. Scan a barcode (or type the ingredient in), confirm
the expiry date printed on the pack, and every morning Fresho shows you exactly what to use
today, what's already expired, and what's coming up.

Built from the Fresho clickable prototype: same dark-charcoal design, purple/coral/yellow/cyan
palette, Bricolage Grotesque + DM Sans type, and the Today → Stock → Alerts flow.

![Stack](https://img.shields.io/badge/Next.js-15-black) ![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)

## v1 features

- **Accounts & onboarding** — email/password auth (Supabase Auth), one business per account,
  optional demo stock so the first screen is never empty
- **Today** — summary counts, "use today"/expired action cards (Used / Binned with Undo),
  "Coming up" list for the next 3 days, warm artwork empty state
- **Stock** — full inventory with search, status filters (expired / expiring soon / in date /
  used / binned), sorting, tap-to-edit, quick remove
- **Barcode scanning** — real camera scanning (ZXing), typed-barcode fallback, product lookup
  via a shared Supabase cache then Open Food Facts; you always confirm the expiry date yourself
- **Alerts** — database-generated expiry alerts (expired / today / within 3 days) with unread
  badges, mark-read and dismiss
- **Free plan limit** — 10 active ingredients, enforced in the UI *and* by a Postgres trigger
  (`FREE_LIMIT_REACHED`), with the Fresho Premium upsell (£14.99/mo or £149/yr — checkout later)
- **Plans** — Free / Premium / Multi-Site are defined in one registry (`src/lib/plans.ts`).
  Multi-Site (up to 3 sites, group dashboard, cross-site waste comparison, site-scoped roles,
  consolidated exports, 50 seats, priority support) is a **waitlist** while demand is validated:
  first 20 joiners get 3 months free at launch, next 30 get 1 month (see `join_multi_site_waitlist`)
- **Appearance** — dark/light theme toggle in Settings, saved per device and per account
- **Team-ready** — businesses, memberships with owner/manager/staff roles, link-based invites
  with email-matched acceptance (`accept_business_invite` RPC), activity log
- **PWA** — installable, mobile-first, safe-area aware, reduced-motion support

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router) + React 19 + TypeScript (strict) |
| Backend | Supabase Postgres 17 + Auth + Row-Level Security |
| Scanning | `@zxing/browser` camera decoding + Open Food Facts API |
| Hosting | Vercel |
| Tests | Vitest (date/expiry logic) |

## Project structure

```
src/
  app/
    (protected)/today|stock|alerts|settings   # the app (auth-gated)
    login/ signup/ onboarding/ invite/[token]/
    auth/callback/                            # email confirmation / code exchange
  components/  AppContext (data + actions), AppShell, AddIngredientDialog, Branding…
  lib/         dates.ts (+ tests), barcode.ts, types.ts, supabase/ (browser/server/middleware)
supabase/migrations/   # SQL that is live on the fresho Supabase project
docs/V1_PLAN.md        # the v1 plan and locked decisions
```

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + publishable key
npm run dev                  # http://localhost:3000
```

```bash
npm test          # unit tests
npm run typecheck # tsc --noEmit
npm run build     # production build
```

## Supabase

- Project: **fresho** (`gfgkjpefiyahckulrqbf`, eu-west-1)
- Tables: `profiles`, `businesses`, `memberships`, `business_invites`, `ingredients`,
  `barcode_products`, `alerts`, `activity_log` — all with RLS; users only see businesses
  they belong to (via `is_business_member()` security-definer helpers)
- Triggers: profile-on-signup, owner-membership-on-business, 10-item free limit,
  alert sync on ingredient change, `updated_at` maintenance
- RPCs: `refresh_business_alerts`, `accept_business_invite`
- Migrations in `supabase/migrations/` mirror what is applied live.

**Auth note:** email auto-confirm is enabled for v1 because Supabase's built-in mailer is
rate-limited to a couple of emails/hour and would strand signups. Before public launch,
configure custom SMTP in Supabase and switch *Confirm email* back on.

**Security note:** only the publishable (anon) key ships to the browser. The service-role key
must never be added to this frontend — RLS is the security boundary.

## Deployment (Vercel)

The `fresho` Vercel project is linked to this repo. Required env vars (Production + Preview):

- `NEXT_PUBLIC_SUPABASE_URL` = `https://gfgkjpefiyahckulrqbf.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the project's publishable key

Push to `main` → Vercel builds and deploys automatically.
Live: https://getfresho.vercel.app — if visitors hit a Vercel login wall, turn off
**Deployment Protection** in the Vercel project settings (the team default protects all
non-custom domains).

## Deliberately not in v1

Email/push alert digests, Stripe checkout for Fresho Plus, multi-business accounts, offline
sync, waste/cost analytics. See `docs/V1_PLAN.md` for the roadmap.
