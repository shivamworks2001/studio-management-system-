"use client";
import { useState } from "react";
import { Aperture, CheckCircle } from "lucide-react";
import { api } from "./records";
import { money } from "./ui";
export function InquiryForm({
  studio,
  slug,
  packages,
}: {
  studio: string;
  slug: string;
  packages: { name: string; description: string; price: string }[];
}) {
  const [done, setDone] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="page-content" style={{ maxWidth: 1000 }}>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Aperture size={25} /> {studio}
          </div>
          <h1>Let’s tell your story.</h1>
          <p>Weddings, celebrations, and everything worth remembering.</p>
        </div>
      </div>
      <div className="gallery-grid">
        {packages.map((p) => (
          <div className="panel settings-form" key={p.name}>
            <h3>{p.name}</h3>
            <p style={{ margin: "15px 0" }}>{p.description}</p>
            <strong>From {money(p.price)} + applicable taxes</strong>
          </div>
        ))}
      </div>
      <div className="panel settings-form" style={{ marginTop: 24 }}>
        {done ? (
          <div className="empty">
            <CheckCircle />
            <h2>Your story starts here.</h2>
            <p>The studio has received your enquiry and will be in touch.</p>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api(
                  "/api/public/" + slug,
                  "POST",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                setDone(true);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2>Tell us about your shoot</h2>
            {["name", "email", "phone"].map((k) => (
              <label key={k}>
                <span>{k[0].toUpperCase() + k.slice(1)}</span>
                <input
                  required
                  name={k}
                  type={k === "email" ? "email" : "text"}
                  minLength={k === "phone" ? 7 : 2}
                />
              </label>
            ))}
            <label>
              <span>Your occasion, preferred dates and location</span>
              <textarea required name="notes" minLength={10} maxLength={2000} />
            </label>
            <input
              name="website"
              tabIndex={-1}
              className="sr-only"
              autoComplete="off"
              aria-hidden="true"
            />
            {error && <p className="error-box">{error}</p>}
            <button className="btn" disabled={busy}>
              {busy ? "Sending..." : "Send your enquiry"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
