import { useState } from "react";
import { ArrowRight, BriefcaseBusiness, Eye, EyeOff } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getApiError } from "../api/http.js";
import { Button, Field } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function AuthShell({ title, description, children, footer }) {
  return (
    <main className="auth-page flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link to="/login" className="mb-8 flex items-center justify-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-white shadow-[0_8px_24px_rgba(255,121,0,0.28)]"><BriefcaseBusiness size={21} /></span>
          <span className="text-xl font-semibold tracking-tight text-ink">Client<span className="text-accent">Flow</span></span>
        </Link>
        <section className="auth-card rounded-2xl border p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{description}</p>
          <div className="mt-6">{children}</div>
          <div className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">{footer}</div>
        </section>
        <p className="mt-6 text-center text-xs text-slate-400">Your workspace data is private to your account.</p>
      </div>
    </main>
  );
}

function PasswordInput({ value, onChange, autoComplete = "current-password" }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input className="field pr-11" type={visible ? "text" : "password"} name="password" autoComplete={autoComplete} minLength={8} maxLength={128} required value={value} onChange={onChange} />
      <button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"}>
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

function passwordByteError(password) {
  return new TextEncoder().encode(password).length > 72
    ? "Password must not exceed 72 UTF-8 bytes."
    : "";
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const passwordError = passwordByteError(values.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await login({ email: values.email.trim(), password: values.password });
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError, "Could not log in."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage your agency workspace."
      footer={<>New to ClientFlow? <Link to="/register" className="font-medium text-accent hover:underline">Create an account</Link></>}
    >
      <form className="space-y-4" onSubmit={submit}>
        {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
        <Field label="Email" required><input className="field" type="email" name="email" autoComplete="email" maxLength={254} required value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} /></Field>
        <Field label="Password" required hint="Passwords are limited to 72 UTF-8 bytes.">
          <PasswordInput value={values.password} onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"} {!busy && <ArrowRight size={16} />}</Button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: "", agencyName: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const passwordError = passwordByteError(values.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await register({
        name: values.name.trim(),
        agencyName: values.agencyName.trim() || undefined,
        email: values.email.trim(),
        password: values.password,
      });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError, "Could not create your account."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your workspace"
      description="Set up an account for your agency."
      footer={<>Already have an account? <Link to="/login" className="font-medium text-accent hover:underline">Sign in</Link></>}
    >
      <form className="space-y-4" onSubmit={submit}>
        {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
        <Field label="Your name" required><input className="field" name="name" autoComplete="name" maxLength={120} required value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} /></Field>
        <Field label="Agency name" hint="Optional">
          <input className="field" name="agencyName" autoComplete="organization" maxLength={120} value={values.agencyName} onChange={(event) => setValues((current) => ({ ...current, agencyName: event.target.value }))} />
        </Field>
        <Field label="Email" required><input className="field" type="email" name="email" autoComplete="email" maxLength={254} required value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} /></Field>
        <Field label="Password" required hint="Use at least 8 characters and no more than 72 UTF-8 bytes.">
          <PasswordInput autoComplete="new-password" value={values.password} onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating account..." : "Create account"} {!busy && <ArrowRight size={16} />}</Button>
      </form>
    </AuthShell>
  );
}
