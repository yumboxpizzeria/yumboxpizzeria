import { useQuery } from "@tanstack/react-query";
import { queueQuery } from "@/lib/pos";
import { Stat, Loading, ErrorBox } from "./ui";
import { ReportView, reportQuery, todayRange } from "./Reports";

export function Dashboard() {
  const { from, to } = todayRange();
  const rep = useQuery({ ...reportQuery(from, to), refetchInterval: 30_000 });
  const live = useQuery(queueQuery);
  const c = (s: string) => (live.data ?? []).filter((o) => o.status === s).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Waiting to confirm" value={c("pending")} tone="primary" />
        <Stat label="Confirmed" value={c("accepted") + c("preparing") + c("ready") + c("out_for_delivery")} />
      </div>
      <h3 className="text-base">Today</h3>
      {rep.isLoading ? <Loading /> : rep.error ? <ErrorBox error={rep.error} /> : rep.data && <ReportView d={rep.data} />}
    </div>
  );
}
