# StudioFlow

A working Next.js App Router / PostgreSQL studio-management application with tenant-scoped CRUD, authentication, operations, finance, private galleries, and platform administration. **This is a tested development implementation, not a production launch certification.** The remaining production and feature work is listed below.

## Run locally

Requirements: Node.js 22+, npm, Docker Desktop (or PostgreSQL 17), and an S3-compatible object store for media.

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
$env:SEED_PASSWORD = 'choose-a-development-password-of-at-least-12-characters'
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. Use `localhost`, matching `APP_URL`; cookie-authenticated mutations reject other origins. The seed preserves existing demo records when rerun. New studios can register at `/register` after plans are seeded.

For the already-configured workspace, run `./Start-StudioFlow.ps1` after starting Docker Desktop. It launches the built app and development storage in hidden background processes, preserving the database. Use `-SkipStorage` when connecting to an external S3 service. Logs are written under `work/studioflow-logs`.

The current workspace's demo owner is `raj@studioflow.test`, with development password `StudioFlow-Demo-2026!`. The same seeded development password was used for `admin@studioflow.test` (platform administrator), `arjun@studioflow.test` (photographer), `neha@studioflow.test` (editor), `karan@studioflow.test` (videographer), `isha@studioflow.test` (studio administrator), and `client@studioflow.test` (client portal). These accounts are fixtures for the local database only. Never seed them into production.

## Storage

Production: configure `S3_ENDPOINT` (omit for AWS), region, private bucket, and server-only credentials in `.env`. Use credentials restricted to the relevant bucket. Run `npm run storage:setup` to create the bucket if needed and configure origin-restricted CORS. It does not create a public-read policy.

Optional MinIO development service: set local credentials and run `docker compose --profile minio up -d`. Container-image downloads were denied by the registry in the current environment, so that deployment path has not been verified here.

The current workspace uses a loopback-only S3 test emulator on port 9000. For this development fallback, set `S3_ACCESS_KEY_ID=S3RVER`, `S3_SECRET_ACCESS_KEY=S3RVER`, `S3_ENDPOINT=http://127.0.0.1:9000`, and `S3_BUCKET=studioflow-private`, then run `npm run storage:dev` in a separate terminal. Files persist under the task's `work/local-object-storage` directory. **The emulator is test infrastructure, has known transitive development-dependency advisories, and must never be exposed or deployed.** Production uses the AWS SDK and a real private object store.

Uploads have signed five-minute PUT URLs. Completion verifies object length/type and decodes images before publication. JPEG, PNG, and WebP images are limited to 30 MB and 80 million pixels; MP4/QuickTime uploads are limited to 500 MB and checked for their container signature. Published originals use separate keys so reusing an upload URL cannot overwrite a published object. Photo previews are resized, watermarked JPEGs. Download URLs are short-lived; gallery URLs expire and can be rotated. Video previews are withheld when original downloads are disabled; video transcoding/watermarking is not implemented.

## Main workflows

1. Register a studio or sign into the seeded owner. Configure business details in **Studio settings**.
2. Create packages and clients, then bookings. Dates are validated; overlapping bookings for the same client are rejected.
3. Confirm a booking and use **Create project**. Assign employees through **More tools → Team assignments**. Create tasks, milestones, and equipment allocations. Database exclusion constraints reject overlapping active equipment allocations.
4. Add an invoice draft, add rows through **More tools → Invoice items**, then edit the invoice status to `ISSUED`. Record partial payments with unique references. **View** shows totals, receipts history, and the outstanding balance. **PDF** downloads the invoice. Issued financial records are protected from editing; unpaid invoices can be voided.
5. Create a project gallery, upload files, optionally set a password in **Studio settings**, then **Share** to copy a private link. Sharing again revokes the old token. Clients can also open their collection from the authenticated portal, select photos, comment, request revisions, and confirm a ready delivery.
6. Create employee profiles before creating photographer/editor/videographer logins. Link each login to its employee profile. Creative staff see assigned projects and can update progress/notes, and upload to assigned project galleries. Client logins require a matching client record.
7. `/platform` is restricted to `SUPER_ADMIN`: studios, activation, plans, subscription expiry, usage, support tickets, announcements, and audit logs.

Additional CRUD modules include leads, services, multi-event bookings, tasks, milestones, attendance, leave, equipment maintenance, expense categories, quotations, contracts, communications, feedback, notifications, and deliveries. Record detail panels show related histories. Reports calculate cash-basis collections, expenses, project surplus, package popularity, lead stages, booking outcomes, and equipment allocation hours from the database.

Public enquiry page: `/book/raj-photography` for the demo studio. Other studios use `/book/{tenant.slug}`. Submitted enquiries become tenant-scoped leads.

## Architecture and security

- `src/lib/service.ts`: catalog-whitelisted tenant service, role/permission checks, row scopes, reference validation, transaction locks, auditing, and business rules.
- `src/lib/catalog.ts` and `validation.ts`: shared module metadata and Zod validation used by forms and server APIs.
- `prisma/schema.prisma`: normalized UUID entities, decimal money fields, composite tenant foreign keys, timestamps and soft deletion.
- `prisma/migrations`: checked-in schema and integrity migrations. Review generated migrations: PostgreSQL exclusion/check constraints are managed in SQL and must be preserved.
- `src/lib/auth.ts`: bcrypt passwords, hashed opaque session tokens, HttpOnly SameSite cookies, persistent rate-limit buckets, origin checks. Sessions are validated against active users and tenants on every request.
- Tenant IDs are derived from the authenticated actor. Creative staff and clients receive additional row scopes. Platform administrators cannot use ordinary studio CRUD APIs.
- Subscription expiry and user/booking/storage limits are checked on the backend. Equipment allocations and payments are serialized through tenant transaction locks; the database independently rejects allocation overlaps.
- Configurable read/write overrides are available for studio administrators and accountants. Owner, client, creative-staff, and platform boundaries remain fixed.

## Integrations

`npm run notifications` processes queued notifications once. Email and WhatsApp use provider adapter endpoints configured with `EMAIL_API_URL/TOKEN` and `WHATSAPP_API_URL/TOKEN`. The generic adapter sends `{to, subject, text}` with an idempotency key; a provider-specific endpoint must translate that contract. Missing credentials leave jobs queued. Run a single worker or add an operational queue supervisor. No external notifications have been sent in this workspace.

`POST /api/webhooks/payment` provides a provider-neutral verified webhook contract: `x-studioflow-signature` is the hex HMAC-SHA256 of the raw JSON body. Payload: `{eventId, invoiceId, amount: "100.00", currency: "INR", timestamp: <Unix milliseconds>}`. It checks a five-minute timestamp window, deduplicates event IDs, and rejects overpayments. Configure `PAYMENT_WEBHOOK_SECRET` and implement a payment-provider adapter before connecting a gateway. Checkout, automatic subscription billing, refunds, and provider-specific signature formats are not implemented.

## Verification

```powershell
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
npm audit --omit=dev
```

Integration tests require migrated PostgreSQL and seeded plans. End-to-end HTTP tests additionally require the application and configured object storage to be running. They create isolated QA studios, exercise registration/CSRF/authorization/bookings/projects/invoices/payments/PDF/media/private galleries/logout, and remove their database fixtures afterward. Uploaded test objects may remain in the test bucket.

Browser QA covers owner sign-in, dashboard rendering, client creation/search/details, and responsive layout checks. The suites do not constitute an exhaustive security audit or load test.

Latest local verification (12 December 2026): production build completed; 6 unit tests, 6 database integration tests, and all 11 end-to-end workflow checks passed. The workflow includes authenticated client delivery confirmation and assigned-editor progress updates. The mobile dashboard was checked at a 390px viewport with no horizontal document overflow.

## Production preparation and known gaps

Deploy to a Node.js host with PostgreSQL and private S3 storage. Build with `npm ci && npm run build`; apply `npm run db:migrate` before starting with `npm start`. Configure HTTPS, `APP_URL`, `SESSION_SECURE=true`, database backups, restricted DB/storage credentials, monitoring, request limits at the reverse proxy, and a worker process. Test backup restoration and run independent security/load reviews before onboarding real tenants.

The following requested capabilities still need implementation or expansion:

- Payment checkout, automated SaaS billing, provider-specific WhatsApp/email adapters, and digital signatures.
- Password recovery, verified email onboarding, MFA, session/device management, and secure invitation delivery.
- Contract templates/signing and private document/receipt/task-attachment uploads (contract text records exist).
- Custom invoice templates/logos, formal payment-receipt PDFs, credit notes/refunds, and complete GST accounting/reporting. Current PDFs use a basic ASCII-safe template; non-Latin text needs embedded Unicode fonts.
- Detailed payroll/commission calculations, employee performance analytics, configurable workflow transitions, and advanced notification scheduling.
- Video transcoding/watermarking, malware scanning, multipart/resumable uploads, abandoned-object cleanup, and object-store lifecycle policies. Storage limits currently account for original metadata, not preview or staging object overhead.
- Relationship dropdowns currently show the first 50 related records; large-studio forms need searchable paginated selectors. Dashboard/report queries need database aggregation and caching for large tenants.
- Exhaustive mobile/accessibility checks, browser automation coverage for every module, observability, deployment CI, and full production threat modelling.

See `ARCHITECTURE.md` for the phased roadmap. Do not treat the existence of a module's CRUD screen as completion of every advanced feature in the original specification.

## Application entry points

- Public landing page: http://localhost:3000/
- Studio login: http://localhost:3000/login
- Studio registration: http://localhost:3000/register
- Platform administrator login: http://localhost:3000/admin/login
- Platform dashboard: http://localhost:3000/platform (SUPER_ADMIN only)

The platform login validates the super-admin role before issuing a session. Studio registration never grants platform administration. The seeded local platform account is admin@studioflow.test, using the configured SEED_PASSWORD.


## Supabase database

See [SUPABASE.md](SUPABASE.md) for database-only connection setup, separate runtime/migration URLs, Data API protection and migration instructions.

