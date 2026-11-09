import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Loader2,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { formatAuthError } from "@/lib/auth";

export const Route = createFileRoute("/auth/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — YUMBOX Pizzeria" },
      { name: "description", content: "Reset your YUMBOX Pizzeria account password." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    async function checkSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session) {
          setHasValidSession(false);
        } else {
          setHasValidSession(true);
          setUserEmail(data.session.user.email ?? null);
        }
      } catch {
        setHasValidSession(false);
      } finally {
        setCheckingSession(false);
      }
    }

    checkSession();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < 8) {
      setErrorMessage("Please choose a stronger password (at least 8 characters).");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(formatAuthError(error));
        setSubmitting(false);
        return;
      }

      // Password successfully updated!
      setIsSuccess(true);
      // Cleanly sign out so recovery session is cleared and user logs in with new password
      await supabase.auth.signOut();
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-card">
          <Logo size="md" />
          <Loader2 className="mt-8 h-8 w-8 animate-spin text-primary-text" />
          <p className="mt-4 text-sm text-muted-foreground">Checking security token…</p>
        </div>
      </div>
    );
  }

  // Success view
  if (isSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-card text-center">
          <div className="flex justify-center">
            <Link to="/" aria-label="YUMBOX Pizzeria">
              <Logo size="md" />
            </Link>
          </div>

          <div className="mt-8 flex flex-col items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="h-10 w-10" />
            </div>

            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">
              Password Updated
            </h1>

            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              Your YUMBOX Pizzeria password has been updated successfully. You can now sign in using
              your new credentials.
            </p>

            <div className="mt-8 w-full">
              <Button asChild className="w-full" size="lg" variant="pill">
                <Link to="/staff">
                  Continue to Sign In <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Invalid or expired recovery session
  if (!hasValidSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-card text-center">
          <div className="flex justify-center">
            <Link to="/" aria-label="YUMBOX Pizzeria">
              <Logo size="md" />
            </Link>
          </div>

          <div className="mt-8 flex flex-col items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="h-10 w-10" />
            </div>

            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">
              Reset Link Expired or Invalid
            </h1>

            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              This password reset link is invalid, expired, or has already been used. Please request
              a fresh password reset link below.
            </p>

            <div className="mt-8 w-full space-y-3">
              <Button asChild className="w-full" size="lg" variant="pill">
                <Link to="/staff">
                  Request New Link <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/">Back to Homepage</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active form view
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-card">
        <div className="flex justify-center">
          <Link to="/" aria-label="YUMBOX Pizzeria">
            <Logo size="md" />
          </Link>
        </div>

        <div className="mt-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary-text">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground">
            Reset Your Password
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {userEmail ? (
              <>
                Enter a new secure password for{" "}
                <span className="font-semibold text-foreground">{userEmail}</span>.
              </>
            ) : (
              "Please choose a new secure password for your YUMBOX account."
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {errorMessage}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" variant="pill" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating Password…
              </>
            ) : (
              "Reset Password"
            )}
          </Button>

          <div className="pt-2 text-center">
            <Button asChild variant="ghost" size="sm">
              <Link to="/staff">Cancel and Return to Sign In</Link>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
