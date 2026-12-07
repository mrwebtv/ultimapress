# UltimaPress: notes for Claude

UltimaPress is a WordPress alternative built on Payload CMS 3 and Next.js. The site owner
asks you to add features in plain English. Build them directly into this codebase, the way
WordPress users would install a plugin, but cleaner: no plugin layer, one codebase.

Payload reference: `.claude/skills/payload/SKILL.md`, then `.claude/skills/payload/reference/`.

## Map of the project

| Where | What |
| --- | --- |
| `src/payload.config.ts` | Registers every collection, global, plugin, endpoint, admin branding, email |
| `src/collections/` | Pages, Posts, Media, Categories, Tags, Comments, Users |
| `src/globals/SiteSettings.ts` | General, Design, Reading, Features, Maintenance, Privacy settings |
| `src/Header/`, `src/Footer/` | Menus (globals) and their front-end components |
| `src/blocks/` | Page builder blocks. Each has `config.ts` (fields) and `Component.tsx` (front end) |
| `src/blocks/RenderBlocks.tsx` | Maps block slugs to components |
| `src/heros/` | Page hero variants |
| `src/access/roles.ts` | Roles (admin, editor, author) and access helpers |
| `src/importer/wordpress.ts` | WordPress (WXR) importer |
| `src/endpoints/wordpressImport.ts` | `/api/wp-import` and `/api/site-export` |
| `src/proxy.ts` | Site-wide redirects (including imported WordPress URLs) |
| `src/plugins/index.ts` (mcpPlugin) | "Connect AI Client" (Claude, ChatGPT...): what a connected AI can read and change |
| `src/mcp/tools.ts` | Extra tools for connected Claude (writePost, writePage, addImage) and its instructions |
| `src/endpoints/siteRefresh.ts` | Refreshes the public site after every change connected Claude makes (all collections and globals) |
| `src/endpoints/claudeConnect.ts` | One-click connection from the dashboard |
| `src/components/admin/Spine/` | The Spine: the admin menu (replaces Payload's Nav), drawn as a sidebar (`Sidebar.client.tsx`) that collapses to icons and keeps its scroll position between pages. `index.tsx` groups collections and globals into sections, `storeMenu.ts` lays out the Store |
| `src/components/admin/BuildFeature/` | The "Build a feature" admin page (`/admin/build-a-feature`) |
| `src/components/admin/SiteCode/` | The "Site code" admin page (`/admin/site-code`): download the code, upload a new version, go back |
| `src/components/admin/VisualBuilder/` | The visual builder (`/admin/visual-builder?page=<id>`, button on every page): drag and drop on designed sections. Its styles are saved after `/* up-visual-builder */` in a section's CSS (`src/utilities/builderCss.ts`) |
| `src/components/Widgets/` | Builder widgets on the site: shared CSS (`styles.ts`) and the small script that runs sliders, tabs, popups, countdowns and more (`runtime.ts`), loaded only on pages that use them |
| `src/collections/SyncedSections.ts`, `src/blocks/LoopGrid/` | Synced sections (one section on many pages) and the content grid block |
| `src/components/admin/StarterKits/` | Starter kits (`/admin/starter-kits`): designed pages and a look in one click |
| `src/components/Seo/`, `src/fields/seoExtras.ts`, `src/app/(frontend)/llms.txt/` | Structured data (business, website, article, breadcrumbs), per-page SEO fields and live SEO check, llms.txt |
| `src/endpoints/visitors.ts`, `src/analytics/`, `src/components/Visitors/` | Built-in cookieless analytics (`/admin/analytics`), 404 log, cookie banner, optional GA4/GTM/Pixel/Plausible, code snippets, announcement bar |
| `src/security/` | Two-factor login (TOTP), activity log plugin, Cloudflare Turnstile on forms and comments |
| `src/globals/PrivateSettings.ts`, `src/email/adapter.ts` | Admin-only settings with secrets: SMTP (email follows these, logged in Email log), Turnstile keys, backup options |
| `src/siteBackups/`, `src/endpoints/backups.ts` | Daily backups (database + media) on the data volume, optional S3-compatible copy, restore (`/admin/backups`) |
| `src/components/admin/SiteHealth/`, `src/components/admin/PersonalData/` | Site health page and GDPR export/delete |
| `src/instrumentation.ts` | On server start: runs queued jobs (scheduled publishing) every minute and the backup check every 10 minutes, through the site's own API |
| `docker/security-check.mjs`, `src/endpoints/security.ts`, `src/components/admin/Security/` | The security check: runs before `pnpm ship`, on the server before every update (critical problems stop it going live), daily, and from Settings > Security. The optional Deep check add-on (Opengrep with `docker/deep-check-rules.yaml`) is installed and run by `docker/supervisor.mjs`; the optional Scan my site add-on (ZAP and Nuclei, scans only the site's own address) is `docker/site-scan.mjs` |
| `src/endpoints/siteCode.ts`, `src/siteCode/` | `/api/site-code/*`: admin only, password asked again for anything that changes the live site |
| `docker/supervisor.mjs` | Runs the site in Docker and replaces its code safely (backup, build, check, switch, roll back) |
| `scripts/ship.mjs` | `pnpm ship`: sends this folder to the owner's site, where it waits for their password |
| `src/app/(frontend)/` | Public website routes |
| `src/app/(frontend)/globals.css` | Theme tokens and the four templates (`html[data-template=...]`) |
| `src/utilities/getSiteSettings.ts` | Read settings on the front end (cached, with safe defaults) |
| `src/migrations/` | Database migrations. Run automatically when the production app starts |
| `src/store/` | The online store (off by default, Site Settings > Features > Store). `plugin.ts` wraps `@payloadcms/plugin-ecommerce` (pinned 3.93.0) and adds the store's own collections, `settings.ts` (Store settings global), `endpoints/` (`/api/store/*`), `engine/` (pure maths: prices, tax, shipping, coupons, totals, unit-tested in `tests/int/store-engine.int.spec.ts`), `quote.ts` (basket totals), `orders.ts` (order hooks: stock, coupons, downloads, gift cards, points), `catalogue.ts` (product views and shop query), `front.ts` (shop page helpers) |
| `src/features/` | **The site's own features.** One folder per feature, all listed in `src/features/index.ts` (collections, globals, blocks, endpoints, plugins, AI access, sitemap) and `src/features/blocks.tsx` (block components). UltimaPress reads these lists (`src/utilities/features.ts`); updates never change this folder |
| `src/store/payments/` | Payment connectors: `types.ts` (the connector shape, kept stable), `builtIn.ts` (Stripe, PayPal, bank transfer, cash on delivery), `index.ts` (all connectors, built in plus `payments` in `src/features/index.ts`). Checkout, returns (`/api/store/payments/<id>/return`), webhooks (`/api/store/payments/<id>/webhook`), refunds and renewals all go through a connector |
| `src/store/subscriptions/` | Subscriptions and memberships: `plans.ts` (schedules and prices, unit-tested in `tests/int/subscriptions.int.spec.ts`), `collections.ts` (Subscriptions, Membership plans, Memberships), `engine.ts` (created from paid orders, renewals, retries, reminders, customer changes; run by `/api/store/cron`). Account page `/account/subscriptions` |
| `src/fields/membersOnly.ts`, `src/components/Members/`, `src/app/(frontend)/members-only/` | "Who can see this" on pages and posts. `src/proxy.ts` sends members-only addresses to `/members-only/...`, which checks the visitor's membership; the content field is staff-only through the API |
| `src/store/enabled.ts` | The Store switch: `gateAccess`, `hiddenWhenStoreOff`, `storeOff(req)`, `requireStore()` in `front.ts` |
| `src/components/Store/`, `src/app/(frontend)/{shop,product,cart,checkout,order,account,wishlist,compare}` | Shop front end. Admin screens in `src/components/admin/Store/` (variant generator, order actions, reports, import/export) |

## Add alongside the core, don't edit it

Every update replaces UltimaPress's own files. A site whose core files were edited can still
update, but the update stops at "needs Claude" until the edits are combined by hand. So:

- **Build every new feature in `src/features/<feature>/`** and list its parts in
  `src/features/index.ts` (and its blocks' components in `src/features/blocks.tsx`). Front-end
  routes go in their own new folder in `src/app/(frontend)/<name>/`, and migrations in
  `src/migrations/` as usual. New files like these never clash with an update.
- **Change UltimaPress's own files only when the owner asks to change how a core feature works**
  (for example "make the checkout ask for a delivery date"), and say in your summary which core
  files you changed and that updates may then need Claude.
- A feature's own settings go in its own global in `src/features/`, not in Site Settings.

## Rules that keep the site working

1. **Every schema change needs a migration.** After adding or changing a field, collection
   or global, run:
   ```
   pnpm generate:types
   pnpm payload migrate:create <short-name>
   ```
   Commit the new files in `src/migrations/`. Production applies them on start. Without a
   migration the live site will error on the new field.
2. **After adding admin components** (anything referenced by a string path such as
   `'@/components/...'`), run `pnpm generate:importmap`.
3. **Access control on everything.** Use the helpers in `src/access/roles.ts`. Public
   create access is only for things like comments and form submissions, and those need
   spam protection (see the honeypot in `src/collections/Comments.ts`).
4. **UltimaPress's own optional features** are switched on in Site Settings > Features and are
   off by default; read them with `getSiteSettings()` and render nothing when off. A feature
   the owner asked you to build is on once it is built and needs no switch there.
5. **Styling uses theme tokens**, never hard-coded colours: `var(--up-primary)`,
   `var(--up-accent)`, `var(--radius)`, Tailwind classes like `bg-card`, `border-border`,
   `text-muted-foreground`, and the helpers `.up-btn`, `.up-link`, `.up-heading`. That way
   every feature works in all four templates and with the owner's colours.
6. **The Docker image builds without a database.** Any `generateStaticParams` must return
   `[]` when `process.env.UP_SKIP_STATIC === '1'`, and front-end code that reads settings
   should go through `getSiteSettings()`.
7. **Revalidate after changes.** Collections that appear on the front end need an
   `afterChange` hook calling `revalidatePath` / `revalidateTag` (see Pages and Posts).
8. Run `npx tsc --noEmit` before finishing. Keep the WordPress importer working if you
   touch Posts, Pages, Categories, Tags or Comments.
9. **The Spine (admin menu) is driven by `admin.group`.** Give every collection and global
   one of these groups: `'Write'` (content), `'Store'` (shop, shown only while the Store is on), `'Media'`, `'Design'` (look, menus), `'Grow'`
   (visitors, forms, SEO), `'Build'` (Claude tools) or `'Settings'` (last in the menu). A new
   feature's own collections go in `'Your features'` (any other group lands there too).
   Never add sidebar links by hand.

10. When you add a collection or global that site owners would want Claude to manage from
   the Claude app, add it to `ai` in `src/features/index.ts` (a description, and `can` to limit
   what the AI may do), then generate types and a migration. A new tool in
   `src/mcp/tools.ts` also needs switching on in `claudeConnect.ts`, plus types and a migration.

## The online store

The store is built in and **off by default**. Anything you add to it must keep the switch whole.
A new shop feature the owner asks for (gift wrapping, a delivery-date picker...) is built in
`src/features/` like any other: its endpoints start with `storeOff`, its pages call
`requireStore()`, and its collections use `admin.group: 'Your features'`. The points below are for
changing UltimaPress's own store, which only happens when the owner asks for that:

- Store collections and globals go in `storeCollections` (`src/store/plugin.ts`) with
  `admin.group: 'Store'`; the plugin hides them and locks their access while the store is off.
- The Store menu is laid out by slug in `src/components/admin/Spine/storeMenu.ts` (sections
  Sales, Catalogue, Marketing, Stock, Store records, Settings). Add a new
  store collection or global there, or it will not appear in the menu.
- Store endpoints start with `const off = await storeOff(req); if (off) return off`.
- Shop pages call `requireStore()` first (404 when off). Anything shown around the site
  (header, footer, sitemap) checks `settings.enableStore` and renders nothing when off.
- Money: prices typed in the admin are in the store currency's normal units (19.99);
  baskets, quotes and orders hold integer minor units (cents) of the order's currency.
  Convert with `toMinor` / `toMajor` / `formatMoney` from `src/store/engine/money.ts`.
- Stock only changes through `adjustStock` (`src/store/stock.ts`) so the stock history stays right.
- Customers are their own auth collection (`customers`) and can never open the admin. Staff
  checks must look at `user.collection === 'users'` (use `isStaff` / `isShopStaff`).
- Customers have their own login cookie (`up-customer-token`, `src/store/customerAuth.ts`), so a
  customer and an admin can be logged in at once in one browser. `req.user` is only ever an admin
  user: get the shop customer with `currentCustomer(req)` (endpoints) or `currentShopCustomer()`
  (pages). Customers log in only through `/api/store/account/*` and checkout; Payload's own
  customer login routes are refused.

## Payment providers (connectors)

Every way to pay is a `PaymentConnector` (`src/store/payments/types.ts`). To add a provider the
owner asks for (Realex/Global Payments, GoCardless, Mollie, Square...), build a connector in
`src/features/<provider>/` and add it to `payments` in `src/features/index.ts`. Never edit the
checkout, the built-in connectors or `types.ts` for this. Keys go in the feature's own global,
readable by admins only (see the Stripe fields in `src/store/settings.ts`), never in the code.

- `id`: short, lower case, stable (saved on every order). `title(ctx)` returns the name at
  checkout, or null while the keys are not set.
- Paid on the provider's page: `start` returns the page address; the customer comes back to
  `returnUrl`, where `confirmReturn` asks the provider whether the payment went through (never
  trust the address alone). `webhook` verifies the provider's signature first and returns
  `'invalid'` when it fails. Amounts are minor units (cents).
- Paid later (like bank transfer): `offline: { status: 'on_hold' }` and nothing else.
- Refunds: `refund`. Subscriptions renewed automatically: `recurring.charge` (and
  `recurring.update` for "Change card"); with `saveForRenewals`, `start` asks the provider to
  keep the payment method and `confirmReturn` returns it as `saved`.
- Test it with the provider's sandbox: a full checkout, a refund and, with `recurring`, a renewal
  (set a subscription's next payment in the past, then wait for the store's 10-minute run).

```ts
// src/features/gocardless/connector.ts
import type { PaymentConnector } from '@/store/payments/types'

export const goCardless: PaymentConnector = {
  id: 'gocardless',
  label: 'Direct Debit (GoCardless)',
  title: async ({ payload }) => {
    const s = await payload.findGlobal({ slug: 'gocardless-settings', overrideAccess: true })
    return s?.enabled && s?.accessToken ? 'Direct Debit' : null
  },
  currencies: ['EUR', 'GBP'],
  async start(ctx, order, { returnUrl, cancelUrl, saveForRenewals }) {
    // Create the provider's payment page for order.amount in order.currency...
    return { redirect: 'https://pay.provider.example/...', session: 'provider-session-id' }
  },
  async confirmReturn(ctx, { session, params, order }) {
    // Ask the provider about `session`; return null unless it is paid for order.amount.
    return { orderId: order.id, reference: 'provider-payment-id', amount: order.amount, currency: order.currency }
  },
  async refund(ctx, { reference, amount, currency, key }) {
    return 'provider-refund-id'
  },
}
```

## Security (read before writing any feature)

The site checks every new version with `docker/security-check.mjs`. A critical problem stops
the update from going live, so write features that pass it, and that are actually safe:

- **Never trust visitor input.** Validate type and length on the server. Escape anything shown
  as HTML (React does this for normal text; never put visitor input in `dangerouslySetInnerHTML`
  without `cleanDesignHtml` or another sanitizer).
- **Database:** use Payload's `find`, `create`, `update`, `delete`. Never build SQL by joining
  text; `sql.raw` only for fixed names, never for values.
- **Every endpoint checks who is calling** at the top of its handler (`req.user` and `hasRole`),
  and returns 403 otherwise. Public endpoints (visitor forms, bookings) need Turnstile or the
  honeypot, rate limits and validation.
- **Access rules:** `update` and `delete` are never open to everyone. Public `create` is only for
  visitor submissions, with spam protection.
- **Secrets** (API keys, passwords, tokens) go in Private Settings or environment variables, are
  read on the server only, and are never written into the code or named `NEXT_PUBLIC_...`.
- **No** `eval`, `new Function`, or shell commands built from text. Use `execFile` with fixed
  arguments. Never switch off certificate checks.
- **Uploads:** keep Payload's default file-type restrictions; never set `allowRestrictedFileTypes`.
- **Random secrets** come from `crypto.randomBytes` or `crypto.randomUUID`, never `Math.random`.

Code that is safe for a reason the check cannot see may say so on the line, or the line above,
with `// up-security: <the real reason>`. Owners see every reason on the Security page, so only
use it when it is true, never to get past the check.

Before shipping, review your own changes as an attacker would: who can call this, what happens
with malicious input, what does it expose to someone not logged in. Then run
`node docker/security-check.mjs` and fix every critical problem and warning it reports.

## Putting changes live

When the work is done, or the owner says "put it live" (or "ship it", "publish my changes"),
hand it back as a zip the owner uploads. Do not run `pnpm ship` or offer it unless the owner
asks for it by name.

1. Run `npx tsc --noEmit` and `node docker/security-check.mjs`, and fix anything they report.
   A version that does not build, or has a critical security problem, is refused by the site.
2. Zip the folder for upload: files at the root of the zip (the same layout as the zip
   downloaded from Site code), without `node_modules`, `.next`, build caches, `.git`, `.env`
   files or `.ultimapress-deploy.json`. Name it after the change, for example
   `my-site-bookings.zip`, and put it next to the folder.
3. Tell the owner to upload the zip in **Build > Site code** and confirm with their password.
   Nothing is live until they do. The site backs up their content, builds the new version
   and switches to it only if it starts.
4. If the change added a collection, global or AI tool, also tell the owner to open
   **Build > AI connections**, tick find, create, update and delete for it on their
   connection, save, and start a new chat in their AI app so it picks up the new tools.

If the owner asks for `pnpm ship` by name, run `pnpm ship` (or `node scripts/ship.mjs`). If it
says no site is set up, ask the owner to open **Build > Site code**, create a deploy key and
give you the line it shows, then run that line. They still confirm in Site code.

If the Site code page shows that an update did not go live, ask the owner for the text under
"What happened", fix the cause and make a new zip. Never ask for, store or send the owner's
admin password, and never commit `.ultimapress-deploy.json`.

## Recipes

**Add a page builder block**
1. `src/features/<feature>/<Name>/config.ts` with a `Block` (`slug`, `interfaceName`, `fields`).
2. `src/features/<feature>/<Name>/Component.tsx`, typed with the generated interface from
   `@/payload-types`. Wrap content in `<section className="container">`.
3. Add the config to `blocks` in `src/features/index.ts` (it appears in every page's Content)
   and the component to `featureBlockComponents` in `src/features/blocks.tsx`, under the
   block's slug.
4. Generate types and a migration.

**Add a new content type** (events, team members, services, listings…)
1. New collection in `src/features/<feature>/`, added to `collections` in `src/features/index.ts`.
2. Front-end routes in `src/app/(frontend)/<name>/` (list page and `[slug]` page).
3. Access with the role helpers, an `admin.group` (see rule 9), drafts if it is
   public content.
4. If visitors should find it, add `{ collection: '<slug>', prefix: '/<name>/' }` to `sitemap`
   in `src/features/index.ts` (published documents that visitors can read are listed).
5. Generate types and a migration.

**Add an endpoint** to `endpoints` in `src/features/index.ts`, with the checks in Security.

**Add a setting** for a feature: a global in `src/features/<feature>/`, added to `globals` in
`src/features/index.ts`, then generate types and a migration. Change
`src/globals/SiteSettings.ts` only when the owner asks to change UltimaPress's own settings.

**Send email** with `req.payload.sendEmail({ to, subject, html })`. It uses the SMTP
settings in `.env` (or logs to the console when none are set).

## Commands

```
pnpm dev                 # local development (needs DATABASE_URL to a Postgres)
pnpm generate:types      # after any schema change
pnpm payload migrate:create <name>
pnpm generate:importmap  # after adding admin components
npx tsc --noEmit         # type check
node docker/security-check.mjs  # security check (also runs in pnpm ship and on the server)
pnpm ship                # only when the owner asks: send this folder to their site (they confirm in Site code)
./update.sh               # on the server (sites installed from the files): back up, then rebuild
```
