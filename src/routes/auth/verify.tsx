import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Mail, ArrowRight, Loader2, RefreshCw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { resendConfirmationEmail } from "@/lib/auth";

export const Route = createFileRoute("/auth/verify")({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      email: typeof search["email"] === "string" ? (search["email"] as string) : "",
    };
  },
  head: () => ({
    meta: [
      { title: "Verify Your Email — YUMBOX Pizzeria" },
      { name: "description", content: "Check your email to verify your YUMBOX Pizzeria account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthVerify,
});

function AuthVerify() {
  const { email } = useSearch({ from: "/auth/verify" });
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError: boolean } | null>(
    null,
  );

  // Countdown timer for resend rate-limiting
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (!email || cooldown > 0 || resending) return;

    setResending(true);
    setStatusMessage(null);

    const result = await resendConfirmationEmail(email);
    setResending(false);

    if (result.success) {
      setCooldown(60);
      setStatusMessage({
        text: "A fresh confirmation link has been sent to your email.",
        isError: false,
      });
    } else {
      setStatusMessage({ text: result.message, isError: true });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-card text-center">
        <div className="flex justify-center">
          <Link to="/" aria-label="YUMBOX Pizzeria">
            <Logo size="md" />
          </Link>
        </div>

        <div className="mt-8 flex flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Mail className="h-8 w-8" />
          </div>

          <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">
            Check your email
          </h1>

          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Your YUMBOX Pizzeria account has been created. We have sent a confirmation link to:
          </p>

          {email ? (
            <p className="mt-2 inline-block rounded-md bg-muted px-3 py-1 font-mono text-sm font-semibold text-foreground">
              {email}
            </p>
          ) : null}

          <p className="mt-3 text-xs text-muted-foreground">
            Please click the link in that email to activate your account. If you don't see it, check
            your spam or promotions folder.
          </p>

          {statusMessage && (
            <div
              className={`mt-4 w-full rounded-lg p-3 text-xs ${
                statusMessage.isError
                  ? "border border-destructive/30 bg-destructive/10 text-destructive"
                  : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          <div className="mt-8 w-full space-y-3">
            {email && (
              <Button
                variant="outline"
                className="w-full"
                onClick={handleResend}
                disabled={resending || cooldown > 0}
              >
                {resending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…
                  </>
                ) : cooldown > 0 ? (
                  `Resend email in ${cooldown}s`
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" /> Resend Confirmation Email
                  </>
                )}
              </Button>
            )}

            <Button asChild className="w-full" variant="pill">
              <Link to="/staff">
                Back to Sign In <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
