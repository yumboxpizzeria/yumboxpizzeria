import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Loader2,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
  Mail,
  RefreshCw,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/SiteLayout";
import { formatAuthError, getAuthRedirectUrl, resendConfirmationEmail } from "@/lib/auth";

export const Route = createFileRoute("/staff")({
  head: () => ({
    meta: [
      { title: "Staff login — YUMBOX Pizzeria" },
      { name: "description", content: "YUMBOX staff and management portal." },
      { property: "og:title", content: "Staff login — YUMBOX" },
      { property: "og:description", content: "YUMBOX staff and management portal." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Staff,
});

function Staff() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [roles, setRoles] = useState<string[] | null>(null);

  // Form states
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Unconfirmed email helper state
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  // In-session Change Password state
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changePasswordBusy, setChangePasswordBusy] = useState(false);
  const [changePasswordMsg, setChangePasswordMsg] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setLoadingSession(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (mounted) {
        setSession(s);
        setLoadingSession(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Cooldown countdown for resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!session) {
      setRoles(null);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .then(
        ({ data, error }) => {
          if (error) {
            if ((error as any).status === 401 || error.code === "PGRST301") {
              supabase.auth.signOut().catch(() => {});
              setSession(null);
            }
            setRoles([]);
            return;
          }
          setRoles((data ?? []).map((r) => r.role));
        },
        () => {
          setRoles([]);
        },
      );
  }, [session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);
    setUnconfirmedEmail(null);

    const cleanEmail = email.trim();

    // 1. FORGOT PASSWORD FLOW
    if (mode === "forgot") {
      try {
        await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: getAuthRedirectUrl("/auth/callback?type=recovery"),
        });
      } catch {
        // Account enumeration protection: silently absorb errors
      }
      setBusy(false);
      // Account enumeration protection: always show the same message
      setInfo(
        "Check your email. We've sent password reset instructions to your email address if an account exists.",
      );
      return;
    }

    // 2. SIGN UP FLOW
    if (mode === "up") {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl("/auth/callback?type=signup"),
        },
      });
      setBusy(false);

      if (error) {
        setErr(formatAuthError(error));
        return;
      }

      // If Supabase requires email confirmation and user is not verified yet
      if (data?.user && !data.session) {
        navigate({
          to: "/auth/verify",
          search: { email: cleanEmail },
        });
        return;
      }

      setInfo(
        "Account created. Check your email to confirm it, then ask the owner to assign your staff role.",
      );
      return;
    }

    // 3. SIGN IN FLOW
    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    setBusy(false);

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("email not confirmed") || msg.includes("email_not_confirmed")) {
        setUnconfirmedEmail(cleanEmail);
        setErr(
          "Please confirm your email address before signing in. Check your inbox for the confirmation link.",
        );
      } else {
        setErr(formatAuthError(error));
      }
    }
  };

  const handleResendConfirmation = async () => {
    if (!unconfirmedEmail || resendCooldown > 0 || resending) return;
    setResending(true);
    const res = await resendConfirmationEmail(unconfirmedEmail);
    setResending(false);
    if (res.success) {
      setResendCooldown(60);
      setInfo(res.message);
    } else {
      setErr(res.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordMsg(null);

    if (newPassword.length < 8) {
      setChangePasswordMsg({
        text: "Please choose a stronger password (at least 8 characters).",
        isError: true,
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setChangePasswordMsg({ text: "Passwords do not match.", isError: true });
      return;
    }

    setChangePasswordBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setChangePasswordMsg({ text: formatAuthError(error), isError: true });
      } else {
        setChangePasswordMsg({
          text: "Password Changed. Your password has been updated successfully.",
          isError: false,
        });
        setNewPassword("");
        setConfirmNewPassword("");
      }
    } catch (err) {
      setChangePasswordMsg({ text: formatAuthError(err), isError: true });
    } finally {
      setChangePasswordBusy(false);
    }
  };

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-card">
          <Logo size="md" />
          <Loader2 className="mt-8 h-8 w-8 animate-spin text-primary-text" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-card">
        <Link to="/" aria-label="YUMBOX home">
          <Logo size="sm" />
        </Link>
        <p className="mt-2 text-sm text-muted-foreground">Staff & Management Portal</p>

        {session ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm">
              Signed in as{" "}
              <span className="font-semibold text-foreground">{session.user.email}</span>
            </p>

            {roles === null ? (
              <div className="flex justify-center py-4">
                <Loader2 className="animate-spin text-primary-text" />
              </div>
            ) : roles.length === 0 ? (
              <p className="rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm text-warning">
                Your account has no staff role yet. Ask the owner to assign one.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Role:{" "}
                  <span className="font-semibold capitalize text-foreground">
                    {roles.join(", ")}
                  </span>
                </p>
                <Button asChild className="w-full">
                  <Link to="/pos">Open POS</Link>
                </Button>
                {roles.some((r) => r === "admin" || r === "manager") && (
                  <Button asChild variant="outline" className="w-full">
                    <Link to="/admin">Open Admin</Link>
                  </Button>
                )}
              </>
            )}

            {/* In-session Change Password Section */}
            <div className="pt-2 border-t border-border">
              {!showChangePassword ? (
                <button
                  type="button"
                  onClick={() => setShowChangePassword(true)}
                  className="flex items-center text-xs text-primary-text hover:underline font-medium"
                >
                  <KeyRound className="mr-1.5 h-3.5 w-3.5" /> Change Password
                </button>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Change Password</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePassword(false);
                        setChangePasswordMsg(null);
                      }}
                      className="text-xs text-muted-foreground hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="new-pw" className="text-xs">
                      New Password
                    </Label>
                    <Input
                      id="new-pw"
                      type="password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="confirm-new-pw" className="text-xs">
                      Confirm New Password
                    </Label>
                    <Input
                      id="confirm-new-pw"
                      type="password"
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  {changePasswordMsg && (
                    <p
                      className={`text-xs ${
                        changePasswordMsg.isError
                          ? "text-destructive"
                          : "text-emerald-600 font-medium"
                      }`}
                    >
                      {changePasswordMsg.text}
                    </p>
                  )}

                  <Button type="submit" size="sm" className="w-full" disabled={changePasswordBusy}>
                    {changePasswordBusy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Update Password
                  </Button>
                </form>
              )}
            </div>

            <Button variant="outline" className="w-full" onClick={() => supabase.auth.signOut()}>
              Sign out
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="em">Email</Label>
              <Input
                id="em"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pw">Password</Label>
                  {mode === "in" && (
                    <button
                      type="button"
                      className="text-xs text-primary-text hover:underline"
                      onClick={() => {
                        setMode("forgot");
                        setErr(null);
                        setInfo(null);
                        setUnconfirmedEmail(null);
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  id="pw"
                  type="password"
                  minLength={8}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}

            {err && (
              <p role="alert" className="text-sm text-destructive">
                {err}
              </p>
            )}

            {/* Quick Resend button for unconfirmed user attempt */}
            {unconfirmedEmail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleResendConfirmation}
                disabled={resending || resendCooldown > 0}
              >
                {resending ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Sending…
                  </>
                ) : resendCooldown > 0 ? (
                  `Resend email in ${resendCooldown}s`
                ) : (
                  <>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Resend Confirmation Email
                  </>
                )}
              </Button>
            )}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "up"
                ? "Create account"
                : mode === "forgot"
                  ? "Send Reset Instructions"
                  : "Sign in"}
            </Button>

            {info && <p className="text-sm text-emerald-600 font-medium">{info}</p>}

            {mode === "forgot" ? (
              <button
                type="button"
                className="flex items-center text-xs text-primary-text underline"
                onClick={() => {
                  setMode("in");
                  setErr(null);
                  setInfo(null);
                }}
              >
                <ArrowLeft className="mr-1 h-3 w-3" /> Back to sign in
              </button>
            ) : (
              <button
                type="button"
                className="text-xs text-primary-text underline block"
                onClick={() => {
                  setMode(mode === "in" ? "up" : "in");
                  setErr(null);
                  setInfo(null);
                  setUnconfirmedEmail(null);
                }}
              >
                {mode === "in"
                  ? "New staff member? Create an account"
                  : "Already have an account? Sign in"}
              </button>
            )}

            <p className="text-xs text-muted-foreground">
              New accounts can't access operational tools until an administrator assigns a role.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
