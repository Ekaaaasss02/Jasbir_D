# Connect the Jasbir Dairy catalog backend

The customer site stays on GitHub Pages. Supabase provides administrator authentication, the shared product catalog, and product photo storage.

1. Create a dedicated Supabase project. In its SQL Editor, run [`schema.sql`](schema.sql), [`featured-product-details.sql`](featured-product-details.sql), [`orders.sql`](orders.sql), and [`order-tracking.sql`](order-tracking.sql) in that order. Run [`seed.sql`](seed.sql) once to import the initial catalog.
2. In Authentication, turn off new user signups and anonymous sign-ins. Under **Users**, create the owner’s email/password account and copy its user UUID. The owner should set and keep the password privately.
3. In SQL Editor, allow that account to manage the catalog. Replace the placeholder with the UUID copied from **Users**.

   ```sql
   insert into jd_private.admins (user_id)
   values ('YOUR-AUTH-USER-UUID')
   on conflict do nothing;
   ```

4. In [`site/backend-config.js`](../site/backend-config.js), set `url` to the project's HTTPS API URL and `publishableKey` to its `sb_publishable_…` key. Push these settings to `main` and let GitHub Pages deploy. Keep secret keys, service-role keys, database passwords, and admin passwords out of Git.
5. Open [Catalog admin](https://ekaaaasss02.github.io/Jasbir_D/admin.html), sign in, and add a temporary test product with a photo. Confirm it appears on the public catalog and opens in a fresh browser with its photo. Edit it, then remove it and confirm its page shows that it is no longer listed. Also check that a signed-out visitor and a signed-in account outside the allowlist cannot create, edit, delete, or upload anything.

Admin sessions are kept in the dashboard tab's memory. Reopening or refreshing the dashboard requires signing in again. Product photos are public assets and are resized and re-encoded before upload. Replaced or removed photos can be cleaned up in the Supabase storage dashboard after checking that no current product uses the file.

For password recovery, allow the exact published `admin.html` URL under **Authentication → URL Configuration → Redirect URLs**. The published admin dashboard strips the recovery token from the address bar, verifies the administrator allowlist, and prompts for a new password. Supabase's default mail service is limited to addresses on the project team. For other admin recipients, configure authenticated SMTP in Supabase.

The admin dashboard exports a JSON backup with the current product records and links to their photos. Store a separate copy of the photo files if you need an offline backup.

Customers can request an order ID from the cart after choosing pickup or delivery and entering a callback number. The request creates a dashboard record and produces an optional WhatsApp draft with the ID. Direct WhatsApp orders can still be sent from the cart. The pickup and delivery queues show submitted requests, and the shop confirms or cancels each request in the dashboard. Contact numbers and order history are visible to allowlisted admins. Catalog backups contain product records only.

The tracking lookup requires the order ID and matching callback number. It returns the order's current status and last update. Lookups are rate-limited per order ID and across the storefront.

Provider documentation [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) · [Publishable keys](https://supabase.com/docs/guides/getting-started/api-keys) · [Storage policies](https://supabase.com/docs/guides/storage/security/access-control)
