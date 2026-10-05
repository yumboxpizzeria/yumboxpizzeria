import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/confirmed")({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      type: typeof search["type"] === "string" ? (search["type"] as string) : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Email Confirmed — YUMBOX Pizzeria" },
      { name: "description", content: "Your YUMBOX Pizzeria email has been confirmed." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthConfirmed,
});

function AuthConfirmed() {
  const { type } = useSearch({ from: "/auth/confirmed" });
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user?.email) {
        setUserEmail(data.session.user.email);
      }
    });
  }, []);

  const isEmailChange = type === "email_change";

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
            {isEmailChange ? "Email Updated" : "Email Confirmed"}
          </h1>

          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            {isEmailChange ? (
              <>
                Your YUMBOX Pizzeria account email has been successfully updated
                {userEmail && (
                  <span className="font-semibold text-foreground"> to {userEmail}</span>
                )}
                .
              </>
            ) : (
              <>
                Your YUMBOX Pizzeria account has been successfully verified
                {userEmail && <span className="font-semibold text-foreground"> ({userEmail})</span>}
                . You can now order your favorite pizzas or access your account anytime.
              </>
            )}
          </p>

          <div className="mt-8 w-full space-y-3">
            <Button asChild className="w-full" size="lg" variant="pill">
              <Link to="/menu">
                Continue to YUMBOX <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>

            <Button asChild variant="ghost" className="w-full">
              <Link to="/staff">Staff Sign In</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
