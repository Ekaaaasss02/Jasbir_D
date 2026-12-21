# Jasbir Dairy website

The site uses HTML, CSS, and JavaScript. The `site` folder contains everything you need to publish, including the food photos and a local copy of Three.js for the 3D showcase. Hosted Google Fonts have system fallbacks.

## 1. Preview on your computer

Open PowerShell in the `jasbir-dairy` folder and run this command if Python is installed. Serving the site over HTTP lets the browser load the 3D module.

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open [the local preview](http://127.0.0.1:8000). Press **Ctrl+C** in PowerShell to stop the server. You can also open [`site/index.html`](site/index.html) directly for the photographic version. Browsers without WebGL 2 also get the photographic homepage.

## 2. Review the customer experience

1. Check the hours, address, and delivery details on a phone and a computer. The directions button searches Google Maps with your shop name and full address. Replace its URL in `index.html` if you have a verified shop pin.
2. Check the English and Hindi versions. Use the category buttons and search for a product such as `Paneer` or `पनीर`.
3. Add items, open the order list, and change a quantity and unit. Click **Send via WhatsApp** and check the draft, which goes to **+91 93013 79366**. Sending the message takes place in WhatsApp.
4. Check that **Call the shop** opens your phone dialer with **+91 88397 79431**.
5. Switch between **Dairy** and **Mithai** in the 3D showcase. Check drag rotation, the arrow buttons, and **Reset**.

The public site directs customers to the shop for current prices. Suggested units in the order list are editable by customers. Language and order selections are saved in the current browser.

## 3. Publish on a free URL

### GitHub Pages

The GitHub Actions workflow publishes the `site` folder when website changes reach `main`. The Pages source in the repository settings is **GitHub Actions**. View deployment status under **Actions** or open the [Jasbir Dairy website](https://ekaaaasss02.github.io/Jasbir_D/).

### Netlify

1. Sign in to Netlify under the account you want to own the site. Choose the Free plan. [Netlify pricing](https://www.netlify.com/pricing/)
2. Open Netlify Drop and drag in the **`site` folder**. It contains `index.html` directly, along with the scripts, styles, and assets. [Netlify Drop](https://app.netlify.com/drop)
3. Open the published HTTPS address ending in `.netlify.app`. You can customize the project name in Netlify to obtain a shorter address if your chosen name is available. [Netlify Drop quickstart](https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/)
4. Repeat the checks in step 2 on the public URL before sharing it with customers.

## 4. Maintain the site

The customer product pages and admin dashboard use the existing GitHub Pages site. Connect Supabase once to edit the public catalog and upload photos from the dashboard. [Catalog backend setup](backend/README.md)

- Use the [print-ready website QR code](site/assets/jasbir-dairy-qr.png) on the counter or packaging. It points to the public homepage. Preserve the white margin around the code and scan a printed sample before ordering a print run.

- Edit products in the admin dashboard once the backend is connected. [`site/catalog.js`](site/catalog.js) provides the initial product list and customer interface translations.
- Edit shop details and contact links in [`site/index.html`](site/index.html). If the WhatsApp number changes, update `shopWhatsApp` in [`site/app.js`](site/app.js) as well. Update the address, hours, and phone in the structured data at the top of the HTML whenever those details change.
- Replace images in `site/assets` or adjust the layout in [`site/styles.css`](site/styles.css). The storefront and shop-sign photos are yours. Homepage, category, and initial product photos are illustrative. An uploaded shop photo takes priority over the initial illustration.
- Preview edits, then drag the updated `site` folder into the **Deploys** area of your existing Netlify project to keep the same address. [Netlify manual deploys](https://docs.netlify.com/deploy/create-deploys/)

## 5. Connect a custom domain later

For GitHub Pages, add your registered domain in **Settings → Pages → Custom domain**, then configure the records with your DNS provider. Follow GitHub's instructions for the domain type and enable **Enforce HTTPS** once available. [GitHub Pages custom-domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

For Netlify, follow these steps.

1. Register the domain in your own account with a domain registrar.
2. Open **Domain management** for the existing Netlify project and add the custom domain. Select your primary domain if you also connect a `www` address.
3. Follow the DNS instructions shown in Netlify. If your registrar manages DNS, copy the exact records Netlify supplies into the registrar's DNS settings.
4. After Netlify verifies the DNS and provisions HTTPS, open the new address on your phone and check the call, WhatsApp, and map links again. [Netlify custom-domain guide](https://docs.netlify.com/manage/domains/manage-domains/assign-a-domain-to-your-site-app/)
