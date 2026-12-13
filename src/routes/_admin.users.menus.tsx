import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Search, X, Edit3, Trash2 } from "lucide-react";
import { menuService, type Menu, type MenuPayload } from "@/services/menu.service";

export const Route = createFileRoute("/_admin/users/menus")({ component: MenusPage });

const LIMIT = 12;

function MenusPage() {
  const [items, setItems] = useState<Menu[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; item: Menu | null }>({ open: false, item: null });

  const load = async (p = page, search = q) => {
    setLoading(true);
    try {
      const res = await menuService.getAll({ page: p, limit: LIMIT, ...(search ? { search } : {}) });
      setItems(res?.data ?? []);
      setTotal(res?.total ?? 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Users & Admin</div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#111827]">Menus</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-[#6B7280]">Manage menus and their permissions for the system.</p>
        </div>
        <button
          onClick={() => setSheet({ open: true, item: null })}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#353583] px-4 text-[12px] font-semibold text-white shadow-sm hover:bg-[#292966]"
        >
          <Plus className="h-4 w-4" /> Add Menu
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-[#F3F4F6] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); load(1, q); } }}
              placeholder="Search menus…"
              className="h-10 w-full rounded-full border border-[#E5E7EB] bg-white pl-10 pr-4 text-[12px] outline-none focus:border-[#4F46E5]"
            />
          </div>
          <div className="text-[12px] text-[#6B7280]">{items.length} of {total} menus</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] table-auto">
            <thead className="bg-[#FAFAFB] text-[10px] uppercase tracking-wider text-[#6B7280]">
              <tr>
                <th className="px-4 py-3 text-left w-10">#</th>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Title</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[#6B7280]">Loading...</td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[#6B7280]">No menus found.</td></tr>
              )}
              {!loading && items.map((item, i) => (
                <tr key={item.id} className="border-t border-[#F3F4F6] hover:bg-[#F9FAFB]">
                  <td className="px-4 py-3 text-[#9CA3AF]">{(page - 1) * LIMIT + i + 1}</td>
                  <td className="px-4 py-3 font-semibold text-[#111827]">{item.name}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{item.title}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{item.description || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${item.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => setSheet({ open: true, item })}
                        className="inline-flex h-8 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        onClick={async () => {
                          if (!confirm(`Delete menu "${item.name}"?`)) return;
                          try {
                            await menuService.delete(item.id);
                            load(page, q);
                          } catch (err: any) {
                            toast.error(err?.response?.data?.message ?? "Failed to delete menu");
                          }
                        }}
                        className="inline-flex h-8 items-center gap-2 rounded-full border border-[#FEE2E2] bg-white px-3 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#F3F4F6] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[11px] text-[#6B7280]">Page {page} of {totalPages}</div>
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] disabled:opacity-40">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {sheet.open && (
        <MenuSheet
          item={sheet.item}
          onClose={() => setSheet({ open: false, item: null })}
          onSaved={() => { setSheet({ open: false, item: null }); load(1, q); }}
        />
      )}
    </div>
  );
}

function MenuSheet({ item, onClose, onSaved }: { item: Menu | null; onClose: () => void; onSaved: () => void }) {
  const isEdit = !!item;
  const [form, setForm] = useState<MenuPayload>({
    name: item?.name ?? "",
    title: item?.title ?? "",
    description: item?.description ?? "",
  });
  const [saving, setSaving] = useState(false);

  const setField = (key: keyof MenuPayload, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name || !form.title) {
      toast.error("Name and title are required");
      return;
    }

    setSaving(true);

    try {
      if (isEdit && item) {
        await menuService.update(item.id, form);
      } else {
        await menuService.create(form);
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? "Unable to save menu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="flex h-full w-full max-w-lg flex-col overflow-hidden bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">{isEdit ? "Edit Menu" : "Add Menu"}</div>
            <div className="mt-1 text-[17px] font-semibold text-[#111827]">{item ? item.name : "Create new menu"}</div>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]"><X className="h-4 w-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#374151]">Menu Name *</label>
              <input required value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="e.g., books, users, orders" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#374151]">Title *</label>
              <input required value={form.title} onChange={(e) => setField("title", e.target.value)} placeholder="Display title" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#374151]">Description</label>
              <textarea value={form.description} onChange={(e) => setField("description", e.target.value)} placeholder="Menu description" rows={3} className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] outline-none focus:border-[#4F46E5] resize-none" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E5E7EB] px-5 py-4">
            <button type="button" onClick={onClose} className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#374151]">Cancel</button>
            <button aria-busy={saving} type="submit" disabled={saving} className="h-10 rounded-xl bg-[#353583] px-4 text-[12px] font-medium text-white disabled:opacity-60">
              {saving ? "Saving…" : isEdit ? "Update Menu" : "Add Menu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}