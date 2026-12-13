import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { CatalogApiPage } from "@/components/admin/CatalogApiPage";
import { publisherService } from "@/services/publisher.service";

export const Route = createFileRoute("/_admin/catalog/publishers")({ component: Page });

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "DEACTIVE", label: "Deactive" },
];

const handleLogoUpload = async (id: string, file: File) => {
  const path = await publisherService.uploadImage(file);
  return publisherService.updateLogo(id, path);
};

function FeaturedCell({ row, onSaved }: { row: any; onSaved: () => void }) {
  const [priority, setPriority] = useState<string>(row.featuredPriority?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setPriority(row.featuredPriority?.toString() ?? ""); }, [row.featuredPriority]);

  const toggle = async () => {
    setSaving(true); setError(null);
    try { await publisherService.toggleFeatured(row.id, !row.isFeatured); onSaved(); }
    catch { setError("Failed"); } finally { setSaving(false); }
  };

  const save = async () => {
    setSaving(true); setError(null);
    try { await publisherService.toggleFeatured(row.id, true, priority ? parseInt(priority) : null); onSaved(); }
    catch (err: any) {
      const msg = err?.response?.data?.message ?? "";
      setError(msg.toLowerCase().includes("unique") || err?.response?.status === 409 ? `#${priority} taken` : "Failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <button aria-busy={saving} onClick={toggle} disabled={saving}
          className={"rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors disabled:opacity-50 " +
            (row.isFeatured ? "bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE]" : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]")}>
          {row.isFeatured ? "⭐ Yes" : "☆ No"}
        </button>
        {row.isFeatured && (
          <div className="flex items-center gap-1">
            <input type="number" min={1} value={priority}
              onChange={(e) => { setPriority(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") save(); }}
              placeholder="#"
              className={"h-6 w-10 rounded border bg-white px-1.5 text-[11px] text-center outline-none focus:border-[#4F46E5] " +
                (error ? "border-[#EF4444]" : "border-[#E5E7EB]")} />
            <button aria-busy={saving} onClick={save} disabled={saving}
              className="h-6 rounded bg-[#DBEAFE] px-1.5 text-[10px] font-medium text-[#1D4ED8] hover:bg-[#BFDBFE] disabled:opacity-50">
              ✓
            </button>
          </div>
        )}
      </div>
      {error && <span className="text-[10px] text-[#EF4444]">{error}</span>}
    </div>
  );
}

function Page() {
  const [reload, setReload] = useState(0);
  const doReload = () => setReload((n) => n + 1);
  const [featuredFilter, setFeaturedFilter] = useState<"" | "true" | "false">("" );

  const extraParams = featuredFilter !== "" ? { isFeatured: featuredFilter === "true" } : {};

  return (
    <CatalogApiPage
      key={reload + featuredFilter}
      title="Publishers"
      description="Publishing houses whose imprints you carry. Contact, imprints, catalog size and status."
      newLabel="New publisher"
      fetchFn={publisherService.getAll}
      createFn={publisherService.create}
      updateFn={publisherService.update}
      changeStatusFn={publisherService.changeStatus}
      deleteFn={publisherService.delete}
      uploadProfileImageFn={handleLogoUpload}
      profileImageField="logo"
      activeExtraParams={extraParams}
      extraFilters={
        <label className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
          Featured:
          <select
            value={featuredFilter}
            onChange={(e) => setFeaturedFilter(e.target.value as "" | "true" | "false")}
            className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] text-[#111827] outline-none"
          >
            <option value="">All</option>
            <option value="true">⭐ Featured</option>
            <option value="false">☆ Not featured</option>
          </select>
        </label>
      }
      defaultForm={{ name: "", description: "", email: "", phone: "", website: "", address: "", status: "ACTIVE" }}
      columns={[
        {
          key: "name",
          label: "Publisher",
          render: (r: any) => (
            <div className="flex items-center gap-2">
              {r.logo ? (
                <img src={r.logo} alt={r.name} className="h-8 w-8 flex-shrink-0 rounded object-cover" />
              ) : (
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#EEF2FF] to-[#C7D2FE] text-[11px] font-semibold text-[#4F46E5]">
                  {r.name.split(" ").map((n: string) => n[0]).slice(0, 2).join("")}
                </div>
              )}
              <div>
                <div className="font-medium">{r.name}</div>
                <div className="text-[10px] text-[#6B7280]">{r.address ?? "—"}</div>
              </div>
            </div>
          ),
        },
        { key: "email", label: "Email", render: (r: any) => <span className="text-[#6B7280]">{r.email ?? "—"}</span> },
        { key: "phone", label: "Phone", render: (r: any) => <span className="text-[#6B7280]">{r.phone ?? "—"}</span> },
        { key: "website", label: "Website", render: (r: any) => <span className="text-[#6B7280]">{r.website ?? "—"}</span> },
        { key: "isFeatured", label: "Featured", render: (r: any) => <FeaturedCell row={r} onSaved={doReload} /> },
      ]}
      sheetFields={[
        { key: "name", label: "Publisher name", required: true, placeholder: "e.g. Penguin Random House", full: true },
        { key: "email", label: "Email", type: "email", placeholder: "contact@publisher.com" },
        { key: "phone", label: "Phone", type: "tel", placeholder: "+91 98765 43210" },
        { key: "website", label: "Website", placeholder: "https://publisher.com" },
        { key: "address", label: "Address", placeholder: "Publisher headquarters address", full: true },
        { key: "status", label: "Status", type: "select", options: STATUS_OPTIONS },
        { key: "description", label: "Description", type: "textarea", placeholder: "Brief description of the publisher…", full: true },
      ]}
    />
  );
}