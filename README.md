# ATHAR | أثر — Luxury Perfumes & Gifts E-Commerce Platform

A full-stack, bilingual (**Arabic RTL / English LTR**) luxury e-commerce storefront and merchant operations console built with **Next.js 16 (App Router + Cache Components / PPR)**, **React 19**, **TypeScript**, **Drizzle ORM**, **Neon PostgreSQL**, **Better Auth**, and **Private Vercel Blob** storage.

---

## Key Features & Engineering Highlights

### Storefront Experience

- **Bilingual RTL/LTR Architecture (`next-intl` + `next/root-params`):** Seamless switching between Arabic and English with logical CSS properties (`ms-*`, `pe-*`, `text-start`, `rtl:*`) and isolated bidirectional rendering for prices, phone numbers, and SKUs.
- **Next.js 16 Cache Components & PPR:** Public catalog queries (`getActiveCategories`, `getFeaturedProducts`, `getShopProducts`, `getProductBySlug`) use `"use cache"`, `cacheLife`, and `cacheTag`, with instant read-your-own-writes invalidation via `updateTag` + `revalidatePath`.
- **Interactive Shopping & Checkout Flow:**
  - Multi-variant fragrance selector (50ml / 100ml / Luxury Gift Coffret) with live stock badges and olfactory pyramid notes.
  - Persistent guest shopping bag with server-validated discount coupons (`minOrderCents`, `maxDiscountCents`, `maxUses`, expiration).
  - Guest checkout supporting **Cash on Delivery (COD)** and **Bank Transfer / Local Wallet** with receipt screenshot upload.
  - Self-service **Order Tracking** (`/track-order`) verified by order reference number + last 7 digits of the customer's phone number.
- **Modular WhatsApp Notification Layer (`src/lib/whatsapp.ts`):** Pre-filled bilingual WhatsApp links for both post-checkout store confirmation and merchant-to-customer status alerts across all order stages.

### Backend & Security Architecture

- **Atomic Inventory & Order Snapshots (`src/actions/checkout.ts`, `src/actions/admin.ts`):**
  - Checkout executes inside a PostgreSQL transaction using atomic conditional updates (`stock = stock - qty WHERE stock >= qty`) to prevent race-condition overselling.
  - Order items store immutable historical snapshots (product name, variant label, SKU, image, unit price) so future catalog edits never alter past invoices.
  - Cancelling or refunding an order automatically restores variant stock and releases coupon usage inside a transaction (and re-deducts safely if re-activated).
- **Private Vercel Blob Proxy + Zero-Orphan Cleanup (`src/lib/blob.ts`, `src/app/api/blob/[...pathname]/route.ts`):**
  - All uploads target a **Private** Vercel Blob store.
  - Catalog images (`products/*`, `categories/*`) stream through a first-party proxy with 1-year `immutable` caching, while customer bank receipts (`receipts/*`) are strictly gated behind `requireAdmin()` with `Cache-Control: private, no-store`.
  - Receipt replacements and removals are authorized via HMAC-SHA256 capability tokens (`crypto.timingSafeEqual`) so old blobs are deleted immediately without allowing unauthorized deletions.
- **Role-Based Admin Authentication (`Better Auth`):**
  - Dual-layer defense: edge cookie gate in `src/proxy.ts` + server-side session & `role === "admin"` verification in `requireAdmin()` on every admin query, action, and route handler.

### Merchant Console (`/admin`)

- **Live Overview Dashboard:** Uncached real-time KPIs (Revenue, Active Orders, Low-Stock Variant Alerts, Active Fragrances) and a 6-month revenue area chart (`Recharts`).
- **Orders Pipeline:** Filter by status, inspect private bank transfer receipts, confirm payments, update delivery stages, and notify customers via WhatsApp in one click.
- **Products, Variants, Categories & Coupons CRUD:** Transactional React 19 `useActionState` Server Action forms with direct multi-image uploads to Vercel Blob.

---

## Tech Stack

| Layer          | Technology                                                                              |
| :------------- | :-------------------------------------------------------------------------------------- |
| Framework      | Next.js 16.5 (App Router, Cache Components, Turbopack)                                  |
| UI & Styling   | React 19, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide Icons, Recharts, Sonner |
| i18n           | `next-intl` v4 (`/ar`, `/en`) with native `next/root-params`                            |
| Database & ORM | Neon Serverless PostgreSQL + Drizzle ORM                                                |
| Authentication | Better Auth (email/password + HTTP-only cookies + RBAC)                                 |
| Object Storage | Vercel Blob (Private Store + First-Party Streaming Proxy)                               |
| Validation     | Zod v4                                                                                  |

---

## Project Structure

```text
athar-store/
├── docs/
│   └── preview/                        # Store screenshots here for README preview
├── messages/
│   ├── ar.json                         # Arabic (RTL) translations
│   └── en.json                         # English (LTR) translations
├── public/
│   └── images/                         # Static fallback & seeded product images
├── src/
│   ├── proxy.ts                        # Next.js 16 Proxy: next-intl + /admin cookie gate
│   ├── app/
│   │   ├── [locale]/                   # Localized App Router (/ar, /en)
│   │   │   ├── layout.tsx              # Root locale layout + CartProvider + Toaster
│   │   │   ├── page.tsx                # Luxury storefront homepage
│   │   │   ├── shop/                   # Filterable catalog (URL searchParams)
│   │   │   ├── products/[slug]/        # Product detail, olfactory notes & JSON-LD SEO
│   │   │   ├── checkout/               # Guest checkout (COD & Bank Transfer receipt)
│   │   │   ├── track-order/            # Self-service order tracking
│   │   │   ├── login/                  # Merchant sign-in page
│   │   │   └── admin/                  # Protected Merchant Console
│   │   │       ├── layout.tsx          # AdminProtectedShell (Suspense + role === "admin")
│   │   │       ├── page.tsx            # Real-time KPIs & revenue chart
│   │   │       ├── orders/             # Orders pipeline, receipt inspection & WhatsApp
│   │   │       ├── products/           # Products & variants CRUD + Blob uploads
│   │   │       ├── categories/         # Categories CRUD
│   │   │       └── coupons/            # Discount coupons CRUD
│   │   └── api/
│   │       ├── auth/[...all]/route.ts          # Better Auth catch-all handler
│   │       ├── admin/upload-url/route.ts       # Admin-gated Blob upload & delete
│   │       ├── upload-receipt/route.ts         # Scoped guest bank receipt upload
│   │       └── blob/[...pathname]/route.ts     # Private Vercel Blob streaming proxy
│   ├── actions/
│   │   ├── auth.ts                     # Server Actions for login & logout
│   │   ├── checkout.ts                 # Atomic transactional checkout & coupon validation
│   │   └── admin.ts                    # Admin CRUD, order lifecycle & stock restoration
│   ├── data/
│   │   └── catalog.ts                  # Cached catalog queries ("use cache" + cacheTag)
│   ├── db/
│   │   ├── index.ts                    # Neon HTTP + Drizzle client
│   │   ├── schema.ts                   # Enums, 7 core tables, relations & inferred types
│   │   ├── auth-schema.ts              # Better Auth tables (user, session, account, verification)
│   │   └── seed.ts                     # Idempotent catalog & admin seed script
│   ├── components/
│   │   ├── store/                      # StoreNavbar, CartProvider, CheckoutClient, Product UI
│   │   ├── admin/                      # AdminSidebar, ImageUploader, charts & forms
│   │   ├── auth/                       # LoginForm
│   │   └── ui/                         # shadcn/ui primitives
│   ├── i18n/
│   │   ├── routing.ts                  # Supported locales (ar, en) & prefix rules
│   │   ├── navigation.ts               # Locale-aware Link, redirect, useRouter
│   │   └── request.ts                  # next-intl server request config
│   └── lib/
│       ├── auth.ts                     # Better Auth server config + trustedOrigins
│       ├── auth-client.ts              # Better Auth React client helpers
│       ├── auth-guard.ts               # getServerSession() & requireAdmin()
│       ├── blob.ts                     # Private Blob validation & safe deletion
│       ├── pricing.ts                  # Shipping cities & free-shipping thresholds
│       ├── format.ts                   # Locale-aware currency & date formatting
│       └── whatsapp.ts                 # Bilingual WhatsApp notification link builder
├── drizzle.config.ts                   # Drizzle Kit config (Neon PostgreSQL)
├── next.config.ts                      # Next.js 16 config (cacheComponents, images, next-intl)
├── pnpm-workspace.yaml                 # Approved native build scripts for pnpm
└── .env.example                        # Environment variables template
```

## Local Development

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```env
DATABASE_URL=
DATABASE_URL_UNPOOLED=
BLOB_READ_WRITE_TOKEN=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_STORE_WHATSAPP=218930226395
ADMIN_NAME="Mohamed Abdalla"
ADMIN_EMAIL=admin@athar.store
ADMIN_PASSWORD=your-strong-password
```

### 3. Push Schema & Seed Database

```bash
pnpm run db:push
pnpm run db:seed
```

### 4. Start Dev Server

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the storefront and `/ar/admin` (or `/en/admin`) for the merchant console.
