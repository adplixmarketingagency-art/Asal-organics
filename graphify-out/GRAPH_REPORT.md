# Graph Report - Asal  (2026-11-23)

## Corpus Check
- 126 files · ~44,117 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: .css 8, (none) 2, .jsonc 1)

## Summary
- 678 nodes · 1842 edges · 28 communities (25 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 54 edges (avg confidence: 0.85)
- Token cost: 302,177 input · 900 output

## Graph Freshness
- Built from commit: `8af39ed1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Auth & Session Routes
- Storefront & Checkout Pages
- Product Catalogue UI
- app/layout.tsx
- Payment Orders & Verification
- admin-custom-recipe.test.mjs
- package.json
- Admin Dashboard & Orders
- Docs & API Surface
- Cloudflare Deploy Tooling
- TypeScript Config
- Apple Touch Icon & Brand
- Admin Layout Shell
- CartProvider.tsx
- admin-auth.ts
- Next.js Agent Rules
- Favicon & Brand Motif
- Razorpay Type Definitions
- seo.ts
- [id]/page.tsx
- Storefront.tsx
- dependencies
- seo.test.mjs
- scripts
- check-seo.mjs
- build.test.mjs

## God Nodes (most connected - your core abstractions)
1. `AdminError` - 24 edges
2. `lucide-react` - 24 edges
3. `next` - 23 edges
4. `withDatabase()` - 22 edges
5. `useCart()` - 20 edges
6. `isRecord()` - 20 edges
7. `cloudflareDatabase()` - 19 edges
8. `usesD1()` - 19 edges
9. `getProductVariant()` - 19 edges
10. `StorefrontDialogs()` - 19 edges

## Surprising Connections (you probably didn't know these)
- `fixture()` --calls--> `createAdminHandlers()`  [EXTRACTED]
  tests/admin.test.mjs → src/lib/admin-handlers.ts
- `fixture()` --calls--> `createPaymentHandlers()`  [EXTRACTED]
  tests/payments.test.mjs → src/lib/payment-handlers.ts
- `fixture()` --calls--> `createCustomMasalaHandler()`  [EXTRACTED]
  tests/custom-masala-requests.test.mjs → src/lib/custom-masala-handlers.ts
- `price()` --calls--> `getCartSummary()`  [EXTRACTED]
  tests/checkout-pricing.test.mjs → src/lib/cart.ts
- `price()` --calls--> `getCheckoutPricing()`  [EXTRACTED]
  tests/checkout-pricing.test.mjs → src/lib/checkout-pricing.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Cloudflare Workers Build and Deploy Pipeline** — readme_cloudflare_git_integration, readme_opennext_build, readme_opennext_cloudflare_adapter, readme_wrangler, readme_cloudflare_workers_deployment [EXTRACTED 1.00]
- **Razorpay Checkout Payment Flow** — readme_checkout_route, readme_api_checkout, readme_api_create_order, readme_api_verify_payment, readme_api_payments_config, readme_razorpay_standard_checkout [EXTRACTED 1.00]
- **Search Visibility Setup** — readme_route_seo_metadata, readme_website_organization_structured_data, readme_robots_sitemap_routes, readme_google_search_console [EXTRACTED 1.00]

## Communities (28 total, 3 thin omitted)

### Community 0 - "Auth & Session Routes"
Cohesion: 0.06
Nodes (60): miniflare, POST, POST(), dynamic, handlers, dynamic, GET, AdminError (+52 more)

### Community 1 - "Storefront & Checkout Pages"
Cohesion: 0.07
Nodes (57): dynamic, POST, metadata, Page(), metadata, Page(), CartPage(), useCart() (+49 more)

### Community 2 - "Product Catalogue UI"
Cohesion: 0.11
Nodes (41): lucide-react, react, ProductPage(), Catalogue(), categories, CategorySelector(), HeritageIllustration(), Modal() (+33 more)

### Community 3 - "app/layout.tsx"
Cohesion: 0.13
Nodes (11): CreditsPage(), metadata, lora, manrope, metadata, RootLayout(), tamil, BrandIntro() (+3 more)

### Community 4 - "Payment Orders & Verification"
Cohesion: 0.07
Nodes (42): POST, runtime, POST, runtime, POST, runtime, POST, runtime (+34 more)

### Community 5 - "admin-custom-recipe.test.mjs"
Cohesion: 0.24
Nodes (8): typescript@^5.8.0, typescript, escapeHtml(), loadTsxComponent(), recipe, renderElement(), require, source()

### Community 6 - "package.json"
Cohesion: 0.15
Nodes (16): devDependencies, miniflare@5.20261101.0-beta, @types/node@^22.0.0, @types/pg@^8.23.1, @types/react@^19.0.0, @types/react-dom@^19.0.0, wrangler@^4.156.1, name (+8 more)

### Community 7 - "Admin Dashboard & Orders"
Cohesion: 0.11
Nodes (23): AdminCustomerDetails(), AdminCustomRecipe(), money(), rate(), AdminOrders(), action(), signOut(), api() (+15 more)

### Community 8 - "Docs & API Surface"
Cohesion: 0.07
Nodes (35): docs/catalogue.md (Catalogue Pricing Details), docs/checkout.md (Checkout Integration Notes), docs/design-assets.md (Design Asset Provenance), docs/design.md (Design Direction), docs/payments.md (Payments Launch Guide), docs/seo.md (Indexing Checklist), POST /api/checkout, POST /api/create-order (+27 more)

### Community 9 - "Cloudflare Deploy Tooling"
Cohesion: 0.10
Nodes (11): buildEnv, deployEnv, root, root, child, email, key, salt (+3 more)

### Community 10 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 12 - "Apple Touch Icon & Brand"
Cohesion: 0.33
Nodes (6): Asal Application, Asal Brand Icon, Dark Green and Gold Color Palette, Droplet Logo Motif, Honey Brand Concept, Next.js App Router Apple Touch Icon Convention

### Community 13 - "Admin Layout Shell"
Cohesion: 0.25
Nodes (3): next, metadata, viewport

### Community 14 - "CartProvider.tsx"
Cohesion: 0.13
Nodes (33): headers, POST(), CartContext, CartProvider(), CustomMasalaDraft, useCartState(), addItem(), commit() (+25 more)

### Community 15 - "admin-auth.ts"
Cohesion: 0.07
Nodes (37): server-only, dynamic, OrdersPage(), dynamic, POST, dynamic, POST, POST() (+29 more)

### Community 16 - "Next.js Agent Rules"
Cohesion: 0.67
Nodes (3): generate-agent-files.js, next dev, Next.js Bundled Docs Guides (node_modules/next/dist/docs/)

### Community 18 - "Favicon & Brand Motif"
Cohesion: 0.67
Nodes (4): Asal Brand Icon, Asal Product Brand, Honey Drop Visual Motif, Site Favicon and App Icon Usage

### Community 20 - "seo.ts"
Cohesion: 0.24
Nodes (12): metadata, WoodPressedOils(), Home(), metadata, homeDescription, homeTitle, publicPageMetadata(), serializeJsonLd() (+4 more)

### Community 21 - "[id]/page.tsx"
Cohesion: 0.19
Nodes (7): dynamicParams, generateMetadata(), productForPage(), Props, productImages, products, productDescription()

### Community 22 - "Storefront.tsx"
Cohesion: 0.31
Nodes (10): Editorial(), faqs, NammalvarStory(), Kolam(), KolamDivider(), getMobileLayout(), getServerLayout(), Storefront() (+2 more)

### Community 23 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, jose@^6.2.16, lucide-react@^0.468.0, next@^16.0.0, pg@^8.23.1, razorpay@^2.9.8, react@^19.2.0, react-dom@^19.2.0 (+5 more)

### Community 24 - "seo.test.mjs"
Cohesion: 0.36
Nodes (6): robots(), sitemap(), productBreadcrumbs(), productPath(), siteUrl, woodOilsPath

### Community 25 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, build:cloudflare, build:next, deploy, dev, preview, seo:check (+3 more)

### Community 26 - "check-seo.mjs"
Cohesion: 0.22
Nodes (5): descriptions, htmlByPath, publicPaths, sitemapUrls, titles

### Community 27 - "build.test.mjs"
Cohesion: 0.29
Nodes (5): config, config, @opennextjs/cloudflare@^1.20.15, @opennextjs/cloudflare, { scripts }

## Ambiguous Edges - Review These
- `Droplet Logo Motif` → `Honey Brand Concept`  [AMBIGUOUS]
  src/app/apple-icon.png · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept`, `Next.js App Router Apple Touch Icon Convention`, `Next.js Bundled Docs Guides (node_modules/next/dist/docs/)` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 221 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Admin Layout Shell` to `Storefront & Checkout Pages`, `Product Catalogue UI`, `app/layout.tsx`, `package.json`, `admin-auth.ts`, `seo.ts`, `[id]/page.tsx`, `Storefront.tsx`, `dependencies`, `seo.test.mjs`, `build.test.mjs`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **What connects `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth & Session Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.063003663003663 - nodes in this community are weakly interconnected._
- **Why does `server-only` connect `admin-auth.ts` to `Auth & Session Routes`, `Storefront & Checkout Pages`, `Payment Orders & Verification`, `package.json`, `dependencies`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `Storefront & Checkout Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.06526806526806526 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Product Catalogue UI` to `Storefront & Checkout Pages`, `app/layout.tsx`, `package.json`, `Admin Dashboard & Orders`, `CartProvider.tsx`, `admin-auth.ts`, `[id]/page.tsx`, `Storefront.tsx`, `dependencies`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Droplet Logo Motif` and `Honey Brand Concept`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._