import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, AlertCircle, ArrowRight } from "lucide-react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { formatAuthError, sanitizeRedirectPath } from "@/lib/auth";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

type AllowedTargetRoute =
  | "/"
  | "/menu"
  | "/deals"
  | "/staff"
  | "/admin"
  | "/pos"
  | "/checkout"
  | "/track-order"
  | "/auth/confirmed"
  | "/auth/reset-password";

function AuthCallback() {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(true);
  const [authType, setAuthType] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function handleAuth() {
      try {
        const url = new URL(window.location.href);
        const searchParams = url.searchParams;

        // 1. Check for error parameters in URL query or hash
        const queryError = searchParams.get("error") || searchParams.get("error_code");
        const queryDesc = searchParams.get("error_description");

        let hashError: string | null = null;
        let hashDesc: string | null = null;
        if (window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          hashError = hashParams.get("error") || hashParams.get("error_code");
          hashDesc = hashParams.get("error_description");
        }

        const rawError = queryError || hashError;
        const rawDesc = queryDesc || hashDesc;

        if (rawError || rawDesc) {
          if (!mounted) return;
          setIsProcessing(false);
          setErrorMsg(formatAuthError(rawDesc || rawError));
          return;
        }

        const code = searchParams.get("code");
        const tokenHash = searchParams.get("token_hash");
        const rawType = searchParams.get("type");
        const otpType = (rawType as EmailOtpType) || undefined;
        const next = sanitizeRedirectPath(
          searchParams.get("next"),
          "/auth/confirmed",
        ) as AllowedTargetRoute;

        if (rawType) setAuthType(rawType);

        // 2. PKCE code exchange
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (!mounted) return;
            setIsProcessing(false);
            setErrorMsg(formatAuthError(error));
            return;
          }

          if (rawType === "recovery" || data.session?.user?.recovery_sent_at) {
            navigate({ to: "/auth/reset-password" });
            return;
          }

          if (rawType === "email_change") {
            navigate({ to: "/auth/confirmed", search: { type: "email_change" } });
            return;
          }

          navigate({ to: next });
          return;
        }

        // 3. Token hash verification (OTP / Email link)
        if (tokenHash && otpType) {
          const { data: _data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType,
          });

          if (error) {
            if (!mounted) return;
            setIsProcessing(false);
            setErrorMsg(formatAuthError(error));
            return;
          }

          if (rawType === "recovery") {
            navigate({ to: "/auth/reset-password" });
            return;
          }

          if (rawType === "email_change") {
            navigate({ to: "/auth/confirmed", search: { type: "email_change" } });
            return;
          }

          navigate({ to: next });
          return;
        }

        // 4. Session restoration / Hash fragment check
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          if (rawType === "recovery") {
            navigate({ to: "/auth/reset-password" });
            return;
          }
          navigate({ to: next });
          return;
        }

        // 5. If no code or tokens found, prompt user to return to login
        if (!mounted) return;
        setIsProcessing(false);
        setErrorMsg(
          "No authentication link was detected. Please check your email and try clicking the link again.",
        );
      } catch (err) {
        if (!mounted) return;
        setIsProcessing(false);
        setErrorMsg(formatAuthError(err));
      }
    }

    handleAuth();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (isProcessing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-card">
          <Logo size="md" />
          <Loader2 className="mt-8 h-8 w-8 animate-spin text-primary-text" />
          <h2 className="mt-4 font-display text-lg font-bold">Verifying your link…</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please wait while we securely connect your YUMBOX account.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-card">
        <div className="flex justify-center">
          <Logo size="sm" />
        </div>
        <div className="mt-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold">Authentication Issue</h1>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{errorMsg}</p>

          <div className="mt-6 w-full space-y-3">
            {authType === "recovery" ? (
              <Button asChild className="w-full" variant="pill">
                <Link to="/staff">
                  Request New Password Reset <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="w-full" variant="pill">
                <Link to="/staff">
                  Return to Sign In <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            )}

            <Button asChild variant="outline" className="w-full">
              <Link to="/">Back to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
