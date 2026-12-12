"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Aperture, Camera, Check } from "lucide-react";
import { loginSchema, registerSchema } from "@/lib/validation";
import { api } from "./records";
export function AuthForm({
  register = false,
  admin = false,
}: {
  register?: boolean;
  admin?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<Record<string, any>>({
    resolver: zodResolver(register ? registerSchema : loginSchema) as any,
  });
  return (
    <div className="auth-page">
      <div className="auth-story">
        <div className="brand">
          <Aperture size={32} /> StudioFlow.
        </div>
        <div>
          <div className="eyebrow">LESS ADMIN. MORE CREATING.</div>
          <h1>
            Your craft.
            <br />
            Your business.
            <br />
            <em>Perfectly in focus.</em>
          </h1>
          <p>
            One calm workspace for the people, projects and moments that make
            your studio.
          </p>
          <div className="auth-features">
            <span>
              <Check size={18} /> Every shoot, organized
            </span>
            <span>
              <Check size={18} /> Every client, connected
            </span>
            <span>
              <Check size={18} /> Every detail, considered
            </span>
          </div>
        </div>
        <small>BUILT FOR PHOTOGRAPHERS & FILMMAKERS</small>
      </div>
      <div className="auth-form-wrap">
        <form
          className="auth-form"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              setError("");
              const data = await api(
                "/api/auth/" + (register ? "register" : admin ? "admin-login" : "login"),
                "POST",
                values,
              );
              router.push(data.redirect);
              router.refresh();
            } catch (e) {
              setError((e as Error).message);
            }
          })}
        >
          <span className="auth-mark">
            <Camera size={28} />
          </span>
          <Link href="/" className="text-btn">
            ← Back to StudioFlow
          </Link>
          <h2>
            {admin
              ? "Platform admin"
              : register
                ? "A new chapter for your studio"
                : "Welcome back"}
          </h2>
          <p>
            {admin
              ? "Sign in with your super-admin account to manage studios, plans and subscriptions."
              : register
                ? "Start your 14-day studio trial."
                : "Good to see you. Let’s make something great."}
          </p>
          {(register
            ? ["name", "studio", "email", "password"]
            : ["email", "password"]
          ).map((k) => (
            <label key={k}>
              <span>
                {k === "studio"
                  ? "Studio name"
                  : k === "name"
                    ? "Your name"
                    : k === "email"
                      ? "Email address"
                      : "Password"}
              </span>
              <input
                autoComplete={
                  k === "password"
                    ? register
                      ? "new-password"
                      : "current-password"
                    : k === "email"
                      ? "email"
                      : "name"
                }
                type={
                  k === "password"
                    ? "password"
                    : k === "email"
                      ? "email"
                      : "text"
                }
                {...form.register(k)}
              />
              {form.formState.errors[k] && (
                <small className="field-error">
                  {String(form.formState.errors[k]?.message)}
                </small>
              )}
            </label>
          ))}
          {register && (
            <small>Use at least 12 characters for your password.</small>
          )}
          {error && (
            <div role="alert" className="error-box">
              {error}
            </div>
          )}
          <button className="btn" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? "Please wait..."
              : register
                ? "Create your studio"
                : admin
                  ? "Sign in to platform"
                  : "Sign in to your studio"}
          </button>
          <p className="auth-switch">
            {admin
              ? "Looking for your studio?"
              : register
                ? "Already have a studio?"
                : "New to StudioFlow?"}{" "}
            <Link href={register || admin ? "/login" : "/register"}>
              {admin
                ? "Studio login"
                : register
                  ? "Sign in"
                  : "Create your studio"}
            </Link>
          </p>
          {!register && !admin && (
            <p className="auth-switch">
              <Link href="/admin/login">Platform administrator login</Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
