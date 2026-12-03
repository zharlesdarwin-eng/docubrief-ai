import { Gauge } from "lucide-react";

interface UsageBadgeProps {
  used: number;
  limit: number;
}

export function UsageBadge({ used, limit }: UsageBadgeProps) {
  const percentage = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const isNearLimit = used >= limit;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <Gauge className="h-3.5 w-3.5 text-slate-500" />
          Daglimiet
        </span>
        <span
          className={`tabular-nums font-semibold ${
            isNearLimit ? "text-[#B45309]" : "text-slate-900"
          }`}
        >
          {used}/{limit} vragen
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all ${
            isNearLimit ? "bg-amber-500" : "bg-[#1D4ED8]"
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
