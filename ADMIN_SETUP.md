# Admin setup

The public website keeps using the existing product catalogue until you configure Supabase. In a configured build, Supabase is the source of truth and an empty database shows an empty catalogue. Run the seed before enabling the environment variables in production.

## 1. Create the Supabase project

1. Create a project in [Supabase](https://supabase.com/dashboard). Save the database password in a password manager. It is only for database administration.
2. Open **SQL Editor**, start a new query and run all of [the admin migration](supabase/migrations/202612160001_admin_catalogue.sql). Run it once in a fresh project. If using the Supabase CLI instead, link the correct project and apply the migrations with `supabase db push`.
3. In **Storage**, verify that the migration created `product-images` with a 5 MB limit and JPEG, PNG, WebP and AVIF enabled. Images are public promotional files. Uploading, listing and deleting objects through the API require admin privileges. Once shared, a direct image URL can remain public even when a product is hidden. Store no confidential files in this bucket.
4. If an existing Supabase project already has related tables or Storage policies, inspect and reconcile them before applying the migration. Avoid policies that grant broader access to this bucket.

## 2. Create the first administrator

1. In Supabase **Authentication**, disable **Allow new users to sign up** in the Auth settings. Keep the Email provider enabled. The site has no signup screen and a valid email login alone does not grant the admin role.
2. Under **Authentication → Users**, use **Add user → Create new user**. Enter the admin email and a strong unique password, then confirm the email for that individual. Copy the user's UUID.
3. In the SQL Editor run the following, replacing the sample UUID. Use the Auth user's UUID, not a project ID.

```sql
insert into public.admin_profiles (id, role, display_name)
values ('00000000-0000-0000-0000-000000000000', 'admin', 'Administrator');
```

To revoke access, delete that user's row from `admin_profiles`. Only a project operator should grant this role through the SQL Editor. The authenticated browser cannot grant admin roles.

4. In **Authentication → URL Configuration**, set **Site URL** to the production domain. Add the exact recovery URLs for the environments you use, for example `http://127.0.0.1:8000/admin?recovery=1` and `https://fortunerags-614g.vercel.app/admin?recovery=1`. If you open the site via `http://localhost:8000`, also allow that exact origin and path. Configure custom SMTP for production password reset delivery and verify the email template uses the confirmation link.
5. In Supabase Auth security settings, enable protections appropriate for the project, including secure password changes and rate limits. Use a password manager for admin accounts.

## 3. Migrate the existing products

In SQL Editor run [supabase/seed.sql](supabase/seed.sql). It imports the 24 replacement products and deletes the six previous listings and their inventory records. Historical stock and price entries retain their recorded labels. The 18 supplied X-Factory rates are published in USD per KG. Six products use manual quotations. Stock, costs and thresholds begin unconfigured. Rerunning the seed preserves edits to existing replacement products. A replacement product deleted later can be reintroduced by rerunning it.

Generate the seed with `node scripts/seed-catalogue.mjs`. The bundled product images illustrate the textile categories. Upload product-specific images through the admin panel.

## 4. Run locally

Use Node.js 22.12 or newer.

1. Copy [.env.example](.env.example) to `.env.local`.
2. Set `VITE_SUPABASE_URL` to the project's Data API URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to its publishable key. The legacy anon key also works. Never place a secret or service-role key in any `VITE_*` variable, application source or Git commit.
3. Run `npm install` and `npm run dev`. Open [the local admin login](http://localhost:8000/admin). If you changed environment variables while Vite was running, restart Vite.
4. Sign in with the Auth user granted the admin role. Configure the measurement unit in **Price Management** before recording the opening stock in **Inventory**. Product URLs are permanent. Archived products can be restored to their prior status. Stock and price histories survive product deletion, with the original product name and actor recorded.
5. Inventory value is quantity multiplied by configured cost, grouped by currency. Records lacking a cost, currency or quantity are excluded. Bulk fixed price adjustments require a single currency, and bulk stock adjustments require the same unit. Exact stock and pricing updates reject stale data, and a failed bulk change rolls back the batch.

## 5. Deploy the updated website

1. Add the two public environment variables above in the existing Vercel project under **Settings → Environment Variables** for the deployment environments you use.
2. Keep the Vite build command `npm run build` and output directory `dist`. [vercel.json](vercel.json) serves the React entry point on direct visits to public pages and admin routes.
3. After you have reviewed the changes, deploy through the connected GitHub branch or your existing Vercel deployment workflow. Updating the Vercel environment variables requires a fresh deployment.
4. Open `/admin` on the deployed domain and sign in. Public catalogue pages refresh while open every 15 seconds and when the window regains focus. Price and stock visibility changes require no site redeploy.

## 6. Verify after setup

- Sign in as the administrator and sign in separately as an Auth user with no admin profile. The second user should be refused access to the dashboard.
- Request the public catalogue using the publishable key without a session. Confirm the 24 products are visible using `catalogue_products`. Direct reads of `products`, `inventory`, `admin_profiles` and the audit tables should be denied, and the public catalogue should never return a cost or quantity.
- Add a draft product and upload an image, then publish it. Verify the product, image, featured control, a price toggle and the quote dropdown on an unauthenticated browser. Archive and restore it before deleting the test record.
- Save single and bulk price edits. Open stock, test add/remove/set, verify bulk operations and check their history. Try removing more than is available, and verify a losing exact-stock edit from a second tab is rejected.
- Run through Forgot password with your SMTP configuration, test logout, and verify dashboard and nested admin URLs on mobile and after direct refresh on Vercel.
