import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { TermsContent } from "@/components/site/LegalContent";
import { settingsQuery } from "@/lib/menu";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  head: () =>
    pageHead({
      path: "/terms",
      title: "Terms of Service — YUMBOX Peshawar",
      description:
        "Delivery, payment, preparation and replacement terms for ordering from YUMBOX Peshawar.",
    }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 md:py-16">
        <h1 className="text-3xl text-foreground sm:text-4xl">Terms of Service</h1>
        <div className="mt-8">
          <TermsContent />
        </div>
      </article>
    </SiteLayout>
  );
}
