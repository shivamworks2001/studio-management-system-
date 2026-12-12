# StudioFlow architecture and verification roadmap

Next.js App Router and TypeScript serve the application and JSON APIs. PostgreSQL is the system of record; Prisma owns migrations. Private S3 objects are referenced by metadata only. The browser never receives storage credentials. All mutations pass through Zod schemas, authenticated service authorization, and tenant-scoped queries.

## Implementation phases
1. Foundation: relational schema, opaque hashed sessions, registration, role policies, subscription checks, application shell, live dashboard. Verify authentication and isolation.
2. Business: CRM, leads, packages, bookings and events, calendar. Verify validation and booking conflicts.
3. Operations: projects, tasks, milestones, employees, attendance, leave, equipment allocations. Verify cross-tenant references and overlapping allocations.
4. Finance: quotation and invoice items, decimal arithmetic, payments, expenses, PDF, financial reports. Verify totals and overpayment prevention.
5. Media: galleries, metadata, signed uploads/downloads, selections, comments, editing and delivery. Verify private access and quotas.
6. SaaS: platform administration, plans, subscriptions, support and audit. Verify platform/studio role separation and expiry.
7. Verification: typecheck, build, unit and PostgreSQL integration tests; document deployment requirements and remaining limitations honestly.

## Security boundaries
Session cookies contain random 256-bit tokens; only SHA-256 hashes are stored. Passwords use bcrypt. Membership is resolved on every request. Tenant IDs come from the session, never from submitted JSON. Composite foreign keys make cross-tenant relationships invalid. Staff and clients have additional row-level scopes. Administrative role mutations cannot be performed through ordinary CRUD. Same-origin checks protect cookie-authenticated mutations. Rate limiting uses persistent database buckets. Database transactions serialize conflicting allocations, counters and payment changes. Audit records are written in the mutation transaction.

## Deployment
Deploy to a Node.js host with PostgreSQL and private S3-compatible storage. Apply migrations before starting. Run behind HTTPS, set secure cookies, configure trusted APP_URL and storage CORS. Integration adapters deliberately require external credentials and delivery workers; no external notification or payment is represented as sent without a provider response.
