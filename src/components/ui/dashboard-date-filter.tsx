import { CalendarDays, X } from "lucide-react";

export interface DashboardDateState {
  preset: string; // today | last_week | this_month | custom  (used as filter= param)
  groupBy: string; // today | week | month | custom            (used as groupBy= param)
  startDate: string;
  endDate: string;
}

const PRESETS = [
  { label: "Today", preset: "today", groupBy: "today" },
  { label: "Last 7 days", preset: "last_week", groupBy: "week" },
  { label: "This Month", preset: "this_month", groupBy: "month" },
  { label: "Custom", preset: "custom", groupBy: "custom" },
];

function toISO(d: Date) {
  return d.toISOString().split("T")[0];
}

export function defaultDashboardDate(preset = "last_week"): DashboardDateState {
  const p = PRESETS.find((x) => x.preset === preset) ?? PRESETS[1];
  return { preset: p.preset, groupBy: p.groupBy, startDate: "", endDate: "" };
}

interface Props {
  value: DashboardDateState;
  onChange: (v: DashboardDateState) => void;
}

export function DashboardDateFilter({ value, onChange }: Props) {
  const isCustom = value.preset === "custom";

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    onChange({ preset: p.preset, groupBy: p.groupBy, startDate: "", endDate: "" });
  };

  const setCustomDate = (field: "startDate" | "endDate", v: string) => {
    onChange({ ...value, preset: "custom", groupBy: "custom", [field]: v });
  };

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
      {PRESETS.filter((p) => p.preset !== "custom").map((p) => (
        <button
          key={p.preset}
          type="button"
          aria-pressed={value.preset === p.preset}
          onClick={() => applyPreset(p)}
          className={`h-8 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
            value.preset === p.preset
              ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]"
              : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#4F46E5] hover:text-[#4F46E5]"
          }`}
        >
          {p.label}
        </button>
      ))}

      <div className="h-5 w-px bg-[#E5E7EB]" />

      <div
        className={`flex max-w-full flex-wrap items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${isCustom ? "border-[#5555a6] bg-[#ededfa]" : "border-[#dfe4ef] bg-white"}`}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-[#687087]" aria-hidden="true" />
        <label className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#687087]">
          From
          <input
            type="date"
            aria-label="Period start date"
            value={value.startDate}
            max={value.endDate || undefined}
            onChange={(e) => setCustomDate("startDate", e.target.value)}
            className="h-6 w-[105px] min-w-0 bg-transparent text-xs text-[#202238] outline-none"
          />
        </label>
        <label className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#687087]">
          To
          <input
            type="date"
            aria-label="Period end date"
            value={value.endDate}
            min={value.startDate || undefined}
            onChange={(e) => setCustomDate("endDate", e.target.value)}
            className="h-6 w-[105px] min-w-0 bg-transparent text-xs text-[#202238] outline-none"
          />
        </label>
        {isCustom && (value.startDate || value.endDate) && (
          <button
            type="button"
            onClick={() => onChange({ ...value, startDate: "", endDate: "" })}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0e2f6] text-[#353583] hover:bg-[#d3d5ef]"
            aria-label="Clear custom dates"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}
