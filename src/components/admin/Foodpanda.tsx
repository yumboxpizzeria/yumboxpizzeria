import {
  Clock,
  Sparkles,
  Receipt,
  Building2,
  ArrowRight,
  TrendingUp,
  DollarSign,
  AlertCircle,
  FileSpreadsheet,
  CheckCircle2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Panel } from "./ui";

export function Foodpanda() {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-linear-to-r from-pink-500/10 via-rose-500/5 to-background p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-pink-500/30 bg-pink-500/10 text-pink-600 font-bold px-2.5 py-0.5">
                <Clock className="mr-1 h-3 w-3 animate-spin" /> Coming Soon
              </Badge>
              <Badge variant="secondary" className="font-semibold text-xs">
                Accrual & Settlement Architecture
              </Badge>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Foodpanda Receivables & Monthly Settlement
            </h1>
            <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
              Recognize food sales on the day of order, track platform commission expenses separately, and reconcile net monthly bank payouts without inflating revenue or counting receivables in the cashier drawer.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button disabled variant="outline" className="gap-1.5 opacity-60">
              <FileSpreadsheet className="h-4 w-4" />
              <span>Import Statement</span>
            </Button>
            <Button disabled className="gap-1.5 bg-pink-600 font-bold text-white opacity-60">
              <Sparkles className="h-4 w-4" />
              <span>New Settlement</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Metrics Preview (Illustrative Architecture) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-foreground">
            Settlement Reconciliation Overview (Preview)
          </h2>
          <span className="text-xs text-muted-foreground">Deterministic Financial Mock</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <Card className="border-border/80 bg-card">
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs font-semibold">Gross Orders</CardDescription>
              <CardTitle className="font-display text-xl sm:text-2xl font-bold text-foreground">
                Rs. 150,000
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-[11px] text-muted-foreground">Sale recorded on order day</p>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card">
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs font-semibold">Platform Commission</CardDescription>
              <CardTitle className="font-display text-xl sm:text-2xl font-bold text-rose-500">
                -Rs. 30,000
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-[11px] text-muted-foreground">Estimated & confirmed fees</p>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card">
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs font-semibold">Net Expected</CardDescription>
              <CardTitle className="font-display text-xl sm:text-2xl font-bold text-foreground">
                Rs. 120,000
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-[11px] text-muted-foreground">Gross − Commission</p>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card">
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs font-semibold">Bank Received</CardDescription>
              <CardTitle className="font-display text-xl sm:text-2xl font-bold text-emerald-600">
                Rs. 80,000
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-[11px] text-muted-foreground">Cleared into bank account</p>
            </CardContent>
          </Card>

          <Card className="border-pink-500/30 bg-pink-500/5 col-span-2 sm:col-span-1">
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs font-bold text-pink-700 dark:text-pink-300">
                Outstanding Receivable
              </CardDescription>
              <CardTitle className="font-display text-xl sm:text-2xl font-bold text-pink-600">
                Rs. 40,000
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-[11px] text-muted-foreground">Net expected − received</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Feature Roadmap & Architecture Integrity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Core Accounting Safeguards" subtitle="Guaranteed business rules" icon={Building2}>
          <div className="space-y-3.5 pt-1 text-sm text-muted-foreground">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <strong className="text-foreground font-semibold">Accrual Revenue Recognition:</strong>
                <p className="text-xs">Sales are recognized on the order date in the general ledger, never delayed until bank settlement arrival.</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <strong className="text-foreground font-semibold">Physical Cash Isolation:</strong>
                <p className="text-xs">Foodpanda receivables never inflate shift cash drawer balances or rider reconciliation.</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <strong className="text-foreground font-semibold">No Duplicate Revenue:</strong>
                <p className="text-xs">Settlement receipt clears accounts receivable directly without re-posting sales revenue in bank deposits.</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <strong className="text-foreground font-semibold">Partial & Batch Allocation:</strong>
                <p className="text-xs">Support for multi-order batch settlement, short payments, and unresolved discrepancy tracking.</p>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Implementation Workflow" subtitle="Upcoming capabilities" icon={TrendingUp}>
          <div className="space-y-3 pt-1 text-sm text-muted-foreground">
            <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface/50 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 font-bold text-pink-600">
                1
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground">POS Foodpanda Channel</p>
                <p className="text-[11px] text-muted-foreground">Dedicated order source with automatic zero-drawer impact.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface/50 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 font-bold text-pink-600">
                2
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground">Receivables Tracking & Commission Ledger</p>
                <p className="text-[11px] text-muted-foreground">Separate customer fulfillment status from platform settlement status.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface/50 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 font-bold text-pink-600">
                3
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground">Monthly Statement Reconciliation</p>
                <p className="text-[11px] text-muted-foreground">Statement comparison, bank slip matching, and audit-ready reporting.</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
