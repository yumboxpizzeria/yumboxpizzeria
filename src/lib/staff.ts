import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Session + roles for staff screens. Roles are only for showing/hiding UI — the database enforces every permission. */
export function useStaffSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [roles, setRoles] = useState<string[] | null>(null);
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setRoles(null); return; }
    supabase.from("user_roles").select("role").eq("user_id", session.user.id).then(({ data }) => setRoles((data ?? []).map((r) => r.role)));
  }, [session?.user.id]);
  const loading = session === undefined || (!!session && roles === null);
  const r = roles ?? [];
  return {
    session, roles: r, loading,
    isAdmin: r.includes("admin"),
    isManager: r.includes("admin") || r.includes("manager"),
    canCash: r.some((x) => ["admin", "manager", "cashier"].includes(x)),
  };
}

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
/** Uploads a menu photo (managers only, enforced by storage rules) and returns a long-lived link. */
export async function uploadMenuImage(file: File, folder: "products" | "deals"): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Please choose a JPG, PNG or WEBP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be under 5 MB.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("menu-images").upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw new Error("Unable to upload image. Please try again.");
  const signed = await supabase.storage.from("menu-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error || !signed.data) throw new Error("Unable to upload image. Please try again.");
  return signed.data.signedUrl;
}

export const roleLabel: Record<string, string> = { admin: "Owner / Admin", manager: "Manager", cashier: "Cashier", kitchen: "Kitchen" };
