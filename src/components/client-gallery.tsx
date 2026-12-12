"use client";

import { useState } from "react";

import { Aperture, Heart, Download } from "lucide-react";

import { toast } from "sonner";

import { api } from "./records";

export function ClientGallery({
  token,
  authenticated = false,
  readOnly = false,
}: {
  token: string;
  authenticated?: boolean;
  readOnly?: boolean;
}) {
  const [data, setData] = useState<any>(null),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [comment, setComment] = useState("");
  async function call(body: any) {
    return api(
      (authenticated ? "/api/portal/gallery/" : "/api/gallery/") + token,
      "POST",
      { password, ...body },
    );
  }
  return (
    <div className="page-content" style={{ maxWidth: 1200 }}>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Aperture size={22} /> STUDIOFLOW PRIVATE COLLECTION
          </div>
          <h1>{data?.name || "Your moments, beautifully kept."}</h1>
          <p>
            {data?.studio ||
              "Open your private gallery to view and select your favourite frames."}
          </p>
        </div>
      </div>
      {!data ? (
        <form
          className="panel settings-form"
          style={{ maxWidth: 430 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              setData(await call({ action: "view" }));
              setError("");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {!authenticated && (
            <label>
              <span>Gallery password (if provided)</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {error && <p className="error-box">{error}</p>}
          <button className="btn" disabled={busy}>
            {busy ? "Opening..." : "Open private gallery"}
          </button>
        </form>
      ) : (
        <>
          <div className="form-actions" style={{ marginTop: 0 }}>
            <button
              className="btn secondary"
              onClick={async () => {
                try {
                  setData(await call({ action: "view", page: data.page }));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Refresh previews
            </button>
            {!readOnly && (
              <button
                className="btn secondary"
                onClick={async () => {
                  try {
                    await call({ action: "confirm" });
                    toast.success("Delivery receipt confirmed");
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Confirm delivery received
              </button>
            )}
          </div>
          <div className="gallery-grid">
            {data.assets.map((a: any) => (
              <div className="gallery-card" key={a.id}>
                {!a.url ? (
                  <div className="empty">
                    <p>
                      Video preview is available when your studio enables
                      downloads.
                    </p>
                  </div>
                ) : a.mimeType.startsWith("video") ? (
                  <video controls src={a.url} />
                ) : (
                  <img src={a.url} alt={a.name} />
                )}
                <div>
                  <b>{a.name}</b>
                  <div className="row-actions">
                    {!readOnly && (
                      <button
                        className="text-btn"
                        onClick={async () => {
                          try {
                            await call({
                              action: "select",
                              id: a.id,
                              selected: !a.selected,
                            });
                            setData({
                              ...data,
                              assets: data.assets.map((v: any) =>
                                v.id === a.id
                                  ? { ...v, selected: !v.selected }
                                  : v,
                              ),
                            });
                          } catch (e) {
                            toast.error((e as Error).message);
                          }
                        }}
                      >
                        <Heart
                          size={18}
                          fill={a.selected ? "#a895c5" : "none"}
                        />{" "}
                        {a.selected ? "Selected" : "Select favourite"}
                      </button>
                    )}
                    {data.allowDownloads && (
                      <button
                        className="text-btn"
                        onClick={async () => {
                          try {
                            const r = await call({
                              action: "download",
                              id: a.id,
                            });
                            window.location.assign(r.url);
                          } catch (e) {
                            toast.error((e as Error).message);
                          }
                        }}
                      >
                        <Download size={18} />
                        Download
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="form-actions">
            <button
              className="btn secondary"
              disabled={data.page <= 1}
              onClick={async () => {
                try {
                  setData(await call({ action: "view", page: data.page - 1 }));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Previous photos
            </button>
            <span>Page {data.page}</span>
            <button
              className="btn secondary"
              disabled={!data.hasMore}
              onClick={async () => {
                try {
                  setData(await call({ action: "view", page: data.page + 1 }));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Next photos
            </button>
          </div>
          {!data.assets.length && (
            <div className="empty">
              <h3>Your collection is on its way</h3>
              <p>Your studio will upload your photos here.</p>
            </div>
          )}
          {!readOnly && (
            <form
              className="panel settings-form"
              style={{ marginTop: 24 }}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await call({ action: "comment", body: comment });
                  setComment("");
                  toast.success("Feedback sent to your studio");
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              <label>
                <span>A note for your studio</span>
                <textarea
                  required
                  maxLength={2000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your feedback or request a revision..."
                />
              </label>
              <button className="btn">Send feedback</button>
              <button
                className="btn secondary"
                type="button"
                style={{ marginLeft: 12 }}
                onClick={async () => {
                  try {
                    await call({ action: "revision", body: comment });
                    setComment("");
                    toast.success("Revision requested");
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Request revision
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
