# Private team reporting dashboard

This is a separate Vercel app, not part of the public GitHub Pages site. The underscore-prefixed directory is excluded from the site's Jekyll publish output. The demo mode uses fictional names and figures only; do not enter real reports until the private Supabase project is configured.

## What it does

- Uses Supabase Auth for invited accounts and HttpOnly, SameSite cookies for the session.
- Lets active signed-in team members view all active members' reports.
- Allows CSV imports only for accounts marked `can_import`.
- Ranks live customer counts and monthly or all-time collection amounts in INR.
- Replaces a member's report when the same month is uploaded again.
- Stores only validated aggregate report rows; uploaded CSV contents are not retained as files.
- Keeps the Supabase service-role key in Vercel server environment variables only.

## CSV format

Use the header shown in `sample-report.csv`:

```csv
member_code,report_month,live_customers,monthly_collection,all_time_collection
```

`report_month` must be `YYYY-MM`. `live_customers` is the current active-customer snapshot for that report month. Collection fields must be numeric INR values without currency symbols or thousands separators. `all_time_collection` must be at least `monthly_collection`. Include one row for every active team member in every report month; use explicit zeroes where applicable so missing rows are not mistaken for zero performance. The demo CSV uses fake member codes and cannot be imported until they are replaced with codes registered in Supabase.

The dashboard recalculates rankings immediately after a successful upload. It does not connect directly to the billing provider; automatic scheduled syncing would require that provider to deliver exports to a secured endpoint or provide an API.

## Supabase setup

1. Create a Supabase project and run `database/schema.sql` in its SQL editor.
2. Disable public sign-up. Invite team members through Supabase Auth; only invited, active team accounts can sign in.
3. Add each member to `public.team_members`, linking their Auth user UUID to their private member code and display name. Set `can_import=true` only for the report manager(s). Do not commit real member records or exports to this repository.
4. Create a Vercel project with this directory (`_reporting-dashboard`) as its root directory.
5. In Vercel project environment variables, set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service-role key server-side; never add it to HTML or source control.
6. Deploy the Vercel project and invite the authorized team accounts. Public GitHub Pages does not host or secure this dashboard.

The SQL grants authenticated active members read-only access to active team records and reports. The import API checks the signed-in member's `can_import` flag before using the server-side service key to upsert validated rows.

## Local checks

Run the dependency-free tests with:

```sh
node --test tests/*.test.js
```

Serve this directory locally to preview the fictional demo, for example with `python3 -m http.server 8080`. A real login requires Vercel and Supabase environment variables.
