import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/staff")({
  head: () => ({
    meta: [
      { title: "Staff login — YUMBOX" },
      { name: "description", content: "YUMBOX staff sign in." },
      { property: "og:title", content: "Staff login — YUMBOX" },
      { property: "og:description", content: "YUMBOX staff sign in." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Staff,
});

function Staff() {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<string[] | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRoles(null); return; }
    supabase.from("user_roles").select("role").eq("user_id", session.user.id).then(({ data }) => setRoles((data ?? []).map((r) => r.role)));
  }, [session]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setInfo(null);
    if (mode === "up") {
      const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/staff` } });
      setBusy(false);
      if (error) setErr(error.message); else setInfo("Account created. Check your email to confirm it, then ask the owner to give you a role.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setErr("Incorrect email or password.");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-card">
        <Link to="/" aria-label="YUMBOX home"><Logo size="sm" /></Link>
        <p className="mt-2 text-sm text-muted-foreground">Staff area</p>
        {session ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm">Signed in as <span className="font-semibold">{session.user.email}</span></p>
            {roles === null ? <Loader2 className="animate-spin text-primary" /> : roles.length === 0 ? (
              <p className="rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm text-warning">Your account has no staff role yet. Ask the owner to assign one.</p>
            ) : (
              <>
                <p className="text-sm text-subtle">Role: <span className="font-semibold capitalize text-foreground">{roles.join(", ")}</span></p>
                <Button asChild className="w-full"><Link to="/pos">Open POS</Link></Button>
                {roles.some((r) => r === "admin" || r === "manager") && <Button asChild variant="outline" className="w-full"><Link to="/admin">Open Admin</Link></Button>}
              </>
            )}
            <Button variant="outline" className="w-full" onClick={() => supabase.auth.signOut()}>Sign out</Button>
          </div>
        ) : (
          <form onSubmit={signIn} className="mt-6 space-y-4">
            <div className="space-y-1.5"><Label htmlFor="em">Email</Label><Input id="em" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="space-y-1.5"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />} {mode === "up" ? "Create account" : "Sign in"}</Button>
            {info && <p className="text-sm text-success">{info}</p>}
            <button type="button" className="text-xs text-primary underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(null); setInfo(null); }}>
              {mode === "in" ? "New staff member? Create an account" : "Already have an account? Sign in"}
            </button>
            <p className="text-xs text-muted-foreground">New accounts can't do anything until the owner gives them a role.</p>
          </form>
        )}
      </div>
    </div>
  );
}
