import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Info, RefreshCw, Search, XCircle } from "lucide-react";
import { dashboardService } from "@/services/dashboard.service";

export const Route = createFileRoute("/_admin/reports/erp-logs")({
  component: ErpLogsPage,
});

const CONTEXTS = ["", "MASTER_PUSH", "STOCK_PUSH", "ORDER_SYNC"] as const;
const LEVELS = ["", "INFO", "WARN", "ERROR"] as const;
const LIMIT = 50;

function ErpLogsPage() {
  const [context, setContext] = useState("");
  const [level, setLevel] = useState("");
  const [pushId, setPushId] = useState("");
  const [debouncedPushId, setDebouncedPushId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ data: any[]; total: number; page: number; limit: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedPushId(pushId), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [pushId]);

  useEffect(() => { setPage(1); }, [context, level, debouncedPushId, startDate, endDate]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params: any = { page, limit: LIMIT };
      if (context) params.context = context;
      if (level) params.level = level;
      if (debouncedPushId) params.pushId = debouncedPushId;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await dashboardService.getErpSyncLogs(params);
      if (res && typeof res === "object" && "data" in res) {
        setData(res as any);
      } else {
        setData({ data: Array.isArray(res) ? res : [], total: 0, page: 1, limit: LIMIT });
      }
    } catch (err: any) {
      setError(err.message || "Failed to load ERP sync logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [page, context, level, debouncedPushId, startDate, endDate]);

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;
  const hasFilters = !!(context || level || pushId || startDate || endDate);

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Reports</div>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">ERP Sync Logs</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">Master push, stock push and order sync activity from the ERP integration.</p>
        </div>
        <button
          onClick={loadData}
          className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="mt-5 flex flex-wrap items-end gap-3 rounded-lg border border-[#E5E7EB] bg-white p-4">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">Context</label>
          <select
            value={context}
            onChange={(e) => setContext(e.target.value)}
            className="h-8 rounded-md border border-[#E5E7EB] px-2 text-[12px] text-[#374151] outline-none focus:border-[#4F46E5]"
          >
            {CONTEXTS.map((c) => <option key={c} value={c}>{c || "All"}</option>)}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">Level</label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="h-8 rounded-md border border-[#E5E7EB] px-2 text-[12px] text-[#374151] outline-none focus:border-[#4F46E5]"
          >
            {LEVELS.map((l) => <option key={l} value={l}>{l || "All"}</option>)}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">Push ID</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              placeholder="Filter by push ID…"
              value={pushId}
              onChange={(e) => setPushId(e.target.value)}
              className="h-8 w-52 rounded-md border border-[#E5E7EB] pl-8 pr-3 text-[12px] outline-none focus:border-[#4F46E5]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">From</label>
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-8 rounded-md border border-[#E5E7EB] px-2 text-[12px] outline-none focus:border-[#4F46E5]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">To</label>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-8 rounded-md border border-[#E5E7EB] px-2 text-[12px] outline-none focus:border-[#4F46E5]"
          />
        </div>

        {hasFilters && (
          <button
            onClick={() => { setContext(""); setLevel(""); setPushId(""); setStartDate(""); setEndDate(""); }}
            className="h-8 rounded-md border border-[#E5E7EB] px-3 text-[12px] text-[#6B7280] hover:bg-[#F9FAFB]"
          >
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#F3F4F6] px-4 py-3">
          <span className="text-[13px] font-semibold text-[#111827]">Log entries</span>
          {data && <span className="text-[11px] text-[#6B7280]">{data.total.toLocaleString("en-IN")} total</span>}
        </div>

        {loading && <div className="py-16 text-center text-[12px] text-[#6B7280]">Loading…</div>}
        {error && !loading && (
          <div className="mx-4 my-4 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-3 text-[12px] text-[#B91C1C]">{error}</div>
        )}

        {!loading && data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-[#FAFAFA] text-[10px] uppercase text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-2 text-left">Level</th>
                    <th className="px-4 py-2 text-left">Context</th>
                    <th className="px-4 py-2 text-left">Push ID</th>
                    <th className="px-4 py-2 text-left">Message</th>
                    <th className="px-4 py-2 text-left">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 text-center text-[12px] text-[#9CA3AF]">No log entries found.</td>
                    </tr>
                  ) : (
                    data.data.map((log) => (
                      <tr key={log.id} className="border-t border-[#F3F4F6] hover:bg-[#FAFAFA]">
                        <td className="px-4 py-2.5"><LevelBadge level={log.level} /></td>
                        <td className="px-4 py-2.5"><ContextBadge context={log.context} /></td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#6B7280]">
                          {log.pushId
                            ? <span title={log.pushId}>{log.pushId.length > 20 ? log.pushId.slice(0, 20) + "…" : log.pushId}</span>
                            : <span className="text-[#D1D5DB]">—</span>}
                        </td>
                        <td className="max-w-md px-4 py-2.5">
                          <div className="truncate text-[#374151]" title={log.message}>{log.message}</div>
                          {log.metadata && (
                            <div className="mt-0.5 truncate font-mono text-[10px] text-[#9CA3AF]" title={JSON.stringify(log.metadata)}>
                              {JSON.stringify(log.metadata)}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-[#6B7280]">
                          {new Date(log.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#F3F4F6] px-4 py-3">
                <span className="text-[11px] text-[#6B7280]">Page {page} of {totalPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                    const p = start + i;
                    return (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`flex h-7 w-7 items-center justify-center rounded border text-[11px] font-medium ${
                          p === page ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]" : "border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function LevelBadge({ level }: { level: string }) {
  if (level === "ERROR") return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
      <XCircle className="h-3 w-3" /> ERROR
    </span>
  );
  if (level === "WARN") return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
      <AlertTriangle className="h-3 w-3" /> WARN
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-semibold text-[#1E40AF]">
      <Info className="h-3 w-3" /> INFO
    </span>
  );
}

function ContextBadge({ context }: { context: string }) {
  const map: Record<string, string> = {
    MASTER_PUSH: "bg-[#EDE9FE] text-[#5B21B6]",
    STOCK_PUSH: "bg-[#DCFCE7] text-[#166534]",
    ORDER_SYNC: "bg-[#FEF9C3] text-[#713F12]",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${map[context] ?? "bg-[#F3F4F6] text-[#4B5563]"}`}>
      {context}
    </span>
  );
}
