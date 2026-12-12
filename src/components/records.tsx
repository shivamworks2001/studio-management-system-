"use client";

import { useEffect, useState } from "react";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Plus,
  Search,
  SlidersHorizontal,
  MoreHorizontal,
  Download,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ExternalLink,
} from "lucide-react";

import { toast } from "sonner";

import { catalog } from "@/lib/catalog";

import { schemaFor, progressSchema } from "@/lib/validation";

import { Badge, Button, Modal, money } from "./ui";

export async function api(url: string, method = "GET", body?: unknown) {
  const r = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Request failed");
  return data;
}

const descriptions: Record<string, string> = {
  clients: "Every great story starts with a connection.",
  bookings: "From the first enquiry to the final frame.",
  projects: "Keep every shoot, edit and delivery moving.",
  equipment: "Your creative toolkit, ready for the next shoot.",
  galleries: "Beautiful moments. Thoughtfully delivered.",
  invoices: "Less paperwork. More time behind the lens.",
  tasks: "Turn your best captures into finished stories.",
  employees: "The people behind every beautiful frame.",
  packages: "Experiences your clients will love.",
  leads: "Turn conversations into your next great project.",
};

export function Records({
  module,
  canWrite,
  canUpload = false,
  progressOnly = false,
}: {
  module: string;
  canWrite: boolean;
  canUpload?: boolean;
  progressOnly?: boolean;
}) {
  const config = catalog[module];
  const formFields = progressOnly
    ? config.fields.filter((f) => ["status", "notes"].includes(f.key))
    : config.fields;
  const [rows, setRows] = useState<any[]>([]),
    [count, setCount] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [status, setStatus] = useState(""),
    [editing, setEditing] = useState<any>(null),
    [open, setOpen] = useState(false),
    [archive, setArchive] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [detail, setDetail] = useState<any>(null),
    [references, setReferences] = useState<Record<string, any[]>>({});

  const form = useForm<Record<string, any>>({
    resolver: zodResolver(
      progressOnly ? progressSchema(module) : schemaFor(module),
    ) as any,
    defaultValues: {},
  });

  async function refresh() {
    setLoading(true);
    try {
      const data = await api(
        `/api/records/${module}?q=${encodeURIComponent(q)}&page=${page}`,
      );
      setRows(data.records);
      setCount(data.count);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(refresh, 200);
    return () => clearTimeout(timer);
  }, [module, q, page]);

  async function show(row?: any) {
    setEditing(row || null);
    const values: Record<string, any> = {};
    for (const f of formFields) {
      const v =
        row?.[f.key] ?? f.default ?? (f.type === "boolean" ? false : "");
      values[f.key] =
        f.type === "date" && v
          ? new Date(
              new Date(v).getTime() - new Date(v).getTimezoneOffset() * 60000,
            )
              .toISOString()
              .slice(0, 16)
          : v;
    }
    form.reset(values);
    setOpen(true);
    const result: Record<string, any[]> = {};
    await Promise.all(
      config.fields
        .filter((f) => f.relation)
        .map(async (f) => {
          try {
            result[f.key] = (await api("/api/records/" + f.relation)).records;
          } catch {
            result[f.key] = [];
          }
        }),
    );
    setReferences(result);
  }

  async function save(values: any) {
    setBusy(true);
    try {
      await api(
        "/api/records/" + module + (editing ? "/" + editing.id : ""),
        editing ? "PATCH" : "POST",
        values,
      );
      toast.success(editing ? "Changes saved" : "Record created");
      setOpen(false);
      await refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function workflow(row: any, action: string) {
    setBusy(true);
    try {
      const result = await api("/api/workflows", "POST", {
        action,
        id: row.id,
      });
      if (result.url) {
        await navigator.clipboard.writeText(result.url);
        toast.success("Private link copied. Store it safely.");
      } else toast.success(result.message || "Completed");
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const columns = config.fields
    .filter(
      (f) =>
        !["notes", "description", "body", "address", "boolean"].includes(
          f.key,
        ) && f.type !== "relation",
    )
    .slice(0, 5);

  const visible = rows.filter((r) => !status || r.status === status);
  const statusOptions = config.fields.find((f) => f.key === "status")?.options;

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR STUDIO, IN FOCUS</div>
          <h1>{config.title}</h1>
          <p>
            {descriptions[module] ||
              "Everything you need, organized in one place."}
          </p>
        </div>
        {canWrite && !progressOnly && !config.readOnly && (
          <Button onClick={() => show()}>
            <Plus size={17} />
            Add{" "}
            {config.singular.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}
          </Button>
        )}
      </div>
      <div className="panel">
        <div className="table-toolbar">
          <div className="tabs">
            <button className="selected" onClick={() => setStatus("")}>
              All {config.title.toLowerCase()} <span>{count}</span>
            </button>
            {statusOptions && (
              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {statusOptions.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          <label className="table-search">
            <Search size={17} />
            <input
              aria-label="Search records"
              placeholder={"Search " + config.title.toLowerCase() + "..."}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        {error ? (
          <div className="empty">
            <h3>Couldn’t load this workspace</h3>
            <p>{error}</p>
            <Button onClick={refresh}>Try again</Button>
          </div>
        ) : loading ? (
          <div className="skeleton-list">
            {[1, 2, 3, 4, 5].map((i) => (
              <div className="skeleton" key={i} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="empty">
            <span className="empty-icon">
              <FolderOpen size={30} />
            </span>
            <h3>
              {q || status
                ? "No matching records"
                : "A fresh start for your studio"}
            </h3>
            <p>
              {q || status
                ? "Try another search or filter."
                : "Add your first record to bring this workspace to life."}
            </p>
            {canWrite && !progressOnly && !config.readOnly && (
              <Button onClick={() => show()}>
                <Plus size={16} />
                Create your first record
              </Button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((f) => (
                    <th key={f.key}>{f.label}</th>
                  ))}
                  <th>Added</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => (
                  <tr key={r.id}>
                    {columns.map((f, j) => (
                      <td key={f.key}>
                        {j === 0 ? (
                          <div className="record-name">
                            <span className={"record-avatar tone-" + (i % 4)}>
                              {r.name
                                ?.split(" ")
                                .map((n: string) => n[0])
                                .slice(0, 2)
                                .join("")}
                            </span>
                            <b>{r[f.key]}</b>
                          </div>
                        ) : f.key === "status" || f.key === "condition" ? (
                          <Badge value={r[f.key] || "PENDING"} />
                        ) : f.type === "date" ? (
                          r[f.key] ? (
                            new Date(r[f.key]).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          ) : (
                            "—"
                          )
                        ) : f.type === "number" &&
                          /amount|price|salary|cost/i.test(f.key) ? (
                          money(r[f.key])
                        ) : (
                          String(r[f.key] ?? "—")
                        )}
                      </td>
                    ))}
                    <td className="muted">
                      {new Date(r.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="text-btn"
                          onClick={async () => {
                            try {
                              setDetail(
                                await api(`/api/details/${module}/${r.id}`),
                              );
                            } catch (e) {
                              toast.error((e as Error).message);
                            }
                          }}
                        >
                          View
                        </button>
                        {module === "media" && (
                          <button
                            className="text-btn"
                            onClick={async () => {
                              try {
                                const d = await api("/api/media", "POST", {
                                  action: "download",
                                  id: r.id,
                                });
                                window.location.assign(d.url);
                              } catch (e) {
                                toast.error((e as Error).message);
                              }
                            }}
                          >
                            Download
                          </button>
                        )}
                        {["invoices", "quotations"].includes(module) && (
                          <a
                            className="text-btn"
                            href={`/api/pdf/${module}/${r.id}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            PDF
                          </a>
                        )}
                        {canWrite &&
                          module === "bookings" &&
                          r.status === "CONFIRMED" && (
                            <button
                              className="text-btn"
                              disabled={busy}
                              onClick={() => workflow(r, "project")}
                            >
                              Create project
                            </button>
                          )}
                        {canWrite &&
                          module === "leads" &&
                          r.status !== "CONVERTED" && (
                            <button
                              className="text-btn"
                              disabled={busy}
                              onClick={() => workflow(r, "convert-lead")}
                            >
                              Convert
                            </button>
                          )}
                        {canWrite &&
                          module === "quotations" &&
                          r.status === "ACCEPTED" && (
                            <button
                              className="text-btn"
                              disabled={busy}
                              onClick={() => workflow(r, "convert-quotation")}
                            >
                              Book
                            </button>
                          )}
                        {module === "galleries" && (
                          <a className="text-btn" href={"/collections/" + r.id}>
                            Open collection
                          </a>
                        )}
                        {canUpload && module === "galleries" && (
                          <>
                            {canWrite && (
                              <button
                                className="text-btn"
                                disabled={busy}
                                onClick={() => workflow(r, "share")}
                              >
                                Share
                              </button>
                            )}
                            <label className="text-btn upload-label">
                              Upload
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const signed = await api(
                                      "/api/media",
                                      "POST",
                                      {
                                        action: "upload",
                                        galleryId: r.id,
                                        name: file.name,
                                        mimeType: file.type,
                                        size: file.size,
                                      },
                                    );
                                    const result = await fetch(signed.url, {
                                      method: "PUT",
                                      body: file,
                                      headers: { "Content-Type": file.type },
                                    });
                                    if (!result.ok)
                                      throw new Error("Storage upload failed");
                                    await api("/api/media", "POST", {
                                      action: "complete",
                                      id: signed.id,
                                    });
                                    toast.success("Upload complete");
                                  } catch (e) {
                                    toast.error((e as Error).message);
                                  }
                                }}
                              />
                            </label>
                          </>
                        )}
                        {canWrite && !config.readOnly && (
                          <>
                            <button
                              className="text-btn"
                              onClick={() => show(r)}
                            >
                              Edit
                            </button>
                            {!progressOnly &&
                              ![
                                "payments",
                                "invoice-items",
                                "invoices",
                              ].includes(module) && (
                                <button
                                  className="text-btn danger"
                                  onClick={() => setArchive(r)}
                                >
                                  Archive
                                </button>
                              )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-footer">
          <span>
            {count} records · Page {page} of{" "}
            {Math.max(1, Math.ceil(count / 50))}
          </span>
          <div>
            <button
              className="icon-btn"
              disabled={page === 1}
              aria-label="Previous page"
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              className="icon-btn"
              disabled={page * 50 >= count}
              aria-label="Next page"
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>
      <Modal
        open={!!detail}
        onOpenChange={() => setDetail(null)}
        title={detail?.record.name || "Record details"}
      >
        {detail && (
          <div className="settings-form">
            {detail.totals && (
              <div
                className="stats-grid"
                style={{ gridTemplateColumns: "repeat(3,1fr)" }}
              >
                {Object.entries(detail.totals).map(([k, v]) => (
                  <div className="stat-card" key={k}>
                    <span>{k}</span>
                    <strong style={{ fontSize: 18 }}>{money(String(v))}</strong>
                  </div>
                ))}
              </div>
            )}
            <dl className="detail-fields">
              {config.fields
                .filter((f) => f.type !== "relation")
                .map((f) => (
                  <div key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>{String(detail.record[f.key] ?? "—")}</dd>
                  </div>
                ))}
            </dl>
            {Object.entries(detail.related).map(([name, items]) => (
              <section key={name} style={{ marginTop: 24 }}>
                <h3 style={{ textTransform: "capitalize", marginBottom: 12 }}>
                  {name}
                </h3>
                {(items as any[]).length ? (
                  (items as any[]).map((item) => (
                    <div className="team-item" key={item.id}>
                      <div>
                        <h4>{item.name}</h4>
                        <small>
                          {item.employee?.name ||
                            item.body ||
                            item.notes ||
                            item.reference ||
                            ""}
                        </small>
                      </div>
                      {item.status && <Badge value={item.status} />}{" "}
                      {(item.amount || item.unitPrice) && (
                        <b>{money(item.amount || item.unitPrice)}</b>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="muted">No records yet.</p>
                )}
              </section>
            ))}
          </div>
        )}
      </Modal>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={
          (editing ? "Edit " : "New ") +
          config.singular.replace(/([a-z])([A-Z])/g, "$1 $2")
        }
      >
        <form onSubmit={form.handleSubmit(save)} className="record-form">
          <div className="form-grid">
            {formFields.map((f) => (
              <label
                className={f.type === "textarea" ? "full" : ""}
                key={f.key}
              >
                <span>
                  {f.label}
                  {f.required ? " *" : ""}
                </span>
                {f.type === "relation" ? (
                  <select {...form.register(f.key)}>
                    <option value="">Select {f.label.toLowerCase()}</option>
                    {references[f.key]?.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                ) : f.options ? (
                  <select {...form.register(f.key)}>
                    {f.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea rows={3} {...form.register(f.key)} />
                ) : (
                  <input
                    type={
                      f.type === "date"
                        ? "datetime-local"
                        : f.type === "number"
                          ? "number"
                          : f.type === "boolean"
                            ? "checkbox"
                            : f.key === "email"
                              ? "email"
                              : "text"
                    }
                    step={f.type === "number" ? "0.01" : undefined}
                    {...form.register(f.key)}
                  />
                )}{" "}
                {form.formState.errors[f.key] && (
                  <small className="field-error">
                    {String(form.formState.errors[f.key]?.message)}
                  </small>
                )}
              </label>
            ))}
          </div>
          <div className="form-actions">
            <Button
              type="button"
              className="secondary"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button disabled={busy}>
              {busy ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={!!archive}
        onOpenChange={() => setArchive(null)}
        title="Archive this record?"
      >
        <p className="dialog-copy">
          {archive?.name} will be removed from active lists. Its history remains
          in your studio records.
        </p>
        <div className="form-actions">
          <Button className="secondary" onClick={() => setArchive(null)}>
            Keep record
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/api/records/${module}/${archive.id}`, "DELETE");
                setArchive(null);
                toast.success("Record archived");
                refresh();
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Archive record
          </Button>
        </div>
      </Modal>
    </>
  );
}
