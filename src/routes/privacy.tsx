import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { PrivacyContent } from "@/components/site/LegalContent";
import { settingsQuery } from "@/lib/menu";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  head: () =>
    pageHead({
      path: "/privacy",
      title: "Privacy Policy — YUMBOX Peshawar",
      description: "What customer information YUMBOX collects, why, and how it is used.",
    }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 md:py-16">
        <h1 className="text-3xl text-foreground sm:text-4xl">Privacy Policy</h1>
        <div className="mt-8">
          <PrivacyContent />
        </div>
      </article>
    </SiteLayout>
  );
}
