# Connecting StudioFlow to Supabase PostgreSQL

StudioFlow uses Supabase as a PostgreSQL host. Authentication, sessions, tenant authorization and S3 media storage remain in the existing application. No Supabase browser client or public API key is needed.

## Connection configuration

Use the Supabase dashboard's **Connect** dialog to copy the exact connection strings for your project. Put credentials only in the ignored `.env` file or your deployment secret manager. URL-encode special characters in the database password.

- `DATABASE_URL`: application connection. A session pooler on port 5432 works with the existing persistent Node server. For serverless deployments, use the transaction pooler on port 6543 with `pgbouncer=true` and an appropriate connection limit.
- `DIRECT_URL`: migration connection. Use the direct database connection, or the session pooler on port 5432 when IPv6 is unavailable. Do not use the transaction pooler for migrations.
- Use TLS (`sslmode=require`) for hosted connections. Copy the host, region and username from your project; do not guess them.

For Prisma 6, both settings are declared in `prisma/schema.prisma`. The checked-in environment example retains local PostgreSQL defaults.

## Protect the database before migrating

Use a dedicated project/database for StudioFlow. This application authorizes requests in its Next.js server and does not use Supabase Auth JWTs. Disable Supabase's Data API in the project's API settings before creating application tables, so the public schema is not exposed through a separate API that bypasses StudioFlow's authorization. If the Data API is required by another application, use a separately designed private schema and permissions rather than exposing these tables. Do not grant browser clients table access.

## Apply the existing schema

After checking the target project and configuring both URLs:

```powershell
npx prisma validate
npm run db:migrate
npx prisma migrate status
```

Use `migrate deploy`, not `db push` or a database reset. Migrations create StudioFlow's schema and overlap constraints, including the `btree_gist` extension. The migration role must be allowed to create that extension and application objects.

The migration creates schema only. It does not copy local studios, accounts, invoices or sessions. Decide whether to transfer existing data or seed a separate demonstration database before proceeding. `npm run db:seed` creates sample records and demo accounts with the chosen `SEED_PASSWORD`; do not run it on a live database without intentionally choosing demo content.

Restart StudioFlow after changing the environment. For a hosted database, run `npm start` directly instead of the local Docker startup helper. The existing local media service is still needed until storage is separately configured.

## Verification

Check migrations, sign-in, tenant isolation and database-backed CRUD against the selected database. The integration and end-to-end suites create and remove test tenants, so run those only against an explicitly designated test database. Keep the old local database until any intended transfer has been verified.

References:
- https://supabase.com/docs/guides/database/prisma
- https://docs.prisma.io/docs/orm/v6/prisma-schema/overview/data-sources
