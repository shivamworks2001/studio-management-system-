"use client";
import { useEffect, useState } from "react";
import { Aperture } from "lucide-react";
import { toast } from "sonner";
import { api } from "./records";
import { money, Badge } from "./ui";
export function Platform() {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState("");
  async function load() {
    try {
      setData(await api("/api/platform"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function post(body: any) {
    try {
      await api("/api/platform", "POST", body);
      toast.success("Platform updated");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  if (error) return <p>{error}</p>;
  if (!data) return <div className="skeleton" />;
  const active = data.tenants.filter((t: any) => t.active);
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">STUDIOFLOW PLATFORM ADMINISTRATION</div>
          <h1>
            <Aperture style={{ display: "inline" }} /> The studios behind the
            stories.
          </h1>
          <p>Manage subscriptions, access and platform operations.</p>
        </div>
        <button
          className="btn secondary"
          onClick={async () => {
            await api("/api/auth/logout", "POST");
            window.location.assign("/login");
          }}
        >
          Sign out
        </button>
      </div>
      <div className="stats-grid">
        {[
          ["Registered studios", data.tenants.length],
          ["Active studios", active.length],
          [
            "Trial studios",
            data.tenants.filter((t: any) => t.subscription?.status === "TRIAL")
              .length,
          ],
          [
            "Monthly recurring revenue",
            money(
              data.tenants
                .filter(
                  (t: any) =>
                    t.active &&
                    t.subscription?.status === "ACTIVE" &&
                    new Date(t.subscription.expiresAt) > new Date(),
                )
                .reduce(
                  (s: number, t: any) =>
                    s + Number(t.subscription.plan.monthlyPrice),
                  0,
                ),
            ),
          ],
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="panel table-wrap">
        <div className="panel-heading">
          <h3>Studio subscriptions & usage</h3>
        </div>
        <table>
          <thead>
            <tr>
              <th>Studio</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Usage</th>
              <th>Subscription</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {data.tenants.map((t: any) => (
              <tr key={t.id}>
                <td>
                  <b>{t.name}</b>
                  <br />
                  {t.email}
                </td>
                <td>{t.subscription?.plan.name}</td>
                <td>
                  <Badge value={t.active ? "ACTIVE" : "DISABLED"} />
                </td>
                <td>
                  {t._count.users} users · {t._count.bookingRecords} bookings
                  <br />
                  {Math.round(
                    Number(
                      data.storage.find((s: any) => s.tenantId === t.id)?._sum
                        .size || 0,
                    ) / 1048576,
                  )}{" "}
                  MB
                </td>
                <td>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      post({
                        action: "subscription",
                        tenantId: t.id,
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                      });
                    }}
                  >
                    <select name="planId" defaultValue={t.subscription?.planId}>
                      {data.plans.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select name="status" defaultValue={t.subscription?.status}>
                      {["TRIAL", "ACTIVE", "EXPIRED", "CANCELLED"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      type="date"
                      name="expiresAt"
                      defaultValue={t.subscription?.expiresAt.slice(0, 10)}
                      required
                    />
                    <button className="text-btn">Save subscription</button>
                  </form>
                </td>
                <td>
                  <button
                    className="text-btn"
                    onClick={() =>
                      post({ action: "tenant", id: t.id, active: !t.active })
                    }
                  >
                    {t.active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="settings-grid" style={{ marginTop: 24 }}>
        <div className="panel">
          <div className="panel-heading">
            <h3>Create or update a plan by name</h3>
          </div>
          <form
            className="settings-form"
            onSubmit={(e) => {
              e.preventDefault();
              post({
                action: "plan",
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            {[
              "name",
              "monthlyPrice",
              "maxUsers",
              "maxBookings",
              "storageGB",
            ].map((k) => (
              <label key={k}>
                <span>{k}</span>
                <input
                  name={k}
                  type={k === "name" ? "text" : "number"}
                  required
                  min={k === "monthlyPrice" ? 0 : 1}
                />
              </label>
            ))}
            <button className="btn">Save plan</button>
          </form>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>System announcement</h3>
          </div>
          <form
            className="settings-form"
            onSubmit={(e) => {
              e.preventDefault();
              post({
                action: "announcement",
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            <label>
              <span>Title</span>
              <input required name="name" />
            </label>
            <label>
              <span>Announcement</span>
              <textarea required name="body" />
            </label>
            <button className="btn">Send in-app announcement</button>
          </form>
          <div className="panel-heading">
            <h3>Support tickets</h3>
          </div>
          {data.tickets.map((t: any) => (
            <div className="settings-form" key={t.id}>
              <h4>
                {t.name} · {t.tenant.name}
              </h4>
              <p>{t.body}</p>
              <select
                value={t.status}
                onChange={(e) =>
                  post({ action: "ticket", id: t.id, status: e.target.value })
                }
              >
                {["OPEN", "IN_PROGRESS", "RESOLVED"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <div className="panel-heading">
          <h3>Audit trail</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {data.audits.map((a: any) => (
                <tr key={a.id}>
                  <td>{new Date(a.createdAt).toLocaleString()}</td>
                  <td>{a.action}</td>
                  <td>{a.entity}</td>
                  <td>{a.actorId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
