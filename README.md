<p align="center">
  <img src="docs/readme/hero.jpg" alt="UltimaPress: the WordPress alternative you build with Claude" width="100%">
</p>

<h1 align="center">UltimaPress</h1>

<p align="center">
  <b>The WordPress alternative you can ask Claude to build anything on.</b><br>
  Free to use, modify and sell. No plugins to install, nothing to keep patching.
</p>

<p align="center">
  <a href="https://www.hostinger.com/mrwebvps"><img src="https://assets.hostinger.com/vps/deploy.svg" alt="Deploy on Hostinger" height="44"></a>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs">
  <img alt="Postgres" src="https://img.shields.io/badge/Postgres-17-336791?logo=postgresql&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white">
  <img alt="Templates" src="https://img.shields.io/badge/templates-4-7B2BFF">
  <img alt="License" src="https://img.shields.io/badge/license-UltimaPress%20Licence-F21CD9">
</p>

<p align="center"><sub>Free, self-hosted software, provided as is. Using it means accepting the <a href="TERMS.md">Terms and Conditions</a> and the <a href="LICENSE">UltimaPress Licence</a>.</sub></p>

---

Pages, a blog, menus, SEO, forms, comments, roles and a WordPress importer are all built in.
There are no plugins to install and nothing to keep patching. When you need something new,
open the project in Claude and describe it; Claude builds it straight into your site.

## Contents

- [Online store (built in, off by default)](#online-store-built-in-off-by-default)
- [What's new in 1.2.3](#whats-new-in-123)
- [What's new in 1.2.2](#whats-new-in-122)
- [What's new in 1.2.1](#whats-new-in-121)
- [What's new in 1.2](#whats-new-in-12)
- [What's new in 1.1.4](#whats-new-in-114)
- [What's new in 1.1.3](#whats-new-in-113)
- [What's new in 1.1.2](#whats-new-in-112)
- [What's new in 1.1](#whats-new-in-11)
- [What's included](#whats-included)
- [Deploy in one click](#deploy-in-one-click)
- [Install from the files (customised sites)](#install-from-the-files-customised-sites)
- [Four looks, one click to switch](#four-looks-one-click-to-switch)
- [Feature tour](#feature-tour)
- [UltimaPress vs WordPress](#ultimapress-vs-wordpress)
- [Moving from WordPress](#moving-from-wordpress)
- [Build anything with Claude](#build-anything-with-claude)
- [Use it for clients](#use-it-for-clients)
- [Hosting guide](#hosting-guide)
- [Updates, backups and restoring](#updates-backups-and-restoring)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Roadmap](#roadmap)
- [Local development](#local-development)
- [Requirements](#requirements)
- [Credits and licence](#credits-and-licence)

## Online store (built in, off by default)

A full shop, with the main features of WooCommerce and OpenCart, built into the site.
It is **off by default**: turn it on in **Site Settings > Features > Store**, then reload
the admin. While it is off nothing about the shop shows anywhere, on the site or in the
admin, and every shop address answers "not found". Your shop data is kept, so switching it
back on brings everything back. The first time you switch it on, the store emails, the usual
tax classes and one "Everywhere" delivery zone are made for you.

**Products**
- Simple, variable, grouped, digital download, bundle and external (affiliate) products
- Variable products with any attributes (size, colour, material…), shown as buttons,
  colour swatches or a dropdown. **Generate all variations** in one click, then edit or remove
  them. Each variation has its own SKU, barcode, price, sale price, stock, weight, size and photos
- Customers pick options and the price, stock and photo change straight away
- Extra options: text, dropdown, checkbox, date and file upload, each with an optional extra price
- Categories and subcategories, brands, tags, and specification groups (Display, Battery…)
- Sale prices with start and end dates, quantity discounts, customer group prices (wholesale)
- Related products, upsells and cross-sells
- Digital downloads with a download limit and a link expiry
- Stock per variation, backorders, minimum and maximum quantities

**Shopping**
- Shop page with search, filters (category, brand, attributes, price, in stock, on sale),
  sorting and pages, fast with tens of thousands of products
- Quick view, wishlist (saved to the account), compare up to four products, recently viewed
- Reviews with stars and photos, shown once you approve them
- Basket, guest or account checkout, terms checkbox, order notes, minimum order amount
- Customer accounts: order history, downloads, saved addresses, order again, returns
- Payments: Stripe (cards, Apple Pay, Google Pay and the other methods you switch on in Stripe), PayPal,
  bank transfer, cash on delivery, and any other provider Claude connects for you (see below)
- Subscriptions: products sold only as a subscription (weekly, monthly, yearly, with a free trial
  and a sign-up fee), or **Subscribe & Save**, where the customer chooses one-off or a regular
  delivery at a lower price. Customers skip an order, change how often or how many, change their
  card and cancel in their account
- Memberships: pages and posts for members only, opened by buying a product
- Several currencies, with your exchange rates
- Coupons (percent, fixed, free shipping, minimum spend, products, categories, expiry, usage limits),
  gift cards and reward points
- Shipping zones with flat rate, free over an amount, by weight, per item and local pickup
- Taxes and VAT by country and region, tax classes, prices with or without tax

**Running the shop**
- Orders with your own statuses, notes, partial and full refunds (sent back through Stripe or
  PayPal), packing slips and orders you add by hand
- PDF invoices with VAT, attached to the order confirmation
- Returns requested from the account and approved by you
- Stock goes down when an order is paid and back up on refunds and cancellations, with a stock
  history and the reason for every change
- Low stock emails, suppliers, purchase orders (stock goes up when the delivery arrives)
- Abandoned basket emails, and every store email editable under **Store > Store emails**
- Reports: sales, best sellers, customers, coupons, taxes and stock value, with CSV download
- Import and export products, variations, orders and customers as spreadsheets (CSV)
- Products, categories and brands get SEO fields, the sitemap (`/products-sitemap.xml`) and
  schema.org markup (Product with offers and ratings, breadcrumbs), like pages and posts

**Setting it up**
1. Site Settings > Features > tick **Store**, save, reload the admin
2. **Store > Store settings**: your currency, countries you sell to, payments (Stripe and PayPal
   keys, bank details), tax, emails, invoices and rewards
3. **Store > Shipping zones** and **Store > Tax rates**
4. Add products under **Store > Products**. Add `/shop` to your menu (the basket and account
   icons appear in the header by themselves)
5. Stripe: add a webhook to `https://your-site/api/store/payments/stripe/webhook` for
   `checkout.session.completed` and paste its signing secret in Store settings
6. Subscriptions: open a product's **Subscription** tab and choose how it is sold, how often, the
   subscriber discount, a free trial or a sign-up fee. Subscriptions renew with Stripe (the card
   or other method is saved at checkout), or the customer pays each order by bank transfer or
   cash on delivery. Renewals, retries and reminders run by themselves every few minutes
7. Memberships: add a plan under **Store > Membership plans**, pick it under **Gives access to**
   on a product, and set **Who can see this** to Members only on a page or post

**Other payment providers.** Every way to pay is a small "connector" with the same shape, so
Claude can add another one (Realex, GoCardless, Mollie, Square...) to your site without touching
the shop itself. Ask: "Add GoCardless as a way to pay, including subscriptions." It goes in your
own `src/features/` folder, so updates never change it.

Shop addresses: `/shop`, `/shop/category/…`, `/shop/brand/…`, `/product/…`, `/cart`,
`/checkout`, `/account`, `/wishlist`, `/compare`.

## What's new in 1.2.3

**Subscriptions and memberships**
- Sell products as subscriptions: subscription only (with a free trial and a sign-up fee if you
  like) or Subscribe & Save, where customers choose one-off or a regular delivery with your
  subscriber discount
- Each renewal is a normal order: stock, tax, delivery, invoices, emails and reports work as usual
- Customers manage everything in **My account > Subscriptions**: skip the next order, change how
  often or how many, change their card, cancel, or keep it after all
- Failed payments are tried again three times over a week, with an email asking the customer to
  update their card. A new card is charged straight away
- Emails: subscription started, reminder before each order, payment failed, cancelled and ended,
  plus one to you for new subscriptions and cancellations. All editable under Store emails
- Memberships: members-only pages and posts, opened by a product or a subscription, or added by
  hand. Visitors see the top of the page and a box to log in or join; the content itself is never
  sent to them, and it stays out of search, the sitemap, the RSS feed and llms.txt

**Payments**
- Stripe, PayPal, bank transfer and cash on delivery now plug in the same way, so Claude can add
  other providers (one-off payments and subscriptions) to a site without changing the shop

**Your own features stay out of the way of updates**
- Features Claude builds for you now go in your own `src/features/` folder, which updates never
  change. Sites built this way update in one click, without "This update needs Claude"
- Sites that already have their own features need Claude once more for this update

## What's new in 1.2.2

**Admin setup form**
- The setup screen no longer asks for a role (the first account is always the administrator), a profile photo or a bio: those are on your account page
- The setup screen asks you to accept the UltimaPress Terms and Conditions and Licence, and records when they were accepted. The full texts are built in and open in a window on the form
- The Terms and Conditions are now in the repository as `TERMS.md`

**Fixes**
- Site code no longer shows an old "automatic update needs Claude" message once the site is already on that version or newer

## What's new in 1.2.1

**Smoother updates**
- Updating works with two-factor login on: confirming an update, Go back, a deploy key or automatic updates now only asks for your password
- A clear message when too many wrong passwords lock the account for 15 minutes
- Sites with their own features made on Windows: updates now combine your changes line by line, so Claude only needs to look at the few lines both sides changed
- Site code checks an upload for unfinished update conflicts and says so before building

**Updating from 1.1.x**: if two-factor login is on, turn it off for this one update and back on afterwards, or use **Update** in Hostinger Docker Manager, which needs no password.

## What's new in 1.2

**A full online store, built in** (the main features of WooCommerce and OpenCart, off by default)
- Turn it on in **Site Settings > Features > Store**. While it is off, nothing of it shows anywhere, and your shop data is kept
- **Products**: simple, variable, grouped, digital download, bundle and external (affiliate)
- **Variations**: any attributes (size, colour, material…) as buttons, colour swatches or a dropdown; **Generate all variations** in one click; each with its own SKU, barcode, price, sale price, stock, weight, size and photos
- **Extra options** on products: text, dropdown, checkbox, date and file upload, each with an optional extra price
- Categories and subcategories, brands, tags and specification groups
- **Prices**: sale prices with start and end dates, quantity discounts, customer group (wholesale) prices, several currencies with your exchange rates
- Related products, upsells and cross-sells
- Digital downloads with a download limit and link expiry
- **Shop**: search, filters (category, brand, attributes, price, in stock, on sale), sorting and pages, fast with tens of thousands of products
- Quick view, wishlist, compare up to four products, recently viewed
- Reviews with stars and photos, shown once you approve them
- **Checkout**: guest or account, terms checkbox, order notes, minimum order amount
- **Payments**: Stripe (cards, Apple Pay, Google Pay), PayPal, bank transfer, cash on delivery
- Coupons (percent, fixed, free shipping, minimum spend, products, categories, expiry, usage limits), gift cards and reward points
- **Shipping zones**: flat rate, free over an amount, by weight, per item and local pickup; delivery charged with or without VAT, or none
- **Taxes and VAT** by country and region, tax classes, prices with or without tax
- **Customer accounts**: order history, downloads, saved addresses, order again, returns
- **Orders**: your own statuses, notes, partial and full refunds sent back through Stripe or PayPal, packing slips, orders added by hand
- PDF invoices with VAT, attached to the order confirmation
- Returns requested from the account and approved by you
- **Stock**: goes down when an order is paid and back up on refunds and cancellations, with a history and the reason for every change; low stock emails, backorders, minimum and maximum quantities
- Suppliers and purchase orders (stock goes up when the delivery arrives)
- Abandoned basket emails, and every store email editable under **Store > Store emails**
- **Reports**: sales, best sellers, customers, coupons, taxes and stock value, with CSV download
- **Import and export** of products, variations, orders and customers as spreadsheets (CSV)
- **SEO**: SEO fields on products, categories and brands, a products sitemap, and schema.org markup (Product with offers and ratings, breadcrumbs)
- Your connected AI (Claude, ChatGPT) can manage products, orders, coupons and reviews once you tick them in **Build > AI connections**

**Admin**
- One menu: the Sidebar. The Store has its own sections (Sales, Catalogue, Marketing, Stock, Store records, Settings) that fold away, and the menu keeps its place as you move between pages
- Confirmations open inside the admin instead of the browser's pop-ups

**Security**
- Rate limits now use the visitor's real address, which visitors cannot fake
- Customer uploads are checked by what the file really is, not what it claims to be
- Login and basket cookies are sent over HTTPS only once the site has its domain
- Customers and the admin can be logged in at the same time in one browser
- Package updates: DOMPurify 3.5.1, fast-xml-parser 5.12.1, cross-spawn 7.1.2, ws 8.23.1

## What's new in 1.1.4

**Update UltimaPress and keep your own features**
- **One click**: when a new UltimaPress is out, the dashboard shows **Update to 1.1.x**. Click it, enter your password, and the update runs right there, with its progress. The same button is in **Build > Site code**, and Site health links to it
- **Or fully automatic**: turn on **Automatic updates** in Site code (off by default, asks your password once). New versions are installed at night, 1 to 5 am server time, with the same checks. The dashboard shows "Updated automatically to 1.1.x" for a week. A version that fails is not tried again on its own
- On a site with its own features, the update brings them over to the new version: what only UltimaPress changed is taken, what only your site changed is kept, and files changed on both sides are combined line by line. Then the usual steps follow: security check, backup, build, and the switch only happens if the site starts
- If UltimaPress and your features changed the same lines, nothing changes on your site: Site code lists the files, with **Download the updated code** and **Copy for Claude**. Claude finishes the job and you put it live as usual
- **Update** in Docker Manager now updates a site with its own features too: a few minutes after the server restarts, your version is brought over to the new UltimaPress automatically, with the same checks. If it cannot be done safely, nothing changes and Site code says why. Sites customised before 1.1.4 get their Update button this way
- Each version now has its own tag and GitHub release, which the update notice reads and the update downloads
- Next.js 16.4.6, with fixes for two cache issues in Next.js 16.4.4 and older

## What's new in 1.1.3

**Scan my site and stronger defaults**
- Optional **Scan my site** add-on (Settings > Security > Add-ons): tests your running site from the outside with OWASP ZAP (passive checks: security headers, cookies, information leaks) and Nuclei (known problems and misconfigurations). It only ever scans the site's own address and never submits its forms. Free, off by default, about 350 MB
- Security headers on every page (no framing by other sites, no content sniffing, HTTPS kept on) and the software name is no longer sent
- Fonts are downloaded once and served by your site itself, so visitors' browsers no longer contact Google Fonts
- The Security page only shows what concerns your own site: UltimaPress's own internals and package notices are left out
- A refused update shows its problems on the Site code page, with Copy for Claude, while you watch the update

**Visual builder first, and moving sites**
- Pages open in the visual builder. **Switch to classic editor** opens the form with every field (SEO, address, publishing), and **Switch to visual builder** goes back. Your choice is remembered. New pages start in the classic editor until they have a title and address. Authors always use the classic editor
- **Backups > Download** saves the whole site (content, settings, images) as one file, and **Restore from a file** puts it back on another UltimaPress site: move a site to a new server, or keep the site you made in the free trial. The file is checked first, your password is asked again, and you keep your own login

## What's new in 1.1.2

**Security check for every new feature**
- Every new version of your site's code is checked for security problems before it goes live: actions anyone can use without logging in, content anyone can change, visitor input that reaches the database or the page unescaped, passwords and keys written into the code, and code run from text
- A critical problem stops the update, and your site keeps running the current version
- `pnpm ship` runs the same check first, so Claude fixes problems before anything is sent
- New **Settings > Security** page: the result for your live site, a Check now button, and a Copy for Claude button with every problem, where it is and how to fix it
- Your live site and its packages are also checked once a day, and the result shows in Site health
- Claude's instructions (`CLAUDE.md`) now include security rules for every feature it builds
- The installed UltimaPress version now shows on the dashboard and in Site health, with a notice when a newer version is released
- Optional **Deep check** add-on (Settings > Security > Add-ons): one click downloads a second, more thorough scanner (Opengrep, with open security rules for JavaScript and TypeScript) to your server. It follows how data moves through the code and only reports what differs from the official UltimaPress. Free, off by default, about 160 MB

## What's new in 1.1

**Visual builder**
- Drag-and-drop editing for every page, plus the header and footer, with Desktop, Tablet and Phone views, undo and redo, autosave and version history
- More than 60 ready-designed sections and 14 whole-page templates, in your site's colours or in Bright and Dark versions
- More than 40 elements, including sliders, tabs, toggles, popups, countdowns, counting numbers, before and after, lightbox galleries, video backgrounds, maps, star ratings, progress bars, comparison tables, share buttons, search, breadcrumbs and a table of contents
- Entrance and hover effects on any element
- Content grids for posts or any other content, with a category filter and Load more
- Synced sections: edit once, every page updates
- Save any section as a template to reuse on other pages
- Turn a page hero into a fully designed section
- Starter kits: a full set of designed pages and a look in one click

**SEO and analytics**
- Business, website, article and breadcrumb schema, plus llms.txt
- Focus keyword per page with a live SEO check, social titles and descriptions, canonical links and hide from search
- Google and Bing verification, and a 404 log with one-click redirects
- Built-in analytics with no cookies, plus optional GA4, Tag Manager, Meta Pixel and Plausible

**Privacy and security**
- Cookie banner that holds back tracking until visitors accept
- GDPR export and delete for any email address
- Two-factor login, lockout after five wrong passwords, and an activity log
- Cloudflare Turnstile spam protection on forms and comments

**Running your site**
- Daily backups of your database and media, with restore and download, and an optional off-site copy
- Email set up from the admin, with a test button and an email log
- Scheduled publishing
- Large uploads resized, with lighter WebP copies
- Site health page, code snippets and an announcement bar

**AI**
- Works with Claude, ChatGPT or any AI app that supports MCP connections (tested so far with Claude and ChatGPT): Build with AI, then Connect AI Client

**Admin**
- A sidebar menu that collapses to a rail of icons and keeps its place as you move between pages

**Updating from 1.0:** in Hostinger Docker Manager, click Update. Your content stays, and the database updates itself on start.

## What's included

- **Page builder** with blocks: hero, content, media, features, pricing tables, testimonials,
  gallery, FAQ (with search-engine markup), call to action, forms, video and map embeds, and
  post archives. Live preview, drafts, scheduled publishing and revisions.
- **Blog**: posts, categories, tags, authors, excerpts, sticky posts, featured images,
  related posts, category, tag and author archives, RSS feed.
- **Comments** with moderation, threaded replies and built-in spam protection.
- **4 switchable templates** (Modern bright, Luxury editorial, Dark premium, Swiss bold) plus
  your own colours, Google fonts, logo, site icon and additional CSS.
- **Menus** for the header (with drop-downs) and footer.
- **SEO**: meta titles and descriptions, social images, sitemaps, redirects, robots control.
- **Forms** with email notifications and saved submissions.
- **Site search.**
- **Roles**: Administrator, Editor, Author.
- **Settings** like WordPress: site title and tagline, homepage (a page or latest posts),
  posts per page, language, timezone, feature switches, maintenance mode, privacy page.
- **Import from WordPress**: posts, pages, media, categories, tags, authors, comments,
  featured images and Yoast or Rank Math descriptions. Old WordPress URLs redirect to the new
  ones, so you keep your rankings.
- **Export** all content as one file, plus nightly database and media **backups**.
- **One-click deploy** with Docker and automatic HTTPS.

## Deploy in one click

1. Click **Deploy on Hostinger** above, or get a VPS through **[my link](https://www.hostinger.com/mrwebvps)** (KVM 2 is plenty) and choose **Ubuntu 24.04 with Docker**.
2. In hPanel open **Docker Manager > Compose from URL** and paste:
   `https://raw.githubusercontent.com/mrwebtv/ultimapress/main/docker-compose.yml`
3. Optionally set `DOMAIN` (pointed at the VPS IP for automatic HTTPS), `POSTGRES_PASSWORD`, and the `SMTP_*` variables for emails. Then deploy.
4. Wait 2 to 3 minutes, open `https://yourdomain.com/admin` (or `http://VPS-IP/admin`) and create your administrator account.

Secrets are generated automatically on first start and kept on the server. Backups run every night. To update later, click **Update** in Docker Manager.

The dashboard then walks you through naming your site, choosing a template and building your menu.

## Install from the files (customised sites)

Once you have changed UltimaPress with Claude, deploy your own version instead of the ready-made one. On a VPS (a **[Hostinger VPS](https://www.hostinger.com/mrwebvps)** with Ubuntu works well):

```bash
git clone https://github.com/<you>/<your-site>.git   # or upload and unzip ultimapress.zip
cd <your-site>
./install.sh
```

The installer sets up Docker if needed, asks for your domain, builds the site from your files and gets your HTTPS certificate.

## Four looks, one click to switch

<img src="docs/readme/templates.jpg" alt="Modern bright, Luxury editorial, Dark premium and Swiss bold templates" width="100%">

Modern bright, Luxury editorial, Dark premium and Swiss bold. Pick one in
**Site Settings > Design** and the whole site switches instantly. Then set your own primary
and accent colours, heading and body fonts, logo and site icon. Everything you add later,
including features Claude builds for you, follows the template automatically.

## Feature tour

### A dashboard that tells you what to do next

<img src="docs/readme/dashboard.jpg" alt="UltimaPress dashboard in bright mode" width="100%">

<img src="docs/readme/dashboard-dark.jpg" alt="UltimaPress dashboard in dark mode" width="100%">

Your website and its status, live counts (pages, posts, comments waiting for review, media,
form entries), quick actions, recently edited content, a setup checklist with a progress
bar, Build with AI, the WordPress importer and a one-click export, right where you log
in.

### The admin menu

A sidebar down the left with one section per area (Dashboard, Write, Media, Design, Grow,
Build, Your features, Settings, and Store when the shop is on). Badges show what needs you,
such as comments waiting. Collapse it to a narrow rail of icons with the arrow at the top;
it remembers your choice. It keeps its scroll position as you move between pages, so a link
low down the list stays where you left it. The Store's groups (Sales, Catalogue, Marketing,
Stock, Store records, Settings) fold and unfold, and stay as you left them. On a phone the
menu opens from a Menu button. Every feature you build with Claude appears under Your
features automatically. Your account, Log out and the Bright / Dark switch sit at the
bottom. The admin opens in Dark mode.

### Page builder

<img src="docs/readme/page-builder.jpg" alt="Page builder with features, pricing, testimonials, FAQ and embed blocks" width="100%">

Build pages from blocks and drag them into order. Every page has a hero section, a content
area and an SEO tab. Live preview shows mobile, tablet and desktop while you type, drafts
autosave, and you can schedule a page to publish later or roll back to an earlier version.

| Block | What it's for |
| --- | --- |
| Content | Text in one, two or three columns, with optional buttons |
| Media | A full-width image or video |
| Features | A grid of benefits with icons |
| Pricing table | Up to four plans, with a highlighted favourite |
| Testimonials | Quotes with name, role, photo and star rating |
| Gallery | An image grid in two, three or four columns |
| FAQ | Questions that expand, plus FAQ markup for Google |
| Call to action | A highlighted message with buttons |
| Form | Any form you build in the Forms section |
| Embed | Paste a YouTube, Vimeo, Loom or Google Maps link |
| Archive | Your latest posts, a category, or hand-picked posts |

### A full writing editor

<img src="docs/readme/editor.jpg" alt="Post editor with formatting toolbar" width="100%">

Headings, lists, quotes, alignment, indentation, links, images and media blocks, with live
preview on mobile, tablet and desktop.

### Blog and comments

<img src="docs/readme/blog.jpg" alt="Blog page with post cards" width="100%">

Posts have categories, tags, authors, an excerpt, a featured image and related posts. Pin
important posts to the top, turn comments on or off per post, and readers get category,
tag and author archives plus an RSS feed at `/feed.xml`.

<img src="docs/readme/comments.jpg" alt="Threaded comments and comment form under a post" width="100%">

Comments are threaded, held for approval by default, and protected from spam bots without
a captcha. Commenters' email addresses are never shown publicly.

### Settings you already know

<img src="docs/readme/settings-design.jpg" alt="Site Settings, Design tab" width="100%">

**Site Settings** has the tabs you'd expect from WordPress:

| Tab | What's in it |
| --- | --- |
| General | Site title, tagline, logo, site icon, language, timezone, date format |
| Design | Template, colours, fonts, additional CSS |
| Reading | Homepage (a static page or latest posts), posts per page, hide from search engines |
| Features | Switch the blog, comments, moderation, search, RSS and the light/dark switcher on or off |
| Maintenance | Show visitors a "back soon" page while you work; logged-in users still see the site |
| Privacy | Choose your privacy policy page, linked in the footer |

<img src="docs/readme/settings-features.jpg" alt="Site Settings, Features tab" width="100%">

### Roles

| Role | Can do |
| --- | --- |
| Administrator | Everything, including users, settings, import and export |
| Editor | All pages, posts, media, categories, tags and comments |
| Author | Write and edit their own posts, upload media |

The first account created on a new site is always the administrator.

### SEO built in

Meta titles and descriptions with a live Google preview, social sharing images, automatic
sitemaps at `/sitemap.xml`, a `robots.txt` that follows your Reading settings, FAQ markup,
and a Redirects section for moved pages (301 or 302). No SEO plugin needed.

### Forms

Build contact forms, quote requests or sign-ups with text, email, number, select,
checkbox, country and message fields. Every submission is saved in the admin, and you can
send email notifications to yourself and a confirmation to the visitor.

## UltimaPress vs WordPress

| | WordPress | UltimaPress |
| --- | --- | --- |
| Page builder | Plugin (Elementor, Divi...) | Built in |
| SEO | Plugin (Yoast, Rank Math) | Built in |
| Forms | Plugin | Built in |
| Redirects | Plugin | Built in |
| Backups | Plugin or host | Built in, nightly |
| Plugin updates to keep up with | Many, every week | None |
| Plugin security holes | The most common way WordPress sites get hacked | No third-party plugins |
| Adding a custom feature | Find a plugin, or hire a developer | Ask Claude |
| Admin | Familiar, crowded | Clean, only what you use |
| Runs on shared hosting | Yes | No, needs a VPS with Docker |
| Plugin and theme marketplace | Huge | None: you build exactly what you need |

UltimaPress is not a WordPress clone and does not run WordPress plugins. It gives you what
most sites use plugins for, built in, and Claude for everything else.

## Moving from WordPress

1. In WordPress, go to **Tools > Export**, choose **All content** and download the file.
2. In UltimaPress, log in as administrator. On the dashboard, under **Import from
   WordPress**, choose the file and click **Start import**. Keep the tab open until it
   finishes.
3. Check the report. It lists how many posts, pages, media files, categories, tags,
   authors, comments and redirects came across, and anything that needs attention.

**What comes across**

- Posts and pages, published or draft, with their original publish dates
- Text formatting, headings, lists, links and images inside the content
- Featured images and all media in the Media Library
- Categories, tags and sticky posts
- Authors, as Author accounts (they set their password with "Forgot password")
- Approved comments, including replies
- Excerpts, plus Yoast or Rank Math SEO titles and descriptions
- A 301 redirect from every old WordPress address to its new one, so links and Google
  rankings keep working

**What doesn't**

- Page builder layouts (Elementor, Divi and similar) arrive as plain content; rebuild those
  pages with blocks
- Shortcodes are removed
- Plugin data such as WooCommerce products, form entries or membership levels
- Theme settings and widgets

Running the import twice is safe: anything that already exists is skipped.

## Build anything with Claude

### Connect Claude or ChatGPT to your site (no code)

On the dashboard, open **Build with AI** and click **Connect AI Client**. Copy the address
it gives you, then add it to your AI app:

- **Claude:** go to **Settings > Connectors > Add custom connector** and paste it.
- **ChatGPT:** turn on Developer mode, go to **Settings > Plugins > +**, paste it and set
  Authentication to **No authentication** (the address already carries its own key).

Now just ask, in any chat:

- "Write a blog post about our new opening hours and save it as a draft."
- "Add an FAQ section to the homepage with five questions customers ask."
- "Switch the site to the Dark premium template and make the accent green."
- "Approve all pending comments that aren't spam."

The connection works with your permissions: an Author's connection can write posts but
can't change pages or settings. Your site needs its domain with HTTPS for your AI app to
reach it. See or remove connections under **Settings > AI connections**. Using Claude Code?
The same card gives you a one-line command instead.

### Add new features (Claude Code)

UltimaPress is one clean codebase that Claude can read from end to end. Instead of adding
another plugin, Claude changes the site itself. Open the project folder in Claude and ask
for what you need.

| Ask Claude | What you get |
| --- | --- |
| "Add an events section with dates, a venue and a booking button." | An Events collection in the admin, an events page and a page per event |
| "Add a team block with photos, roles and LinkedIn links." | A new block you can drop on any page |
| "Show a cookie banner that links to the privacy page." | A banner that remembers each visitor's choice |
| "Let visitors book a call, with an email to me for each booking." | A booking form, saved bookings and email notifications |
| "Add a services section, each with its own page and price." | A Services collection, list page and service pages |
| "Make the site available in French and English." | Translated fields and a language switcher |
| "Add a reading time and table of contents to blog posts." | Both, on every post, automatically |
| "Add a portfolio with filters by category." | A filterable portfolio page |
| "Send me a weekly email listing new comments." | A scheduled job that sends the summary |
| "Add GoCardless as a way to pay, including subscriptions." | A new payment option at checkout, for one-off orders and renewals |

`CLAUDE.md` tells Claude how the project is organised and the rules that keep your site
working, for example that every database change ships with a migration, that new features
use the theme colours so they match every template, and that every feature has proper
permissions.

**No GitHub account, no server access.** Everything happens between your admin and Claude:

1. In the admin, open **Build > Site code** and click **Download the code**. You get a zip of
   your own site. Unzip it.
2. Open the folder in Claude Code and ask for the feature.
3. Say **"put it live"**. Claude sends the new version to your site, and you confirm it in
   Site code with your password. (Or zip the folder and drop it on that page.)

Your content is backed up first. The new version is built and started next to the live one,
and only takes over once it answers. If the build fails or it does not start, your site
keeps running the version it had, and the page shows what went wrong so you can hand it back
to Claude. You can also switch back to the previous version, or to the official UltimaPress,
at any time.

To let Claude send updates, create a deploy key on the Site code page and paste the line it
shows into Claude Code once. A deploy key can only deliver an update: nothing goes live
without your password.

Good to know:

- Building needs more memory than running. If an update stops during "Building the site",
  the server is probably too small: use a VPS with at least 4 GB of memory.
- Your own versions are kept on the server's storage: allow about 3 GB of free disk space.
- While your own version is live, **Update** in Docker Manager (or **Update** in Site code)
  brings your features over to the new UltimaPress (see [Updates](#updates-backups-and-restoring)).
- Prefer to keep your code on GitHub or on the server itself? See
  [Install from the files](#install-from-the-files-customised-sites): after a change, run
  `./update.sh` on the server.

## Use it for clients

UltimaPress is free for client work: you can use it, change it, rebrand the admin and
charge for the sites you build. Your clients' sites don't need to credit UltimaPress.

- **Rebrand**: replace the logo and icon in `src/components/admin/` and the admin shows
  your brand. Each client's own logo goes in their Site Settings.
- **Hand over**: create the client an Editor account so they manage content without
  touching settings or users. Keep the Administrator account yourself.
- **Customise**: build the client's extra features with Claude, deploy them with
  `./install.sh` on their VPS, and keep each client's site in its own private Git repo.
- **Recurring income**: offer hosting, updates, backups and small changes as a monthly
  care plan. Backups and updates take one command each.
- **Migrate WordPress clients**: the importer moves their content and keeps their Google
  rankings with automatic redirects, and they lose the plugin update headaches.

## Hosting guide

UltimaPress needs a VPS (a virtual server) with Docker. Shared hosting won't run it.

| Site | Suggested Hostinger VPS |
| --- | --- |
| A business site or blog | KVM 1 or KVM 2 |
| Several sites, or one busy site with lots of media | KVM 2 |
| An agency running many client sites | KVM 4 or above |

Get one through **[my Hostinger link](https://www.hostinger.com/mrwebvps)** and choose
**Ubuntu 24.04 with Docker** as the operating system.

**Pointing your domain**

1. In your domain's DNS settings, create an **A record** for `@` pointing at the VPS IP
   address. Add another for `www` if you want it.
2. Wait for DNS to update (usually minutes, sometimes a few hours).
3. Set `DOMAIN` to your domain in Docker Manager (or `.env`) and redeploy. The HTTPS
   certificate is issued and renewed automatically.

**Sending email**

Password resets and form notifications need an email service. Set these variables and
redeploy: `SMTP_HOST`, `SMTP_PORT` (587 or 465), `SMTP_USER`, `SMTP_PASS` and
`SMTP_FROM_ADDRESS`. Any SMTP service works, including Hostinger email, Gmail with an app
password, Brevo or Resend. Without them, emails are written to the server log instead.

## Updates, backups and restoring

| Task | How |
| --- | --- |
| Update the one-click install | **Update** in Hostinger Docker Manager, or **Update** in Build > Site code |
| Update a site with its own features | **Update to 1.1.x** on the dashboard or in Build > Site code (your features are kept) |
| Update automatically | **Automatic updates** in Build > Site code: new versions install at night |
| Update a customised site | `./update.sh` (backs up first, pulls your latest code, rebuilds) |
| Automatic backups | Every night at 03:00 (database) and Sundays (media), kept 14 days |
| Back up now, to files you can download | `./scripts/backup.sh` (saved in `backups/`) |
| Restore a backup | `./scripts/restore.sh backups/<date>` |
| Export all content as one file | Dashboard > **Download export** |
| See what the server is doing | `docker compose logs -f app` |

Database changes in new versions are applied automatically when the site starts, so there
is no separate "update database" step.

**How updating a site with its own features works.** Your site's code is your features on top
of the UltimaPress version you started from. **Update** in Site code compares three copies of
the code: that version, your site, and the new UltimaPress. Changes only UltimaPress made are
taken, changes only your site made are kept, and files both changed are combined line by line.
Your packages are added to the new version's, and the database migrations of both are kept.
The result then goes through the same steps as any new version: security check, backup, build,
and a switch only if it starts. If both changed the same lines, nothing is changed on your site:
download the updated code from Site code and give it to Claude with **Copy for Claude**.

After **Update** in Docker Manager this happens on its own a few minutes after the server
restarts. The new version comes from the server itself or from the version's release on GitHub. If a release also changes the server setup (the Docker image),
click **Update** in Docker Manager as well.

**Example: restore yesterday's backup**

```bash
ls backups/                                  # find the backup you want
./scripts/restore.sh backups/2026-11-10_030000
```

You'll be asked to type `RESTORE` to confirm, because this replaces the current content.

## Troubleshooting

**The site doesn't load after deploying.** The first start takes 2 to 3 minutes. Check
progress with `docker compose logs -f app` and wait for "Ready".

**HTTPS isn't working.** Check that your domain's A record points at the VPS IP, that
`DOMAIN` is set without `https://`, and that ports 80 and 443 are open in the VPS firewall.
The certificate is issued on the first visit once DNS is correct.

**I see a certificate warning on the IP address.** That's expected without a domain: the
site uses a self-signed certificate. Set `DOMAIN` for a trusted one.

**Emails aren't arriving.** Check the `SMTP_*` variables, then look in the logs for email
errors. Many providers need an app password rather than your normal password.

**I forgot the admin password.** Use "Forgot password" on the login page. Without email
set up, the reset link appears in `docker compose logs app`.

**A page shows old content.** Pages are cached for speed and refresh automatically after
you publish. If something still looks stale, publish the page again.

**An old WordPress URL shows a 404.** New redirects take effect within a minute. Check
the address under **Settings > Redirects** in the admin.

**Changes I made with Claude don't show on the live site.** Run `./update.sh` on the
server so the site is rebuilt from your files.

## FAQ

**Is it really free?**
Yes. UltimaPress is free to use. You pay only for your server and domain.

**Can I use WordPress plugins?**
No. UltimaPress isn't WordPress. The things most sites use plugins for are built in, and
for anything else you ask Claude to build it.

**Do I need to know how to code?**
No to run a site: everything is managed from the admin. To add new features you describe
them to Claude in plain English.

**Does it run on shared hosting?**
No. It needs a VPS with Docker. A small Hostinger KVM plan is enough.

**Can I sell sites built with it?**
Yes. You can build and sell sites for clients, and change the code as much as you like.

**Can I make videos or courses about it?**
Yes, gladly. The licence asks one thing: say out loud that it's "UltimaPress by Mr Web" and
put that credit with a link to this repo in the description. See `LICENSE`.

**Can I move my WordPress site?**
Yes, with the built-in importer. Posts, pages, media, categories, tags, authors, comments
and SEO descriptions come across, with redirects from your old URLs.

**Will I lose my Google rankings?**
The importer creates a 301 redirect from every old URL to its new address, which is what
search engines need to carry rankings over.

**Is it fast?**
Pages are rendered once and served from cache, and there are no plugins adding scripts to
every page.

**Is it secure?**
There are no third-party plugins, which is where most WordPress hacks come from. The
database is never exposed outside the server, and every part of the admin has role-based
permissions.

**How do updates work?**
One click in Hostinger Docker Manager, or `./update.sh` for customised sites. Database
changes apply automatically.

**Can I have more than one site on a VPS?**
Yes. Deploy each site in its own Docker Manager project, using different `HTTP_PORT` and
`HTTPS_PORT` values, or put them behind a shared proxy.

**What languages does it support?**
Set your site language in Site Settings. For a multilingual site, ask Claude to add
translations.

**Where are my files and data?**
On your own server, in Docker volumes: the database, uploaded media and backups. You own
everything.

**Can I get my content out again?**
Yes. Download an export of all content from the dashboard at any time, and back up the
database and media with one command.

## Roadmap

- Booking edition: services, staff calendars and reminders
- More templates and blocks
- One-click staging site for testing changes before they go live

## Local development

```bash
cp .env.example .env    # set DATABASE_URL to a local Postgres, plus PAYLOAD_SECRET
pnpm install
pnpm dev                # http://localhost:3000
```

Useful commands:

```bash
pnpm generate:types                  # after changing collections or fields
pnpm payload migrate:create <name>   # every database change needs a migration
pnpm generate:importmap              # after adding admin components
npx tsc --noEmit                     # type check
```

## Requirements

- Production: a VPS with Docker and Compose v2, 2 GB RAM minimum (a [Hostinger KVM 2](https://www.hostinger.com/mrwebvps) or bigger recommended).
- Development: Node.js 22, pnpm 10, PostgreSQL 15 or newer.

## Credits and licence

UltimaPress is built on [Payload CMS](https://payloadcms.com) with a ton of improvements,
making it the perfect foundation for any project you have in mind. Payload and Next.js are
MIT licensed; see `NOTICES.md`.

UltimaPress is free to use under the UltimaPress Licence: build and sell sites with it
freely, and credit "UltimaPress by Mr Web" in any video, post, course or product about it.
See `LICENSE`. The UltimaPress name and logo are covered in `TRADEMARKS.md`, and the
Terms and Conditions in `TERMS.md`.

---

<sub>UltimaPress is free, self-hosted software provided as is, without warranty of any kind. Full terms: <a href="TERMS.md">Terms and Conditions</a>.</sub>
