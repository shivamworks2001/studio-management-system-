"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "./records";
import { catalog } from "@/lib/catalog";
export function Settings() {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [clients, setClients] = useState<any[]>([]),
    [employees, setEmployees] = useState<any[]>([]),
    [galleries, setGalleries] = useState<any[]>([]);
  async function load() {
    try {
      setData(await api("/api/settings"));
      setClients((await api("/api/records/clients")).records);
      setEmployees((await api("/api/records/employees")).records);
      setGalleries((await api("/api/records/galleries")).records);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(e: React.FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    setBusy(true);
    const target = e.currentTarget;
    const body: any = Object.fromEntries(new FormData(target));
    if (action === "permission") {
      body.canRead = body.canRead === "on";
      body.canWrite = body.canWrite === "on";
    }
    for (const k of ["employeeId", "clientId"]) if (!body[k]) delete body[k];
    try {
      await api("/api/settings", "POST", { ...body, action });
      toast.success("Settings saved");
      load();
      if (action !== "profile") target.reset();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <div className="empty">
        <h1>Settings unavailable</h1>
        <p>{error}</p>
      </div>
    );
  if (!data) return <div className="skeleton" />;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MAKE IT YOURS</div>
          <h1>Studio settings</h1>
          <p>Your business profile, people and access.</p>
        </div>
      </div>
      <div className="settings-grid">
        <div className="panel">
          <div className="panel-heading">
            <h3>Business profile</h3>
          </div>
          <form className="settings-form" onSubmit={(e) => save(e, "profile")}>
            {["name", "email", "phone", "address", "gstin"].map((k) => (
              <label key={k}>
                <span>
                  {k === "gstin" ? "GSTIN" : k[0].toUpperCase() + k.slice(1)}
                </span>
                <input
                  name={k}
                  defaultValue={data.tenant[k]}
                  required={["name", "email"].includes(k)}
                  type={k === "email" ? "email" : "text"}
                />
              </label>
            ))}
            <button className="btn" disabled={busy}>
              Save profile
            </button>
          </form>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Subscription</h3>
          </div>
          <div className="settings-form">
            <h2>{data.tenant.subscription?.plan.name}</h2>
            <p className="dialog-copy">
              Status: {data.tenant.subscription?.status}
              <br />
              Expires:{" "}
              {data.tenant.subscription &&
                new Date(
                  data.tenant.subscription.expiresAt,
                ).toLocaleDateString()}
              <br />
              Team limit: {data.tenant.subscription?.plan.maxUsers}
              <br />
              Booking limit: {data.tenant.subscription?.plan.maxBookings}
              <br />
              Storage:{" "}
              {data.tenant.subscription &&
                Math.round(
                  Number(data.tenant.subscription.plan.storageBytes) /
                    1073741824,
                )}{" "}
              GB
            </p>
            <a href="/support-tickets" className="btn secondary">
              Contact support about your plan
            </a>
          </div>
          <div className="panel-heading">
            <h3>Workspace users</h3>
          </div>
          {data.users.map((u: any) => (
            <div
              className="team-item"
              style={{ padding: "12px 24px" }}
              key={u.id}
            >
              <div>
                <h4>{u.name}</h4>
                <small>
                  {u.email} · {u.role}
                </small>
              </div>
              {u.role !== "STUDIO_OWNER" && u.active && (
                <button
                  className="text-btn danger"
                  onClick={async () => {
                    try {
                      await api("/api/settings", "POST", {
                        action: "disable-user",
                        id: u.id,
                      });
                      load();
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  Disable
                </button>
              )}
              {!u.active && <small>Disabled</small>}
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Create team or client login</h3>
          </div>
          <form className="settings-form" onSubmit={(e) => save(e, "user")}>
            {["name", "email", "password"].map((k) => (
              <label key={k}>
                <span>
                  {k === "password" ? "Initial password (12+ characters)" : k}
                </span>
                <input
                  name={k}
                  type={
                    k === "password"
                      ? "password"
                      : k === "email"
                        ? "email"
                        : "text"
                  }
                  required
                  minLength={k === "password" ? 12 : 2}
                />
              </label>
            ))}
            <label>
              <span>Role</span>
              <select name="role">
                {[
                  "STUDIO_ADMIN",
                  "PHOTOGRAPHER",
                  "VIDEOGRAPHER",
                  "EDITOR",
                  "ACCOUNTANT",
                  "CLIENT",
                ].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Employee (required for creative staff)</span>
              <select name="employeeId">
                <option value="">None</option>
                {employees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Client (required for client access)</span>
              <select name="clientId">
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={busy}>
              Create login
            </button>
          </form>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Permission overrides</h3>
          </div>
          <form
            className="settings-form"
            onSubmit={(e) => save(e, "permission")}
          >
            <label>
              <span>Role</span>
              <select name="role">
                <option>STUDIO_ADMIN</option>
                <option>ACCOUNTANT</option>
              </select>
            </label>
            <label>
              <span>Module</span>
              <select name="module">
                {Object.entries(catalog).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Allow read</span>
              <input name="canRead" type="checkbox" />
            </label>
            <label>
              <span>Allow write</span>
              <input name="canWrite" type="checkbox" />
            </label>
            <button className="btn" disabled={busy}>
              Save permissions
            </button>
          </form>
          <div className="panel-heading">
            <h3>Protect a gallery</h3>
          </div>
          <form
            className="settings-form"
            onSubmit={(e) => save(e, "gallery-password")}
          >
            <label>
              <span>Gallery</span>
              <select name="id" required>
                {galleries.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Password</span>
              <input type="password" name="password" required minLength={8} />
            </label>
            <button className="btn" disabled={busy}>
              Set gallery password
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
