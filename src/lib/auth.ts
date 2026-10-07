import { supabase } from "@/integrations/supabase/client";

/** Approved internal routes that auth callbacks are allowed to redirect to. */
const ALLOWED_INTERNAL_PATHS = [
  "/",
  "/menu",
  "/deals",
  "/staff",
  "/admin",
  "/pos",
  "/checkout",
  "/track-order",
  "/auth/confirmed",
  "/auth/reset-password",
];

/** Canonical production origin */
export const CANONICAL_SITE_URL = "https://www.yumboxpizzeria.com";

/**
 * Returns the fully-qualified redirect URL for Supabase Auth flows.
 * In production, uses VITE_SITE_URL or defaults to CANONICAL_SITE_URL.
 * In development, uses window.location.origin.
 */
export function getAuthRedirectUrl(path: string = "/auth/callback"): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined") {
    const configuredSiteUrl = (import.meta.env["VITE_SITE_URL"] as string | undefined)?.replace(
      /\/$/,
      "",
    );
    const productionOrigin = configuredSiteUrl || CANONICAL_SITE_URL;
    const origin = import.meta.env.PROD ? productionOrigin : window.location.origin;
    return `${origin}${cleanPath}`;
  }
  return cleanPath;
}

/**
 * Validates and sanitizes redirect destinations against an internal allowlist
 * to prevent open-redirect vulnerabilities.
 */
export function sanitizeRedirectPath(
  path: string | null | undefined,
  fallback: string = "/",
): string {
  if (!path) return fallback;
  // Block protocol-relative (//) and absolute URLs (https://)
  if (path.startsWith("//") || path.includes("://") || !path.startsWith("/")) {
    return fallback;
  }
  const basePath = path.split("?")[0] ?? "";
  if (ALLOWED_INTERNAL_PATHS.includes(basePath)) {
    return path;
  }
  return fallback;
}

/**
 * Translates technical Supabase Auth errors into clean, customer-friendly messages.
 * Never leaks internal database, token hash, or PKCE error details.
 */
export function formatAuthError(error: unknown): string {
  if (!error) return "An unexpected error occurred. Please try again.";

  const msg =
    typeof error === "string" ? error : (error as { message?: string })?.message || String(error);

  const lower = msg.toLowerCase();

  if (lower.includes("email not confirmed") || lower.includes("email_not_confirmed")) {
    return "Please confirm your email address before signing in. Check your inbox for the confirmation link.";
  }
  if (lower.includes("invalid login credentials") || lower.includes("invalid_credentials")) {
    return "Incorrect email or password. Please verify your details and try again.";
  }
  if (lower.includes("user already registered") || lower.includes("already registered")) {
    return "An account with this email address already exists. Please sign in instead.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("over_request_rate_limit") ||
    lower.includes("too many requests")
  ) {
    return "Too many attempts. Please wait a minute before trying again.";
  }
  if (lower.includes("password should be at least") || lower.includes("weak_password")) {
    return "Please choose a stronger password (minimum 8 characters).";
  }
  if (lower.includes("expired") || lower.includes("otp_expired")) {
    return "This link has expired. Please request a new one.";
  }
  if (lower.includes("access_denied") || lower.includes("invalid") || lower.includes("token")) {
    return "This link is no longer valid or has already been used. Please request a new link.";
  }
  if (lower.includes("network") || lower.includes("fetch")) {
    return "Network connection issue. Please check your internet connection and try again.";
  }

  return "Authentication failed. Please try again or contact support if the issue persists.";
}

/**
 * Resends the signup confirmation email to the specified address.
 */
export async function resendConfirmationEmail(
  email: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: getAuthRedirectUrl("/auth/callback?type=signup"),
      },
    });

    if (error) {
      return { success: false, message: formatAuthError(error) };
    }

    return {
      success: true,
      message: "Confirmation email sent! Please check your inbox and spam folder.",
    };
  } catch (err) {
    return { success: false, message: formatAuthError(err) };
  }
}
