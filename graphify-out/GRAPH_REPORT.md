# Graph Report - Asal  (2026-12-01)

## Corpus Check
- 158 files · ~73,853 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 3, .jsonc 1)

## Summary
- 861 nodes · 2360 edges · 41 communities (35 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 70 edges (avg confidence: 0.85)
- Token cost: 302,177 input · 900 output

## Graph Freshness
- Built from commit: `15a9dc29`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- admin-d1.test.mjs
- CheckoutPage.tsx
- checkout-pricing.ts
- [id]/page.tsx
- payments.test.mjs
- BrandWordmark.tsx
- package.json
- AdminOrders.tsx
- Docs & API Surface
- worker-request-runtime.test.mjs
- TypeScript Config
- webhook-handlers.ts
- Apple Touch Icon & Brand
- products.ts
- checkout.ts
- customer-notifications.ts
- Next.js Agent Rules
- Favicon & Brand Motif
- Razorpay Type Definitions
- customer-acknowledgement.ts
- PrivacyProvider.tsx
- server-only
- dependencies
- webhooks.test.mjs
- scripts
- payment-handlers.ts
- @opennextjs/cloudflare
- razorpay.ts
- StorefrontDialogs.tsx
- set-owner-password.mjs
- adminFailure
- app/layout.tsx
- admin/layout.tsx
- order-notifications.ts
- Storefront.tsx
- Statement
- admin-orders.ts
- check-seo.mjs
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
- `fixture()` --calls--> `createPaymentHandlers()`  [EXTRACTED]
  tests/payments.test.mjs → src/lib/payment-handlers.ts
- `grant()` --calls--> `setMetaConsent()`  [EXTRACTED]
  tests/meta-pixel.test.mjs → src/lib/meta-pixel.ts
- `fixture()` --calls--> `createCustomMasalaHandler()`  [EXTRACTED]
  tests/custom-masala-requests.test.mjs → src/lib/custom-masala-handlers.ts
- `fixture()` --calls--> `createRazorpayWebhookHandler()`  [EXTRACTED]
  tests/webhooks.test.mjs → src/lib/webhook-handlers.ts
- `fetch()` --calls--> `boundWorkerRequest()`  [EXTRACTED]
  worker.js → src/lib/worker-request.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Cloudflare Workers Build and Deploy Pipeline** — readme_cloudflare_git_integration, readme_opennext_build, readme_opennext_cloudflare_adapter, readme_wrangler, readme_cloudflare_workers_deployment [EXTRACTED 1.00]
- **Razorpay Checkout Payment Flow** — readme_checkout_route, readme_api_checkout, readme_api_create_order, readme_api_verify_payment, readme_api_payments_config, readme_razorpay_standard_checkout [EXTRACTED 1.00]
- **Search Visibility Setup** — readme_route_seo_metadata, readme_website_organization_structured_data, readme_robots_sitemap_routes, readme_google_search_console [EXTRACTED 1.00]

## Communities (41 total, 6 thin omitted)

### Community 0 - "admin-d1.test.mjs"
Cohesion: 0.30
Nodes (16): getAdminOrder(), listAdminOrders(), usesD1(), allowCustomMasalaRequest(), saveCustomMasalaRequest(), processNotifications(), attachRazorpayOrder(), createPendingOrder() (+8 more)

### Community 1 - "CheckoutPage.tsx"
Cohesion: 0.22
Nodes (13): lucide-react, next, react, metadata, Page(), InstallEvent, CartPage(), useCart() (+5 more)

### Community 2 - "checkout-pricing.ts"
Cohesion: 0.08
Nodes (32): dynamic, POST, CustomMasalaCard(), CustomMasalaMenu(), CartSummary, CatalogueCheckoutPricing, DELIVERY_CHARGE_PAISE, deliveryNote (+24 more)

### Community 3 - "[id]/page.tsx"
Cohesion: 0.17
Nodes (21): metadata, WoodPressedOils(), Home(), metadata, generateMetadata(), robots(), sitemap(), productBreadcrumbs() (+13 more)

### Community 4 - "payments.test.mjs"
Cohesion: 0.14
Nodes (15): foodLabelReview, paymentConfig(), PaymentConfig, signPaymentOrder(), captured, checkout, config, confirmation() (+7 more)

### Community 5 - "BrandWordmark.tsx"
Cohesion: 0.25
Nodes (4): root, brandFlourishPath, brandLetterPaths, oilDropPath

### Community 6 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, miniflare@5.20261101.0-beta, @types/node@^22.0.0, @types/pg@^8.23.1, @types/react@^19.0.0, @types/react-dom@^19.0.0, typescript@^5.8.0, wrangler@^4.156.1 (+11 more)

### Community 7 - "AdminOrders.tsx"
Cohesion: 0.06
Nodes (41): dynamic, OrdersPage(), dynamic, POST, dynamic, POST, AdminCustomerDetails(), AdminCustomRecipe() (+33 more)

### Community 8 - "Docs & API Surface"
Cohesion: 0.07
Nodes (35): docs/catalogue.md (Catalogue Pricing Details), docs/checkout.md (Checkout Integration Notes), docs/design-assets.md (Design Asset Provenance), docs/design.md (Design Direction), docs/payments.md (Payments Launch Guide), docs/seo.md (Indexing Checklist), POST /api/checkout, POST /api/create-order (+27 more)

### Community 9 - "worker-request-runtime.test.mjs"
Cohesion: 0.16
Nodes (6): buildEnv, deployEnv, root, root, source(), transpile()

### Community 10 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 11 - "webhook-handlers.ts"
Cohesion: 0.16
Nodes (6): BodyTooLargeError, readBoundedBody(), dependencies, headers, boundWorkerRequest(), fetch()

### Community 12 - "Apple Touch Icon & Brand"
Cohesion: 0.33
Nodes (6): Asal Application, Asal Brand Icon, Dark Green and Gold Color Palette, Droplet Logo Motif, Honey Brand Concept, Next.js App Router Apple Touch Icon Convention

### Community 13 - "products.ts"
Cohesion: 0.06
Nodes (35): config, Catalogue(), categories, CategorySelector(), HeritageIllustration(), categoryImages, productImages, canAddToBag() (+27 more)

### Community 14 - "checkout.ts"
Cohesion: 0.07
Nodes (60): headers, POST(), metadata, Page(), CartContext, CartProvider(), CustomMasalaDraft, useCartState() (+52 more)

### Community 15 - "customer-notifications.ts"
Cohesion: 0.21
Nodes (10): AcknowledgementJob, acknowledgementRetryAllowed(), claimAcknowledgement(), completeAcknowledgement(), Config, CUSTOMER_ACK_KIND, dependencies, processAcknowledgements() (+2 more)

### Community 16 - "Next.js Agent Rules"
Cohesion: 0.67
Nodes (3): generate-agent-files.js, next dev, Next.js Bundled Docs Guides (node_modules/next/dist/docs/)

### Community 18 - "Favicon & Brand Motif"
Cohesion: 0.67
Nodes (4): Asal Brand Icon, Asal Product Brand, Honey Drop Visual Motif, Site Favicon and App Icon Usage

### Community 20 - "customer-acknowledgement.ts"
Cohesion: 0.11
Nodes (42): buildCustomerAcknowledgement(), CustomerAcknowledgementJob, CustomerAcknowledgementParams, CustomerAcknowledgementResult, CustomerDelivery, customerDetails(), CustomerEmailConfig, customerEmailConfig() (+34 more)

### Community 21 - "PrivacyProvider.tsx"
Cohesion: 0.10
Nodes (29): RootLayout(), CookiePreferences(), PrivacyContext, PrivacyContextValue, PrivacyControls(), PrivacyProvider(), expire(), read() (+21 more)

### Community 22 - "server-only"
Cohesion: 0.24
Nodes (7): server-only, D1Result, headers, CustomMasalaRequest, attempts(), checkPaymentOrderRequest(), trustedIp()

### Community 23 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, jose@^6.2.16, lucide-react@^0.468.0, next@16.4.5, pg@^8.23.1, razorpay@^2.9.8, react@^19.2.0, react-dom@^19.2.0 (+4 more)

### Community 24 - "webhooks.test.mjs"
Cohesion: 0.20
Nodes (8): POST, runtime, createRazorpayWebhookHandler(), captured, config, event, fixture(), order

### Community 25 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, build:cloudflare, build:next, deploy, dev, preview, seo:check (+3 more)

### Community 26 - "payment-handlers.ts"
Cohesion: 0.14
Nodes (16): POST, runtime, POST, runtime, POST, runtime, POST, runtime (+8 more)

### Community 27 - "@opennextjs/cloudflare"
Cohesion: 0.50
Nodes (3): config, @opennextjs/cloudflare@1.20.19, @opennextjs/cloudflare

### Community 28 - "razorpay.ts"
Cohesion: 0.42
Nodes (7): PaymentOrder, readPaymentOrder(), client(), createRazorpayOrder(), fetchRazorpayPayment(), isValidPaymentAmount(), validHmac()

### Community 29 - "StorefrontDialogs.tsx"
Cohesion: 0.20
Nodes (23): dynamicParams, productForPage(), ProductPage(), Props, Modal(), ProductCard(), ProductImage(), ProductImagePlaceholder() (+15 more)

### Community 30 - "set-owner-password.mjs"
Cohesion: 0.33
Nodes (4): child, email, key, salt

### Community 31 - "adminFailure"
Cohesion: 0.15
Nodes (19): POST, POST(), dynamic, GET, AdminError, adminFailure(), adminJson(), readAdminBody() (+11 more)

### Community 32 - "app/layout.tsx"
Cohesion: 0.11
Nodes (11): CreditsPage(), metadata, lora, manrope, metadata, tamil, metadata, PrivacyPage() (+3 more)

### Community 34 - "order-notifications.ts"
Cohesion: 0.13
Nodes (21): jose, POST(), adminConfig(), keySets, claimNotification(), completeNotification(), claimNotification(), completeNotification() (+13 more)

### Community 35 - "Storefront.tsx"
Cohesion: 0.23
Nodes (10): Editorial(), faqs, NammalvarStory(), Kolam(), KolamDivider(), getMobileLayout(), getServerLayout(), Storefront() (+2 more)

### Community 38 - "admin-orders.ts"
Cohesion: 0.17
Nodes (20): AdminOrder, AdminOrderDetail, FulfillmentStatus, fulfillmentStatuses, NotificationRecord, OrderFilter, OrdersResult, CheckoutReview (+12 more)

### Community 40 - "check-seo.mjs"
Cohesion: 0.22
Nodes (5): descriptions, htmlByPath, publicPaths, sitemapUrls, titles

## Ambiguous Edges - Review These
- `Droplet Logo Motif` → `Honey Brand Concept`  [AMBIGUOUS]
  src/app/apple-icon.png · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept`, `Next.js App Router Apple Touch Icon Convention`, `Next.js Bundled Docs Guides (node_modules/next/dist/docs/)` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 286 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `server-only` connect `server-only` to `admin-d1.test.mjs`, `order-notifications.ts`, `payments.test.mjs`, `admin-orders.ts`, `package.json`, `AdminOrders.tsx`, `webhook-handlers.ts`, `products.ts`, `customer-notifications.ts`, `customer-acknowledgement.ts`, `dependencies`, `payment-handlers.ts`, `razorpay.ts`, `adminFailure`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **What connects `Asal Application`, `Dark Green and Gold Color Palette`, `Honey Brand Concept` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `checkout-pricing.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07665505226480836 - nodes in this community are weakly interconnected._
- **Why does `next` connect `CheckoutPage.tsx` to `app/layout.tsx`, `admin/layout.tsx`, `checkout-pricing.ts`, `[id]/page.tsx`, `Storefront.tsx`, `package.json`, `AdminOrders.tsx`, `checkout.ts`, `PrivacyProvider.tsx`, `dependencies`, `@opennextjs/cloudflare`, `StorefrontDialogs.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `payments.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.14035087719298245 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `CheckoutPage.tsx` to `app/layout.tsx`, `checkout-pricing.ts`, `Storefront.tsx`, `package.json`, `AdminOrders.tsx`, `products.ts`, `checkout.ts`, `dependencies`, `StorefrontDialogs.tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Droplet Logo Motif` and `Honey Brand Concept`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._