# Graph Report - Asal  (2026-12-01)

## Corpus Check
- 158 files · ~73,621 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 3, .jsonc 1)

## Summary
- 859 nodes · 2358 edges · 40 communities (33 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 70 edges (avg confidence: 0.85)
- Token cost: 302,177 input · 900 output

## Graph Freshness
- Built from commit: `77e3d41d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- admin-d1.test.mjs
- login/route.ts
- CustomMasalaCheckout.tsx
- [id]/page.tsx
- logout/route.ts
- admin-custom-recipe.test.mjs
- package.json
- Admin Dashboard & Orders
- Docs & API Surface
- Cloudflare Deploy Tooling
- TypeScript Config
- custom-masala-handlers.ts
- Apple Touch Icon & Brand
- products.ts
- CartProvider.tsx
- owner-session.ts
- Next.js Agent Rules
- Favicon & Brand Motif
- Razorpay Type Definitions
- customer-acknowledgement.ts
- PrivacyProvider.tsx
- orders/route.ts
- dependencies
- scripts
- payment-handlers.ts
- @opennextjs/cloudflare
- StorefrontDialogs.tsx
- ref_node_assert
- adminFailure
- app/layout.tsx
- privacy-consent.test.mjs
- AdminError
- Storefront.tsx
- order-notifications.ts
- checkout.ts
- check-seo.mjs
- admin.test.mjs
- payment-request-limits.test.mjs
- [id]/route.ts

## God Nodes (most connected - your core abstractions)
1. `AdminError` - 29 edges
2. `withDatabase()` - 27 edges
3. `next` - 27 edges
4. `lucide-react` - 26 edges
5. `cloudflareDatabase()` - 23 edges
6. `usesD1()` - 23 edges
7. `server-only` - 23 edges
8. `buildCustomerAcknowledgement()` - 21 edges
9. `useCart()` - 20 edges
10. `Storefront()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `fixture()` --calls--> `createCustomMasalaHandler()`  [EXTRACTED]
  tests/custom-masala-requests.test.mjs → src/lib/custom-masala-handlers.ts
- `fixture()` --calls--> `createRazorpayWebhookHandler()`  [EXTRACTED]
  tests/webhooks.test.mjs → src/lib/webhook-handlers.ts
- `fetch()` --calls--> `boundWorkerRequest()`  [EXTRACTED]
  worker.js → src/lib/worker-request.ts
- `price()` --calls--> `getCartSummary()`  [EXTRACTED]
  tests/checkout-pricing.test.mjs → src/lib/cart.ts
- `grant()` --calls--> `setMetaConsent()`  [EXTRACTED]
  tests/meta-pixel.test.mjs → src/lib/meta-pixel.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Cloudflare Workers Build and Deploy Pipeline** — readme_cloudflare_git_integration, readme_opennext_build, readme_opennext_cloudflare_adapter, readme_wrangler, readme_cloudflare_workers_deployment [EXTRACTED 1.00]
- **Razorpay Checkout Payment Flow** — readme_checkout_route, readme_api_checkout, readme_api_create_order, readme_api_verify_payment, readme_api_payments_config, readme_razorpay_standard_checkout [EXTRACTED 1.00]
- **Search Visibility Setup** — readme_route_seo_metadata, readme_website_organization_structured_data, readme_robots_sitemap_routes, readme_google_search_console [EXTRACTED 1.00]

## Communities (40 total, 7 thin omitted)

### Community 0 - "admin-d1.test.mjs"
Cohesion: 0.08
Nodes (52): miniflare, server-only, getAdminOrder(), listAdminOrders(), updateFulfillment(), validateTransition(), cloudflareDatabase(), D1Result (+44 more)

### Community 2 - "CustomMasalaCheckout.tsx"
Cohesion: 0.07
Nodes (51): lucide-react, next, react, metadata, viewport, metadata, Page(), metadata (+43 more)

### Community 3 - "[id]/page.tsx"
Cohesion: 0.13
Nodes (26): metadata, WoodPressedOils(), metadata, Home(), metadata, dynamicParams, generateMetadata(), productForPage() (+18 more)

### Community 5 - "admin-custom-recipe.test.mjs"
Cohesion: 0.24
Nodes (8): typescript@^5.8.0, typescript, escapeHtml(), loadTsxComponent(), recipe, renderElement(), require, source()

### Community 6 - "package.json"
Cohesion: 0.15
Nodes (16): devDependencies, miniflare@5.20261101.0-beta, @types/node@^22.0.0, @types/pg@^8.23.1, @types/react@^19.0.0, @types/react-dom@^19.0.0, wrangler@^4.156.1, name (+8 more)

### Community 7 - "Admin Dashboard & Orders"
Cohesion: 0.10
Nodes (27): dynamic, OrdersPage(), AdminCustomerDetails(), AdminCustomRecipe(), money(), rate(), AdminInstall(), AdminLogin() (+19 more)

### Community 8 - "Docs & API Surface"
Cohesion: 0.07
Nodes (35): docs/catalogue.md (Catalogue Pricing Details), docs/checkout.md (Checkout Integration Notes), docs/design-assets.md (Design Asset Provenance), docs/design.md (Design Direction), docs/payments.md (Payments Launch Guide), docs/seo.md (Indexing Checklist), POST /api/checkout, POST /api/create-order (+27 more)

### Community 9 - "Cloudflare Deploy Tooling"
Cohesion: 0.08
Nodes (14): buildEnv, deployEnv, root, root, child, email, key, salt (+6 more)

### Community 10 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 11 - "custom-masala-handlers.ts"
Cohesion: 0.08
Nodes (19): dynamic, POST, POST, runtime, createCustomMasalaHandler(), headers, json(), CustomMasalaRequest (+11 more)

### Community 12 - "Apple Touch Icon & Brand"
Cohesion: 0.33
Nodes (6): Asal Application, Asal Brand Icon, Dark Green and Gold Color Palette, Droplet Logo Motif, Honey Brand Concept, Next.js App Router Apple Touch Icon Convention

### Community 13 - "products.ts"
Cohesion: 0.15
Nodes (19): Catalogue(), categories, CategorySelector(), HeritageIllustration(), categoryImages, catalogueMaxPrice, catalogueMinPrice, Category (+11 more)

### Community 14 - "CartProvider.tsx"
Cohesion: 0.21
Nodes (23): CartContext, CartProvider(), CustomMasalaDraft, useCartState(), addItem(), commit(), onStorage(), read() (+15 more)

### Community 15 - "owner-session.ts"
Cohesion: 0.17
Nodes (17): keySets, requireAdmin(), Database, dependencies, allowLogin(), createOwnerSession(), derivePassword(), OWNER_COOKIE (+9 more)

### Community 16 - "Next.js Agent Rules"
Cohesion: 0.67
Nodes (3): generate-agent-files.js, next dev, Next.js Bundled Docs Guides (node_modules/next/dist/docs/)

### Community 18 - "Favicon & Brand Motif"
Cohesion: 0.67
Nodes (4): Asal Brand Icon, Asal Product Brand, Honey Drop Visual Motif, Site Favicon and App Icon Usage

### Community 20 - "customer-acknowledgement.ts"
Cohesion: 0.14
Nodes (36): buildCustomerAcknowledgement(), CustomerAcknowledgementJob, CustomerAcknowledgementParams, CustomerAcknowledgementResult, customerDetails(), CustomerEmailConfig, customerEmailConfig(), decoded() (+28 more)

### Community 21 - "PrivacyProvider.tsx"
Cohesion: 0.11
Nodes (26): CookiePreferences(), PrivacyContext, PrivacyContextValue, PrivacyControls(), PrivacyProvider(), expire(), read(), setMarketing() (+18 more)

### Community 23 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, lucide-react@^0.468.0, next@16.4.5, pg@^8.23.1, razorpay@^2.9.8, react@^19.2.0, react-dom@^19.2.0, server-only@^0.0.1 (+3 more)

### Community 25 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, build:cloudflare, build:next, deploy, dev, preview, seo:check (+3 more)

### Community 26 - "payment-handlers.ts"
Cohesion: 0.07
Nodes (39): POST, runtime, POST, runtime, POST, runtime, POST, runtime (+31 more)

### Community 27 - "@opennextjs/cloudflare"
Cohesion: 0.50
Nodes (3): config, @opennextjs/cloudflare@1.20.19, @opennextjs/cloudflare

### Community 29 - "StorefrontDialogs.tsx"
Cohesion: 0.25
Nodes (20): ProductPage(), ProductCard(), ProductImage(), ProductImagePlaceholder(), ProductPurchase(), QuantityStepper(), CatalogueGuide(), ProductResults() (+12 more)

### Community 30 - "ref_node_assert"
Cohesion: 0.15
Nodes (6): config, getCheckoutPricing(), isEdibleOil(), manifest, { scripts }, price()

### Community 31 - "adminFailure"
Cohesion: 0.22
Nodes (10): POST, POST(), adminFailure(), adminJson(), readAdminBody(), createAdminHandlers(), validOrderId(), createOwnerHandlers() (+2 more)

### Community 32 - "app/layout.tsx"
Cohesion: 0.13
Nodes (11): CreditsPage(), lora, manrope, metadata, RootLayout(), tamil, metadata, PrivacyPage() (+3 more)

### Community 33 - "privacy-consent.test.mjs"
Cohesion: 0.16
Nodes (13): headers, POST(), prepareCheckoutReview(), customer, payload, body, customer, orderConsent (+5 more)

### Community 34 - "AdminError"
Cohesion: 0.19
Nodes (18): POST(), AdminError, dependencies, orderQuery(), processAcknowledgements(), completeNotification(), retryNotification(), completeNotification() (+10 more)

### Community 35 - "Storefront.tsx"
Cohesion: 0.23
Nodes (10): Editorial(), faqs, NammalvarStory(), Kolam(), KolamDivider(), getMobileLayout(), getServerLayout(), Storefront() (+2 more)

### Community 36 - "order-notifications.ts"
Cohesion: 0.28
Nodes (7): claimNotification(), claimNotification(), deliveryForOrder(), escapeHtml(), PaidOrderSummary, sellerOrderEmail(), order

### Community 38 - "checkout.ts"
Cohesion: 0.16
Nodes (17): fields, focusFirstError(), submit(), submit(), isRecord(), CheckoutDetails, CheckoutErrors, CheckoutReview (+9 more)

### Community 40 - "check-seo.mjs"
Cohesion: 0.22
Nodes (5): descriptions, htmlByPath, publicPaths, sitemapUrls, titles

### Community 41 - "admin.test.mjs"
Cohesion: 0.20
Nodes (7): jose@^6.2.16, jose, adminConfig(), sendNotification(), config, env, jwks

## Ambiguous Edges - Review These
- `Droplet Logo Motif` → `Honey Brand Concept`  [AMBIGUOUS]
  src/app/apple-icon.png · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept`, `Next.js App Router Apple Touch Icon Convention`, `Next.js Bundled Docs Guides (node_modules/next/dist/docs/)` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 285 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `server-only` connect `admin-d1.test.mjs` to `AdminError`, `order-notifications.ts`, `package.json`, `custom-masala-handlers.ts`, `owner-session.ts`, `customer-acknowledgement.ts`, `dependencies`, `payment-handlers.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **What connects `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `admin-d1.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07645875251509054 - nodes in this community are weakly interconnected._
- **Why does `next` connect `CustomMasalaCheckout.tsx` to `app/layout.tsx`, `[id]/page.tsx`, `Storefront.tsx`, `package.json`, `Admin Dashboard & Orders`, `PrivacyProvider.tsx`, `dependencies`, `@opennextjs/cloudflare`, `StorefrontDialogs.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `CustomMasalaCheckout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06664198445020363 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `CustomMasalaCheckout.tsx` to `app/layout.tsx`, `[id]/page.tsx`, `Storefront.tsx`, `package.json`, `Admin Dashboard & Orders`, `products.ts`, `CartProvider.tsx`, `dependencies`, `StorefrontDialogs.tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Droplet Logo Motif` and `Honey Brand Concept`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._