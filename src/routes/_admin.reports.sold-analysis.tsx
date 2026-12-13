import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BookOpen, TrendingUp, Search, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { dashboardService } from "@/services/dashboard.service";
import { DashboardDateFilter, defaultDashboardDate, type DashboardDateState } from "@/components/ui/dashboard-date-filter";
import { resolveBookCoverImage } from "@/lib/image-url";
import { exportToExcel } from "@/lib/export";

export const Route = createFileRoute("/_admin/reports/sold-analysis")({
  component: SoldAnalysisPage,
});

function SoldAnalysisPage() {
  const [date, setDate] = useState<DashboardDateState>(defaultDashboardDate("last_week"));
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ data: any[]; meta: { total: number; page: number; limit: number; totalPages: number } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const LIMIT = 20;

  const isCustomReady = date.preset !== "custom" || (!!date.startDate && !!date.endDate);

  const apiParams = {
    groupBy: date.groupBy,
    ...(date.preset === "custom" ? { startDate: date.startDate, endDate: date.endDate } : {}),
    page,
    limit: LIMIT,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  };

  const loadData = async () => {
    if (!isCustomReady) return;
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardService.getBooksSold(apiParams);
      // API body: { data: [...], meta: {...} } — wrap() may return the inner data array or the full object
      if (res && typeof res === "object" && "meta" in res) {
        setData(res as any);
      } else if (Array.isArray(res)) {
        // wrap stripped meta — re-fetch raw to get meta (shouldn't happen, but safe fallback)
        setData({ data: res, meta: { total: res.length, page, limit: LIMIT, totalPages: 1 } });
      } else {
        setData(res as any);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [date, page, debouncedSearch]);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [date, debouncedSearch]);

  // Debounce search input
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search]);

  const totalSoldUnits = data?.data.reduce((s, r) => s + (r.totalSold || 0), 0) ?? 0;
  const totalRevenue = data?.data.reduce((s, r) => s + (r.revenue || 0), 0) ?? 0;

  const handleExport = () => {
    if (!data?.data.length) return;
    exportToExcel({
      title: "Sold Analysis",
      filename: "sold-analysis",
      columns: [
        { key: "title", header: "Title" },
        { key: "isbn", header: "ISBN" },
        { key: "totalSold", header: "Units Sold" },
        { key: "revenue", header: "Revenue (₹)", formatter: (v: number) => Number(v).toFixed(2) },
      ],
      data: data.data,
    });
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Reports</div>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Sold Analysis</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">Individual books sold — units and revenue per title.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DashboardDateFilter value={date} onChange={setDate} />
          <button
            onClick={handleExport}
            disabled={!data?.data.length}
            className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <KpiCard
          icon={BookOpen}
          color="#4F46E5"
          label="Total Titles (this page)"
          value={String(data?.data.length ?? 0)}
        />
        <KpiCard
          icon={TrendingUp}
          color="#10B981"
          label="Units Sold (this page)"
          value={totalSoldUnits.toLocaleString("en-IN")}
        />
        <KpiCard
          icon={TrendingUp}
          color="#F59E0B"
          label="Revenue (this page)"
          value={`₹${totalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        />
      </div>

      {/* Search + table */}
      <div className="mt-5 rounded-lg border border-[#E5E7EB] bg-white">
        {/* Toolbar */}
        <div className="flex items-center justify-between border-b border-[#F3F4F6] px-4 py-3">
          <span className="text-[13px] font-semibold text-[#111827]">Books sold</span>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              placeholder="Search title or ISBN…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-56 rounded-md border border-[#E5E7EB] pl-8 pr-3 text-[12px] outline-none focus:border-[#4F46E5]"
            />
          </div>
        </div>

        {/* States */}
        {loading && (
          <div className="py-16 text-center text-[12px] text-[#6B7280]">Loading…</div>
        )}
        {error && !loading && (
          <div className="mx-4 my-4 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-3 text-[12px] text-[#B91C1C]">{error}</div>
        )}

        {/* Table */}
        {!loading && data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-[#FAFAFA] text-[10px] uppercase text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-2 text-left w-8">#</th>
                    <th className="px-4 py-2 text-left">Book</th>
                    <th className="px-4 py-2 text-left">ISBN</th>
                    <th className="px-4 py-2 text-right">Units Sold</th>
                    <th className="px-4 py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 text-center text-[12px] text-[#9CA3AF]">
                        No books sold in this period.
                      </td>
                    </tr>
                  ) : (
                    data.data.map((book, idx) => {
                      const cover = resolveBookCoverImage(book.coverImage, null);
                      const rank = (page - 1) * LIMIT + idx + 1;
                      return (
                        <tr key={book.bookId ?? idx} className="border-t border-[#F3F4F6] hover:bg-[#FAFAFA]">
                          <td className="px-4 py-2.5 text-[#9CA3AF] tabular-nums">{rank}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              {cover ? (
                                <img
                                  src={cover}
                                  alt={book.title}
                                  className="h-9 w-7 rounded object-cover shrink-0 border border-[#E5E7EB]"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                                />
                              ) : (
                                <div className="h-9 w-7 shrink-0 rounded border border-[#E5E7EB] bg-[#F3F4F6] flex items-center justify-center">
                                  <BookOpen className="h-3.5 w-3.5 text-[#D1D5DB]" />
                                </div>
                              )}
                              <div>
                                <div className="font-medium text-[#111827] leading-tight">{book.title || "—"}</div>
                                <div className="text-[10px] text-[#9CA3AF]">{book.bookId?.slice(0, 8)}…</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-[#6B7280]">{book.isbn || "—"}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#111827]">
                            {Number(book.totalSold || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#374151]">
                            ₹{Number(book.revenue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#F3F4F6] px-4 py-3">
                <span className="text-[11px] text-[#6B7280]">
                  {data.meta.total} titles · page {data.meta.page} of {data.meta.totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  {Array.from({ length: Math.min(5, data.meta.totalPages) }, (_, i) => {
                    const start = Math.max(1, Math.min(page - 2, data.meta.totalPages - 4));
                    const p = start + i;
                    return (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`flex h-7 w-7 items-center justify-center rounded border text-[11px] font-medium ${
                          p === page
                            ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]"
                            : "border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setPage((p) => Math.min(data.meta.totalPages, p + 1))}
                    disabled={page === data.meta.totalPages}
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

function KpiCard({ icon: Icon, color, label, value }: { icon: any; color: string; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#6B7280]">{label}</span>
        <div className="rounded-md p-1.5" style={{ background: color + "18" }}>
          <Icon className="h-4 w-4" style={{ color }} />
        </div>
      </div>
      <div className="mt-2 text-[22px] font-semibold text-[#111827] tabular-nums">{value}</div>
    </div>
  );
}
