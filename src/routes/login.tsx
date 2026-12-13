import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { login, clearError } from "@/store/slices/authSlice";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({
    meta: [
      { title: "Sign in — KOK Books Admin" },
      { name: "description", content: "Staff sign-in for the KOK Books backoffice." },
    ],
  }),
});

function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Forgot password state
  const [fpMode, setFpMode] = useState(false);
  const [fpCurrentPin, setFpCurrentPin] = useState("");
  const [fpNewPin, setFpNewPin] = useState("");
  const [fpConfirmPin, setFpConfirmPin] = useState("");
  const [fpLoading, setFpLoading] = useState(false);
  const [fpError, setFpError] = useState("");
  const [fpDone, setFpDone] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  function openFp() {
    setFpMode(true);
  }
  function resetFp() {
    setFpMode(false);
    setFpCurrentPin("");
    setFpNewPin("");
    setFpConfirmPin("");
    setFpError("");
    setFpDone(false);
  }

  async function handleFpChangePin(e: FormEvent) {
    e.preventDefault();
    if (fpNewPin !== fpConfirmPin) {
      setFpError("Passwords do not match.");
      return;
    }
    setFpError("");
    setFpLoading(true);
    try {
      const BASE = import.meta.env.VITE_API_URL ?? "";
      const res = await fetch(`${BASE}/auth/change-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPin: fpCurrentPin,
          newPin: fpNewPin,
          confirmPin: fpConfirmPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.data?.errors?.[0] ?? data?.message ?? `Error ${res.status}`;
        setFpError(msg);
        return;
      }
      setFpDone(true);
    } catch (err: unknown) {
      setFpError(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setFpLoading(false);
    }
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    dispatch(clearError());
    const result = await dispatch(login({ loginId, password }));
    if (login.fulfilled.match(result)) {
      navigate({ to: "/dashboard", replace: true });
    }
  };

  const inputClass =
    "peer h-11 w-full rounded-lg border border-[#aeb6c8] bg-transparent px-3 text-base text-[#202124] outline-none transition hover:border-[#202124] focus:border-[#0b57d0] focus:ring-1 focus:ring-[#0b57d0] disabled:opacity-60";
  const labelClass =
    "absolute -top-2.5 left-3 bg-white px-1 text-xs text-[#5f6368] transition peer-focus:text-[#0b57d0]";
  const buttonClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#353583] px-7 text-sm font-semibold text-white transition hover:bg-[#292966] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b57d0] disabled:cursor-wait disabled:opacity-60";

  return (
    <div className="flex min-h-svh flex-col bg-[#f4f5f9] text-[#202124] selection:bg-[#d3e3fd]">
      <main className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="w-full max-w-[360px]">
          <section
            aria-labelledby="login-heading"
            className="relative overflow-hidden rounded-2xl border border-[#d9deec] bg-white p-6 shadow-[0_8px_32px_-16px_rgba(35,45,100,0.18)]"
          >
            {(loading || fpLoading) && (
              <div
                role="progressbar"
                aria-label="Processing request"
                className="absolute inset-x-0 top-0 h-1 animate-pulse bg-[#0b57d0] motion-reduce:animate-none"
              />
            )}
            <div className="grid gap-6">
              <div className="flex items-center gap-3">
                <img
                  src="/koklogo.jpeg"
                  alt="KOK Books logo"
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-full border border-[#e0e4f0] object-contain"
                />
                <div>
                  <p className="text-[11px] font-medium text-[#687087]">KOK Books Admin</p>
                  <h1
                    id="login-heading"
                    className="mt-0.5 text-xl font-semibold tracking-tight text-[#252747]"
                  >
                    {fpMode ? (fpDone ? "Password updated" : "Password help") : "Sign in"}
                  </h1>
                </div>
              </div>

              <div>
                {fpMode ? (
                  <div>
                    <button
                      type="button"
                      onClick={resetFp}
                      disabled={fpLoading}
                      className="mb-3 inline-flex min-h-8 items-center gap-2 rounded-lg text-sm font-medium text-[#0b57d0] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-60"
                    >
                      <ArrowLeft className="h-4 w-4" /> Back to sign in
                    </button>
                    {fpDone ? (
                      <div role="status" className="rounded-2xl bg-[#f0f7f2] p-6">
                        <CheckCircle2 className="mb-4 h-8 w-8 text-[#137333]" />
                        <h2 className="text-xl font-medium">Password updated</h2>
                        <p className="mt-2 text-sm leading-6 text-[#444746]">
                          You can now sign in with your new password.
                        </p>
                        <button type="button" onClick={resetFp} className={`${buttonClass} mt-5`}>
                          Return to sign in
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="mb-4 text-xs leading-5 text-[#5f6368]">
                          To change your password, enter your current password below. If you’ve
                          forgotten it, contact your ROOT administrator.
                        </p>
                        {fpError && (
                          <div
                            role="alert"
                            className="mb-4 rounded-lg bg-[#fce8e6] p-3 text-sm text-[#b3261e]"
                          >
                            {fpError}
                          </div>
                        )}
                        <form
                          onSubmit={handleFpChangePin}
                          className="space-y-5"
                          aria-busy={fpLoading}
                        >
                          <div className="relative">
                            <input
                              id="current-password"
                              name="currentPassword"
                              type="password"
                              autoComplete="current-password"
                              required
                              disabled={fpLoading}
                              value={fpCurrentPin}
                              onChange={(e) => setFpCurrentPin(e.target.value)}
                              className={inputClass}
                            />
                            <label htmlFor="current-password" className={labelClass}>
                              Current password
                            </label>
                          </div>
                          <div className="relative">
                            <input
                              id="new-password"
                              name="newPassword"
                              type={showNewPw ? "text" : "password"}
                              autoComplete="new-password"
                              required
                              minLength={4}
                              disabled={fpLoading}
                              value={fpNewPin}
                              onChange={(e) => setFpNewPin(e.target.value)}
                              className={`${inputClass} pr-14`}
                            />
                            <label htmlFor="new-password" className={labelClass}>
                              New password
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowNewPw((v) => !v)}
                              aria-label={showNewPw ? "Hide new password" : "Show new password"}
                              aria-pressed={showNewPw}
                              className="absolute right-1 top-1 rounded-lg p-2 text-[#5f6368] hover:bg-[#f0f4f9] focus-visible:outline-2 focus-visible:outline-[#0b57d0]"
                            >
                              {showNewPw ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              id="confirm-password"
                              name="confirmPassword"
                              type="password"
                              autoComplete="new-password"
                              required
                              minLength={4}
                              disabled={fpLoading}
                              value={fpConfirmPin}
                              onChange={(e) => setFpConfirmPin(e.target.value)}
                              className={inputClass}
                            />
                            <label htmlFor="confirm-password" className={labelClass}>
                              Confirm new password
                            </label>
                          </div>
                          <div className="flex justify-end">
                            <button type="submit" disabled={fpLoading} className={buttonClass}>
                              {fpLoading && (
                                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                              )}
                              {fpLoading ? "Updating…" : "Change password"}
                            </button>
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                ) : (
                  <form onSubmit={onSubmit} aria-busy={loading}>
                    {error && (
                      <div
                        id="login-error"
                        role="alert"
                        className="mb-4 rounded-lg border border-[#f2b8b5] bg-[#fce8e6] p-3 text-sm text-[#b3261e]"
                      >
                        {error}
                      </div>
                    )}
                    <div className="relative">
                      <input
                        id="login-id"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                        disabled={loading}
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        aria-describedby={error ? "login-error" : undefined}
                        className={inputClass}
                      />
                      <label htmlFor="login-id" className={labelClass}>
                        Phone or email
                      </label>
                    </div>
                    <div className="relative mt-5">
                      <input
                        id="login-password"
                        name="password"
                        type={showPw ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        disabled={loading}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-describedby={error ? "login-error" : undefined}
                        className={`${inputClass} pr-14`}
                      />
                      <label htmlFor="login-password" className={labelClass}>
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? "Hide password" : "Show password"}
                        aria-pressed={showPw}
                        className="absolute right-1 top-1 rounded-lg p-2 text-[#5f6368] transition hover:bg-[#f0f4f9] focus-visible:outline-2 focus-visible:outline-[#0b57d0]"
                      >
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={openFp}
                      disabled={loading}
                      className="mt-1 min-h-9 rounded-md text-xs font-semibold text-[#0b57d0] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
                    >
                      Forgot password?
                    </button>
                    <div className="mt-3 flex flex-col-reverse gap-2">
                      <button
                        type="button"
                        onClick={() => setHelpOpen((v) => !v)}
                        aria-expanded={helpOpen}
                        aria-controls="login-help"
                        className="min-h-8 rounded-lg px-3 text-xs font-semibold text-[#0b57d0] transition hover:bg-[#f0f4f9] focus-visible:outline-2 focus-visible:outline-[#0b57d0]"
                      >
                        Need help?
                      </button>
                      <button type="submit" disabled={loading} className={`${buttonClass} w-full`}>
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                        ) : null}
                        {loading ? "Signing in…" : "Sign in"}
                        {!loading && <ArrowRight className="h-4 w-4" />}
                      </button>
                    </div>
                    {helpOpen && (
                      <div
                        id="login-help"
                        className="mt-3 rounded-lg bg-[#f0f4f9] p-3 text-xs leading-5 text-[#444746]"
                      >
                        For a new staff account or a forgotten password, contact your ROOT
                        administrator. They can manage your access from Staff management.
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          </section>
          <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-2 py-4 text-[10px] text-[#80889a]">
            <span>© {new Date().getFullYear()} KOK Books</span>
            <span className="inline-flex items-center gap-2">
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> Staff access only
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
