import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Eye, RefreshCw, X } from "lucide-react";
import { dashboardService } from "@/services/dashboard.service";

export const Route = createFileRoute("/_admin/reports/erp-push-payloads")({
  component: ErpPushPayloadsPage,
});

const LIMIT = 20;

function ErpPushPayloadsPage() {
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ rows: any[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; pushId: string | null; createdAt: string; payload: any } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardService.listErpPushPayloads({ page, limit: LIMIT }) as any;
      // Handle both { rows, total } and { data: [...], total } shapes
      const rows = res?.rows ?? res?.data ?? [];
      const total = res?.total ?? rows.length;
      setData({ rows, total });
    } catch (err: any) {
      setError(err.message || "Failed to load push payloads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page]);

  const openPreview = async (id: string) => {
    setPreviewLoading(true);
    setPreview(null);
    try {
      const res = await dashboardService.getErpPushPayload(id) as any;
      setPreview(res);
    } catch {
      setPreviewLoading(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = (id: string, pushId: string | null, createdAt: string) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("bookadmin.token") : null;
    const url = dashboardService.downloadErpPushPayloadUrl(id);
    fetch(url, { redirect: "error", headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => {
        if (!r.ok) throw new Error("Download failed. Please sign in again or retry.");
        return r.blob();
      })
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `push-${pushId ?? id}-${createdAt.slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch(() => setError("Download failed. Please sign in again or retry."));
  };

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Reports</div>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">ERP Push Payloads</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Raw JSON bodies received from the ERP master push. Useful for debugging sync issues.
          </p>
        </div>
        <button
          onClick={load}
          className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#F3F4F6] px-4 py-3">
          <span className="text-[13px] font-semibold text-[#111827]">Saved payloads</span>
          {data && <span className="text-[11px] text-[#6B7280]">{(data.total ?? 0).toLocaleString("en-IN")} total</span>}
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
                    <th className="px-4 py-2 text-left">Push ID</th>
                    <th className="px-4 py-2 text-left">Record ID</th>
                    <th className="px-4 py-2 text-left">Received At</th>
                    <th className="px-4 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-16 text-center text-[12px] text-[#9CA3AF]">
                        No payloads saved yet.
                      </td>
                    </tr>
                  ) : (
                    data.rows.map((row) => (
                      <tr key={row.id} className="border-t border-[#F3F4F6] hover:bg-[#FAFAFA]">
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#374151]">
                          {row.pushId
                            ? <span title={row.pushId}>{row.pushId.length > 28 ? row.pushId.slice(0, 28) + "…" : row.pushId}</span>
                            : <span className="text-[#D1D5DB]">—</span>}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#9CA3AF]">{row.id}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-[#6B7280]">
                          {row.createdAt ? new Date(row.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openPreview(row.id)}
                              className="flex h-7 items-center gap-1 rounded border border-[#E5E7EB] px-2.5 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </button>
                            <button
                              onClick={() => handleDownload(row.id, row.pushId, row.createdAt)}
                              className="flex h-7 items-center gap-1 rounded border border-[#E5E7EB] px-2.5 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                            >
                              <Download className="h-3.5 w-3.5" /> Download
                            </button>
                          </div>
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

      {/* Preview modal */}
      {(previewLoading || preview) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F3F4F6] px-5 py-3">
              <div>
                <div className="text-[13px] font-semibold text-[#111827]">Push Payload</div>
                {preview && (
                  <div className="mt-0.5 font-mono text-[11px] text-[#6B7280]">
                    {preview.pushId ?? preview.id} &middot;{" "}
                    {new Date(preview.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {preview && (
                  <button
                    onClick={() => handleDownload(preview.id, preview.pushId, preview.createdAt)}
                    className="flex h-7 items-center gap-1 rounded border border-[#E5E7EB] px-2.5 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                )}
                <button aria-label="Close panel"
                  onClick={() => setPreview(null)}
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F9FAFB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {previewLoading && (
                <div className="py-10 text-center text-[12px] text-[#6B7280]">Loading…</div>
              )}
              {preview && (
                <pre className="whitespace-pre-wrap break-all rounded-lg bg-[#F9FAFB] p-4 font-mono text-[11px] text-[#374151]">
                  {JSON.stringify(preview.payload, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
