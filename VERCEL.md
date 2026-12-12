# Deploying StudioFlow to Vercel

Import the GitHub repository `shivamworks2001/studio-management-system-`.

- Framework preset: Next.js
- Root directory: repository root (`./`)
- Build command: `npm run build` (includes Prisma client generation)
- Install command: `npm ci`
- Output directory: framework default

Set server-side environment variables in Vercel, not in Git:

| Variable | Value |
| --- | --- |
| DATABASE_URL | Supabase transaction pooler URI, port 6543; include `sslmode=require&pgbouncer=true&connection_limit=1` in its query string |
| DIRECT_URL | Supabase session pooler URI, port 5432, with `sslmode=require` |
| APP_URL | Exact canonical HTTPS production URL, without a trailing slash |
| SESSION_SECURE | `true` |

Copy the exact pooler host and username from Supabase's Connect dialog. Percent-encode the database password. Do not prefix database credentials with NEXT_PUBLIC_. Keep preview deployments on a separate test database or do not give them production credentials.

The existing Supabase database has already been migrated. Do not run demo seeding during builds. Apply future migrations deliberately with `npm run db:migrate`; a build must not reset or reseed the database.

The local S3 emulator is not accessible from Vercel. Leave S3 variables unset until private hosted storage is configured; uploads and downloads will report storage unavailable. To enable media, configure a private S3-compatible service with its endpoint, bucket, region, server-only access keys and browser upload CORS for the production origin. Large media processing needs separate worker infrastructure.

Before exposing this copied demo database publicly, replace known demo account passwords (including platform admin and staff/client accounts) or disable unused accounts, and rotate the database credential shared during setup. Do not publish known demo administrator credentials on a public deployment.

After deployment, check the production domain in Settings > Domains, ensure APP_URL matches it, and redeploy if environment values changed. Verify landing, studio login, admin login and a tenant-scoped workflow. Localhost APP_URL will cause production writes to fail origin checks.

Reference: https://vercel.com/docs/builds/configure-a-build
