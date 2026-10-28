import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Session + roles for staff screens. Roles are cached via TanStack Query to eliminate duplicate database hits. */
export function useStaffSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const qc = useQueryClient();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (mounted) {
        setSession(s);
        if (event === "SIGNED_OUT" || !s) {
          qc.removeQueries({ queryKey: ["user_roles"] });
        }
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [qc]);

  const rolesQuery = useQuery({
    queryKey: ["user_roles", session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);
      if (error) {
        // If 401 unauthorized or expired token, attempt to refresh session
        if (
          (error as any).status === 401 ||
          error.code === "PGRST301" ||
          error.message?.includes("JWT") ||
          error.message?.includes("unauthorized")
        ) {
          const { data: refData } = await supabase.auth.refreshSession();
          if (refData.session) {
            const retry = await supabase
              .from("user_roles")
              .select("role")
              .eq("user_id", refData.session.user.id);
            if (!retry.error) return (retry.data ?? []).map((r) => r.role);
          } else {
            // Session can no longer be refreshed; sign out cleanly
            await supabase.auth.signOut().catch(() => {});
          }
        }
        console.warn("Unable to fetch user roles:", error.message);
        return [];
      }
      return (data ?? []).map((r) => r.role);
    },
    enabled: !!session?.user?.id,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const loading = session === undefined || (!!session && rolesQuery.isLoading);
  const r = session ? (rolesQuery.data ?? []) : [];
  return {
    session,
    roles: r,
    loading,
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
  const up = await supabase.storage
    .from("menu-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw new Error("Unable to upload image. Please try again.");
  const signed = await supabase.storage
    .from("menu-images")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error || !signed.data) throw new Error("Unable to upload image. Please try again.");
  return signed.data.signedUrl;
}

export const roleLabel: Record<string, string> = {
  admin: "Owner / Admin",
  manager: "Manager",
  cashier: "Cashier",
  kitchen: "Kitchen",
};
