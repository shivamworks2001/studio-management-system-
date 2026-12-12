import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "../../src/lib/db";

const base = process.env.APP_URL || "http://localhost:3000";
test("HTTP workflow: registration through private gallery delivery", async (t) => {
  const suffix = randomUUID(),
    email = `qa-${suffix}@example.com`,
    password = "QA-" + randomUUID();
  let cookie = "";
  let tenantId: string | undefined;
  async function request(
    path: string,
    method = "GET",
    body?: unknown,
    customCookie = cookie,
    origin = base,
  ) {
    return fetch(base + path, {
      method,
      headers: {
        Origin: origin,
        ...(customCookie ? { Cookie: customCookie } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
  }
  async function ok(path: string, method = "GET", body?: unknown) {
    const r = await request(path, method, body);
    const value = await r.json();
    assert.ok(r.ok, `${method} ${path}: ${JSON.stringify(value)}`);
    return value;
  }
  try {
    await t.test("Registers studio and sets HttpOnly session", async () => {
      const r = await request("/api/auth/register", "POST", {
        name: "QA Owner",
        studio: "QA Studio " + suffix,
        email,
        password,
      });
      assert.equal(r.status, 201);
      const set = r.headers.get("set-cookie")!;
      assert.match(set, /HttpOnly/i);
      assert.match(set, /SameSite=lax/i);
      cookie = set.split(";")[0];
      tenantId = (await db.user.findUniqueOrThrow({ where: { email } }))
        .tenantId!;
    });
    await t.test(
      "Unauthenticated, cross-origin and platform access are denied",
      async () => {
        assert.equal(
          (await request("/api/records/clients", "GET", undefined, "")).status,
          401,
        );
        assert.equal(
          (
            await request(
              "/api/records/clients",
              "POST",
              { name: "Wrong" },
              cookie,
              "https://other.example",
            )
          ).status,
          403,
        );
        assert.equal((await request("/api/platform")).status, 403);
      },
    );
    const client = await ok("/api/records/clients", "POST", {
      name: "QA Couple",
      email: "couple@example.com",
      phone: "9000012345",
    });
    const pkg = await ok("/api/records/packages", "POST", {
      name: "QA Wedding",
      price: 10000,
    });
    const booking = await ok("/api/records/bookings", "POST", {
      name: "QA Wedding day",
      clientId: client.id,
      packageId: pkg.id,
      startsAt: "2027-04-03T10:00:00Z",
      endsAt: "2027-04-03T18:00:00Z",
      location: "Mumbai",
      status: "CONFIRMED",
      amount: 10000,
    });
    await t.test("Converts confirmed booking into a project", async () => {
      await ok("/api/workflows", "POST", { action: "project", id: booking.id });
    });
    const project = (await ok("/api/records/projects")).records[0];
    let invoice: any;
    await t.test(
      "Issues invoice, records partial payment, and serves valid PDF",
      async () => {
        invoice = await ok("/api/records/invoices", "POST", {
          name: "QA invoice",
          clientId: client.id,
          bookingId: booking.id,
          dueAt: "2027-04-10",
        });
        await ok("/api/records/invoice-items", "POST", {
          name: "Wedding package",
          invoiceId: invoice.id,
          quantity: 1,
          unitPrice: 10000,
          taxRate: 18,
        });
        await ok("/api/records/invoices/" + invoice.id, "PATCH", {
          name: "QA invoice",
          clientId: client.id,
          bookingId: booking.id,
          dueAt: "2027-04-10",
          status: "ISSUED",
        });
        await ok("/api/records/payments", "POST", {
          name: "Advance",
          invoiceId: invoice.id,
          amount: 3000,
          date: "2027-04-01",
          reference: suffix,
        });
        const details = await ok("/api/details/invoices/" + invoice.id);
        assert.equal(details.totals.balance, "8800.00");
        const pdf = await request("/api/pdf/invoices/" + invoice.id);
        assert.equal(pdf.status, 200);
        assert.match(pdf.headers.get("content-type")!, /pdf/);
        assert.equal(
          Buffer.from(await pdf.arrayBuffer())
            .subarray(0, 5)
            .toString(),
          "%PDF-",
        );
      },
    );
    await t.test(
      "All authenticated pages render without server error boundary",
      async () => {
        for (const path of [
          "/dashboard",
          "/reports",
          "/calendar",
          "/clients",
          "/bookings",
          "/projects",
          "/galleries",
          "/settings",
        ]) {
          const r = await request(path);
          assert.equal(r.status, 200, path);
          const html = await r.text();
          assert.ok(!html.includes("Attempted to call money()"), path);
          assert.ok(!html.includes("Something didn’t load"), path);
        }
      },
    );
    const gallery = await ok("/api/records/galleries", "POST", {
      name: "QA collection",
      projectId: project.id,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      allowDownloads: false,
    });
    let media: any, token: string;
    await t.test(
      "Uploads image to object storage and creates watermarked preview",
      async () => {
        const bytes = await sharp({
          create: {
            width: 600,
            height: 400,
            channels: 3,
            background: "#708090",
          },
        })
          .jpeg()
          .toBuffer();
        const upload = await ok("/api/media", "POST", {
          action: "upload",
          galleryId: gallery.id,
          name: "qa-photo.jpg",
          mimeType: "image/jpeg",
          size: bytes.length,
        });
        const put = await fetch(upload.url, {
          method: "PUT",
          headers: { "Content-Type": "image/jpeg" },
          body: new Uint8Array(bytes),
        });
        assert.equal(put.status, 200, await put.text());
        await ok("/api/media", "POST", { action: "complete", id: upload.id });
        media = await db.mediaAsset.findUniqueOrThrow({
          where: { id: upload.id },
        });
        assert.ok(media.previewKey);
        assert.ok(media.objectKey.endsWith("/original"));
        assert.equal(media.status, "READY");
      },
    );
    await t.test(
      "Private gallery enforces password, selections and download permissions",
      async () => {
        await ok("/api/settings", "POST", {
          action: "gallery-password",
          id: gallery.id,
          password: "Gallery-QA-Password",
        });
        const share = await ok("/api/workflows", "POST", {
          action: "share",
          id: gallery.id,
        });
        token = share.url.split("/").pop();
        assert.equal(
          (
            await request(
              "/api/gallery/" + token,
              "POST",
              { action: "view" },
              "",
            )
          ).status,
          401,
        );
        const g = await ok("/api/gallery/" + token, "POST", {
          action: "view",
          password: "Gallery-QA-Password",
        });
        assert.equal(g.assets.length, 1);
        assert.match(g.assets[0].url, /preview/);
        const preview = await fetch(g.assets[0].url);
        assert.equal(preview.status, 200);
        await ok("/api/gallery/" + token, "POST", {
          action: "select",
          id: media.id,
          selected: true,
          password: "Gallery-QA-Password",
        });
        assert.equal(
          await db.photoSelection.count({
            where: { tenantId, approved: true },
          }),
          1,
        );
        assert.equal(
          (
            await request("/api/gallery/" + token, "POST", {
              action: "download",
              id: media.id,
              password: "Gallery-QA-Password",
            })
          ).status,
          403,
        );
      },
    );
    await t.test(
      "Sharing link rotation invalidates the previous token",
      async () => {
        await ok("/api/workflows", "POST", { action: "share", id: gallery.id });
        assert.equal(
          (
            await request("/api/gallery/" + token, "POST", {
              action: "view",
              password: "Gallery-QA-Password",
            })
          ).status,
          404,
        );
      },
    );
    await t.test(
      "Client portal opens only its galleries and confirms delivery",
      async () => {
        const clientEmail = "portal-" + suffix + "@example.com";
        await ok("/api/settings", "POST", {
          action: "user",
          name: "QA Client",
          email: clientEmail,
          password,
          role: "CLIENT",
          clientId: client.id,
        });
        const login = await request(
          "/api/auth/login",
          "POST",
          { email: clientEmail, password },
          "",
        );
        assert.equal(login.status, 200);
        const clientCookie = login.headers.get("set-cookie")!.split(";")[0];
        const view = await request(
          "/api/portal/gallery/" + gallery.id,
          "POST",
          { action: "view" },
          clientCookie,
        );
        assert.equal(view.status, 200);
        assert.equal((await view.json()).assets.length, 1);
        assert.equal(
          (
            await request(
              "/api/portal/gallery/" + randomUUID(),
              "POST",
              { action: "view" },
              clientCookie,
            )
          ).status,
          404,
        );
        await ok("/api/records/deliveries", "POST", {
          name: "QA delivery",
          projectId: project.id,
          galleryId: gallery.id,
          status: "READY",
          dueAt: new Date().toISOString(),
        });
        assert.equal(
          (
            await request(
              "/api/portal/gallery/" + gallery.id,
              "POST",
              { action: "confirm" },
              clientCookie,
            )
          ).status,
          200,
        );
        assert.ok(
          (
            await db.delivery.findFirstOrThrow({
              where: { tenantId, galleryId: gallery.id },
            })
          ).confirmedAt,
        );
        assert.equal(
          (
            await request(
              "/api/portal/gallery/" + gallery.id,
              "POST",
              { action: "revision", body: "Please adjust the colour grading." },
              clientCookie,
            )
          ).status,
          200,
        );
      },
    );
    await t.test(
      "Assigned editors update progress without management fields",
      async () => {
        const employee = await ok("/api/records/employees", "POST", {
          name: "QA Editor",
          email: "editor-" + suffix + "@example.com",
        });
        await ok("/api/settings", "POST", {
          action: "user",
          name: "QA Editor",
          email: employee.email,
          password,
          role: "EDITOR",
          employeeId: employee.id,
        });
        await ok("/api/records/assignments", "POST", {
          name: "Editing",
          projectId: project.id,
          employeeId: employee.id,
        });
        const task = await ok("/api/records/tasks", "POST", {
          name: "Edit photos",
          projectId: project.id,
          employeeId: employee.id,
          dueAt: "2027-04-20",
        });
        const login = await request(
          "/api/auth/login",
          "POST",
          { email: employee.email, password },
          "",
        );
        const editorCookie = login.headers.get("set-cookie")!.split(";")[0];
        const update = await request(
          "/api/records/tasks/" + task.id,
          "PATCH",
          { status: "IN_PROGRESS", notes: "First pass complete" },
          editorCookie,
        );
        assert.equal(update.status, 200, await update.text());
        assert.equal(
          (
            await request(
              "/api/records/payments",
              "GET",
              undefined,
              editorCookie,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await request(
              "/api/records/tasks/" + task.id,
              "PATCH",
              { status: "COMPLETED", notes: "", projectId: randomUUID() },
              editorCookie,
            )
          ).status,
          422,
        );
      },
    );
    await t.test("Logout revokes the persisted session", async () => {
      await ok("/api/auth/logout", "POST");
      assert.equal((await request("/api/records/clients")).status, 401);
    });
  } finally {
    if (tenantId) {
      await db.session.deleteMany({ where: { user: { tenantId } } });
      await db.user.updateMany({
        where: { tenantId },
        data: { clientId: null },
      });
      const order = [
        "photoSelection",
        "comment",
        "mediaAsset",
        "delivery",
        "gallery",
        "payment",
        "invoiceItem",
        "invoice",
        "projectTask",
        "projectMilestone",
        "projectMember",
        "equipmentAllocation",
        "project",
        "bookingEvent",
        "booking",
        "quotation",
        "package",
        "communication",
        "feedback",
        "contract",
        "lead",
        "employee",
        "client",
        "notification",
        "auditLog",
        "permission",
        "subscription",
        "user",
      ];
      for (const model of order)
        await (db as any)[model].deleteMany({ where: { tenantId } });
      await db.tenant.delete({ where: { id: tenantId } });
    }
    await db.$disconnect();
  }
});
