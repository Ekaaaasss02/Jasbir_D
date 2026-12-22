# Jasbir Dairy

A bilingual storefront and order dashboard for Jasbir Dairy in Jabalpur. The website uses plain HTML, CSS, and JavaScript and runs on GitHub Pages. Supabase stores the catalog and order requests.

[Live storefront](https://ekaaaasss02.github.io/Jasbir_D/) · [Track an order](https://ekaaaasss02.github.io/Jasbir_D/track.html) · [Admin dashboard](https://ekaaaasss02.github.io/Jasbir_D/admin.html) · [Enquiries](https://ekaaaasss02.github.io/Jasbir_D/enquiries.html)

## How to use the website

### Customers

1. Browse the English or Hindi catalog, open a product page, and add items to the order list. Choose the quantity and unit for each item. Call the shop for current prices.
2. To submit a trackable request, choose pickup or delivery, enter a Jabalpur locality for delivery, and add your mobile number. Click **Request an order ID**. Keep the `JD-…` reference. You can open WhatsApp with that reference and your list. The shop confirms the request before preparing the order.
3. To check progress, open **Track order** and enter the order ID and the same mobile number. The page shows the latest status and the time it was updated in India Standard Time.
4. **Send via WhatsApp** also works for direct messages to the shop. This shortcut sends a draft and does not create a trackable order. Use **Enquiries** for bulk mithai and repeat milk delivery.

### Shop admin

1. Sign in at **Admin**. Use **Forgot password?** if you need a recovery link.
2. Open **Order dashboard** and use **Refresh orders** to load recent requests. Pickup and delivery are shown separately. Confirm each request and update it as work progresses.
3. Pickup orders go from **Received** to **Confirmed**, then **Ready for pickup** and **Completed**. Delivery orders use **Out for delivery** before **Completed**. Cancelled and completed orders appear in the recent history.
4. Edit products, upload photos, and choose featured items from the same dashboard. **Download catalog backup** exports product data and photo links as JSON. Keep original shop photos separately if you need an offline copy.

## Architecture

```mermaid
flowchart LR
  Customer[Customer browser] --> Pages[GitHub Pages storefront]
  Admin[Admin browser] --> Pages
  Pages -->|Catalog, order requests, status checks| API[Supabase Data API]
  Pages -->|Admin sign-in and password recovery| Auth[Supabase Auth]
  API --> DB[(Postgres with row-level security)]
  Pages -->|Product photos| Storage[Supabase Storage]
  Pages -->|Customer opens a draft| WhatsApp[WhatsApp]
  GitHub[GitHub main branch] --> Actions[GitHub Actions]
  Actions --> Pages
```

- **Frontend** uses relative URLs so pages work under the GitHub Pages project path. Three.js ships in the repo, with a photographic fallback on browsers without WebGL 2.
- **Backend** uses Postgres policies and restricted functions. The public tracker returns only the status and last update for a matching order ID and phone number. Authorized admins can see contact and order details and change order status.
- **Hosting** serves only `site/`. SQL migrations and setup documentation live in `backend/`.

| Path | Purpose |
| --- | --- |
| `site/index.html`, `site/product.html` | Storefront, 3D display, and catalog detail |
| `site/enquiries.html`, `site/track.html` | Enquiry forms and order tracking |
| `site/admin.html`, `site/admin-orders.js` | Catalog and order dashboard |
| `site/catalog-api.js`, `site/backend-config.js` | API calls and browser-safe project configuration |
| `site/assets/`, `site/vendor/` | Images, print QR, and bundled Three.js |
| `backend/`, `.github/workflows/pages.yml` | Database migrations and deployment workflow |

## What to download and how to run it

- **To shop or manage orders**, open the live site in a browser. No app or extension is required.
- **To develop**, install [Git](https://git-scm.com/downloads) and [Python 3](https://www.python.org/downloads/). Alternatively, [download the source ZIP](https://github.com/Ekaaaasss02/Jasbir_D/archive/refs/heads/main.zip) and extract it. There is no npm install or build step.
- **To print the website link**, download the [print-ready shop QR code](https://ekaaaasss02.github.io/Jasbir_D/assets/jasbir-dairy-qr.png). Keep its white margin intact.

```powershell
git clone https://github.com/Ekaaaasss02/Jasbir_D.git
cd Jasbir_D
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open [the local site](http://127.0.0.1:8000). Press **Ctrl+C** in PowerShell to stop it. The checked-in project configuration connects to the live Supabase instance. For local testing that writes data, configure a separate Supabase project first. Clear the URL and key in your local `site/backend-config.js` for a catalog-only preview using bundled items.

## Deploy and maintain

1. Follow the [backend setup guide](backend/README.md) for a new Supabase project. On the existing project, run only new SQL migrations before deploying frontend changes that depend on them.
2. Set the project URL and publishable key in `site/backend-config.js`. Keep secret and service-role keys out of the browser and Git.
3. Set GitHub Pages to use **GitHub Actions**. A push to `main` that changes `site/` triggers a deployment. Use the repository's [Actions tab](https://github.com/Ekaaaasss02/Jasbir_D/actions) to check its result.
4. After deployment, check the catalog, an order-state update and tracking lookup, and admin sign-in. If you change the site address, update the Supabase password recovery redirect URL and regenerate the print QR when appropriate.

For a registered custom domain, configure DNS and HTTPS through GitHub Pages. [GitHub Pages custom-domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
