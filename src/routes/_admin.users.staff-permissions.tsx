import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Save, ChevronDown, ChevronRight } from "lucide-react";
import { staffService, type StaffDetail } from "@/services/staff.service";
import { menuService, type Menu } from "@/services/menu.service";
import { designationService, type Designation } from "@/services/designation.service";
import { accountPermissionService, designationPermissionService, type MenuItem } from "@/services/permission.service";

export const Route = createFileRoute("/_admin/users/staff-permissions")({ component: StaffPermissionsPage });

const PERMISSION_TYPES = ["CREATE", "READ", "UPDATE", "DELETE"];

const MENU_GROUPS: { group: string; menus: string[] }[] = [
  { group: "Overview",       menus: ["dashboard"] },
  { group: "Books",          menus: ["books"] },
  { group: "Bunch",          menus: ["bunch-orders", "bunches"] },
  { group: "Schools",        menus: ["schools", "school-class"] },
  { group: "Catalog",        menus: ["genre", "subject", "author", "publishers", "board", "language", "stream"] },
  { group: "Customers",      menus: ["user_details", "rating-review", "contact"] },
  { group: "Orders",         menus: ["orders"] },
  { group: "Payments",       menus: ["Transactions", "COD"] },
  { group: "Marketing",      menus: ["coupon"] },
  { group: "Content",        menus: ["pages", "banner", "home-sections", "blog", "faqs"] },
  { group: "Communication",  menus: ["email", "notifications"] },
  { group: "Shipping",       menus: ["shipments"] },
  { group: "Reports",        menus: ["reports"] },
  { group: "Users & Admin",  menus: ["designations", "staff_details", "account-permissions", "activity-logs"] },
  { group: "Integrations",   menus: ["payment", "sms-config", "courier-gateway"] },
  { group: "Localization",   menus: ["country", "state", "city"] },
  { group: "Settings",       menus: ["settings"] },
];

const MENU_LABELS: Record<string, string> = {
  "dashboard":           "Dashboard",
  "books":               "All Books",
  "bunch-orders":        "Bunch Orders",
  "bunches":             "Bunches",
  "schools":             "All Schools",
  "school-class":        "Classes",
  "genre":               "Genres",
  "subject":             "Subjects",
  "author":              "Authors",
  "publishers":          "Publishers",
  "board":               "Boards",
  "language":            "Languages",
  "stream":              "Streams",
  "user_details":        "All Customers",
  "rating-review":       "Reviews & Ratings",
  "contact":             "Support Tickets",
  "orders":              "Orders",
  "Transactions":        "Transactions",
  "COD":                 "COD",
  "coupon":              "Coupons",
  "pages":               "Pages",
  "banner":              "Banners",
  "home-sections":       "Home Sections",
  "blog":                "Blog",
  "faqs":                "FAQ",
  "email":               "Email / Templates",
  "notifications":       "Broadcasts",
  "shipments":           "Shipments",
  "reports":             "Reports",
  "designations":        "Roles",
  "staff_details":       "User Name",
  "account-permissions": "Permissions",
  "activity-logs":       "Activity Logs",
  "payment":             "Payment APIs",
  "sms-config":          "SMS Gateway",
  "courier-gateway":     "Courier APIs",
  "country":             "Countries",
  "state":               "States",
  "city":                "Cities",
  "settings":            "General Settings",
};

function StaffPermissionsPage() {
  const [staffList, setStaffList]                     = useState<StaffDetail[]>([]);
  const [menus, setMenus]                             = useState<Menu[]>([]);
  const [designations, setDesignations]               = useState<Designation[]>([]);
  const [selectedStaff, setSelectedStaff]             = useState<StaffDetail | null>(null);
  const [fullStaff, setFullStaff]                     = useState<any>(null);
  const [permissions, setPermissions]                 = useState<MenuItem[]>([]);
  const [inheritedPermissions, setInheritedPermissions] = useState<MenuItem[]>([]);
  const [loading, setLoading]                         = useState(false);
  const [saving, setSaving]                           = useState(false);
  const [expanded, setExpanded]                       = useState<Record<string, boolean>>({});

  useEffect(() => {
    (async () => {
      try {
        const [staffRes, menuRes, desigRes] = await Promise.all([
          staffService.getAll({ page: 1, limit: 100 }),
          menuService.getAll({ page: 1, limit: 200 }),
          designationService.getAll({ page: 1, limit: 100 }),
        ]);
        setStaffList(staffRes?.data ?? []);
        setMenus(menuRes?.data ?? []);
        setDesignations(desigRes?.data ?? []);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    if (!selectedStaff) { setPermissions([]); setInheritedPermissions([]); return; }
    (async () => {
      setLoading(true);
      try {
        const res = await accountPermissionService.getByAccount(selectedStaff.accountId);
        const menuData: any[] = res?.menus ?? res?.data?.menus ?? [];
        const byName: Record<string, any> = {};
        for (const m of menuData) byName[m.menu.toLowerCase().trim()] = m;

        const items: MenuItem[] = menus
          .filter((m) => m.status === "ACTIVE")
          .map((m) => {
            const found = byName[m.name.toLowerCase().trim()];
            return {
              menu: m.name,
              permissions: PERMISSION_TYPES.map((pt) => {
                const existing = (found?.permissions ?? []).find((p: any) => p.name === pt);
                // permissionId: prefer explicit permissionId, then id (which is perm.id when no record exists)
                const permissionId = existing?.permissionId || existing?.id || "";
                return {
                  id: existing?.id || "",
                  permissionId,
                  name: pt,
                  status: existing?.status ?? false,
                };
              }),
            };
          });

        setPermissions(items);
        const exp: Record<string, boolean> = {};
        MENU_GROUPS.forEach((g) => { exp[g.group] = true; });
        setExpanded(exp);
      } catch {} finally { setLoading(false); }
    })();
  }, [selectedStaff, menus]);

  useEffect(() => {
    if (!fullStaff || !menus.length) return;
    const allDesigIds: string[] = fullStaff.designations?.map((d: any) => d.id) ?? [];
    if (!allDesigIds.length) return;
    (async () => {
      try {
        const results = await Promise.all(
          allDesigIds.map((id: string) => designationPermissionService.getByDesignation(id).catch(() => null))
        );
        const unionMap = new Map<string, Map<string, boolean>>();
        for (const res of results) {
          for (const m of res?.menus ?? res?.data?.menus ?? []) {
            if (!unionMap.has(m.menu)) unionMap.set(m.menu, new Map());
            for (const p of m.permissions ?? []) {
              if (p.status) unionMap.get(m.menu)!.set(p.name, true);
            }
          }
        }
        setInheritedPermissions(
          menus.filter((m) => m.status === "ACTIVE").map((m) => ({
            menu: m.name,
            permissions: PERMISSION_TYPES.map((pt) => ({
              id: "", name: pt, status: unionMap.get(m.name)?.get(pt) ?? false,
            })),
          }))
        );
      } catch {}
    })();
  }, [fullStaff, menus]);

  const hierarchy = MENU_GROUPS.map(({ group, menus: keys }) => {
    const submenus = keys
      .map((key) => permissions.find((p) => p.menu.toLowerCase().trim() === key.toLowerCase().trim()))
      .filter(Boolean) as MenuItem[];
    return { group, submenus };
  }).filter((g) => g.submenus.length > 0);

  const inheritedMap = new Map(inheritedPermissions.map((m) => [m.menu, m]));

  const toggleGroup = (group: string) =>
    setExpanded((prev) => ({ ...prev, [group]: !prev[group] }));

  const setPermission = (menuName: string, permName: string, checked: boolean) =>
    setPermissions((prev) =>
      prev.map((m) =>
        m.menu !== menuName ? m : {
          ...m,
          permissions: m.permissions.map((p) => p.name === permName ? { ...p, status: checked } : p),
        }
      )
    );

  const toggleAllInMenu = (menuName: string) =>
    setPermissions((prev) =>
      prev.map((m) => {
        if (m.menu !== menuName) return m;
        const allOn = m.permissions.every((p) => p.status);
        return { ...m, permissions: m.permissions.map((p) => ({ ...p, status: !allOn })) };
      })
    );

  const toggleAllInGroup = (groupLabel: string) => {
    const group = hierarchy.find((g) => g.group === groupLabel);
    if (!group) return;
    const names = new Set(group.submenus.map((s) => s.menu));
    const allOn = group.submenus.every((s) => s.permissions.every((p) => p.status));
    setPermissions((prev) =>
      prev.map((m) =>
        names.has(m.menu)
          ? { ...m, permissions: m.permissions.map((p) => ({ ...p, status: !allOn })) }
          : m
      )
    );
  };

  const toggleSelectAll = () => {
    const allOn = permissions.every((m) => m.permissions.every((p) => p.status));
    setPermissions((prev) =>
      prev.map((m) => ({ ...m, permissions: m.permissions.map((p) => ({ ...p, status: !allOn })) }))
    );
  };

  const handleSave = async () => {
    if (!selectedStaff) return;
    setSaving(true);
    try {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const permList = permissions.flatMap((menuItem) => {
        const menuId = menus.find((m) => m.name === menuItem.menu)?.id;
        if (!menuId) return [];
        return menuItem.permissions
          .map((p) => {
            const permissionId = uuidRe.test(p.permissionId ?? "") ? p.permissionId
              : uuidRe.test(p.id) ? p.id : null;
            if (!permissionId) return null;
            return { menuId, permissionId, status: p.status, accountId: selectedStaff.accountId };
          })
          .filter(Boolean);
      }).filter(Boolean);
      await accountPermissionService.update(permList);
      toast.success("Permissions saved successfully!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? "Failed to save permissions");
    } finally { setSaving(false); }
  };

  const allOn = permissions.length > 0 && permissions.every((m) => m.permissions.every((p) => p.status));
  const activeCount = permissions.filter((m) => m.permissions.some((p) => p.status)).length;

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Users & Admin</div>
      <div className="mb-6">
        <h1 className="text-[28px] font-semibold tracking-tight text-[#111827]">User Permissions</h1>
        <p className="mt-1 max-w-2xl text-[13px] text-[#6B7280]">Manage individual staff permissions. Staff inherit permissions from their role automatically.</p>
      </div>

      <div className="mb-6">
        <label className="mb-2 block text-[12px] font-medium text-[#374151]">Select Staff Member</label>
        <select
          value={selectedStaff?.id ?? ""}
          onChange={async (e) => {
            const found = staffList.find((s) => s.id === e.target.value) || null;
            setSelectedStaff(found);
            setFullStaff(null);
            if (found) {
              try { setFullStaff(await staffService.getOne(found.id)); } catch {}
            }
          }}
          className="h-10 w-full max-w-sm rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]"
        >
          <option value="">-- Select a staff member --</option>
          {staffList.map((s) => (
            <option key={s.id} value={s.id}>
              {s.firstName} {s.lastName} — {s.designations?.map((d: any) => d.name).join(", ") || designations.find((d) => d.id === s.designationId)?.name || "No role"}
            </option>
          ))}
        </select>
      </div>

      {selectedStaff && (
        <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#F3F4F6] px-5 py-4">
            <div>
              <div className="text-[13px] font-semibold text-[#111827]">
                {selectedStaff.firstName} {selectedStaff.lastName}
              </div>
              <div className="text-[11px] text-[#6B7280] mt-0.5">
                Role: {((fullStaff ?? selectedStaff).designations?.map((d: any) => d.name) ?? [designations.find((d) => d.id === selectedStaff.designationId)?.name]).filter(Boolean).join(", ") || "None"}
                &nbsp;·&nbsp;{activeCount} of {permissions.length} menus have access
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button aria-busy={loading}
                onClick={toggleSelectAll}
                disabled={loading}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                {allOn ? "Deselect All" : "Select All"}
              </button>
              <button
                onClick={handleSave}
                disabled={saving || loading}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-[#353583] px-4 text-[12px] font-semibold text-white disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Permissions"}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#6B7280]">Loading permissions...</div>
          ) : hierarchy.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#6B7280]">No menus available.</div>
          ) : (
            <div className="divide-y divide-[#F3F4F6]">
              {hierarchy.map(({ group, submenus }) => {
                const isOpen = expanded[group] ?? true;
                const groupAllOn = submenus.every((s) => s.permissions.every((p) => p.status));
                const groupSomeOn = submenus.some((s) => s.permissions.some((p) => p.status));

                return (
                  <div key={group}>
                    {/* Group row */}
                    <div className="flex items-center justify-between bg-[#F9FAFB] px-5 py-3">
                      <button
                        onClick={() => toggleGroup(group)}
                        className="flex items-center gap-2 text-[12px] font-semibold text-[#111827]"
                      >
                        {isOpen
                          ? <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                          : <ChevronRight className="h-4 w-4 text-[#6B7280]" />}
                        {group}
                        <span className="ml-1 rounded-full bg-[#E5E7EB] px-2 py-0.5 text-[10px] font-medium text-[#6B7280]">
                          {submenus.length}
                        </span>
                      </button>
                      <button
                        onClick={() => toggleAllInGroup(group)}
                        className={`rounded-full border px-3 py-1 text-[10px] font-medium transition-colors ${
                          groupAllOn
                            ? "border-[#FCA5A5] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                            : groupSomeOn
                            ? "border-[#FCD34D] bg-white text-[#92400E] hover:bg-[#FFFBEB]"
                            : "border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        {groupAllOn ? "Remove All" : "Grant All"}
                      </button>
                    </div>

                    {isOpen && (
                      <div>
                        {/* Column headers */}
                        <div className="grid grid-cols-[1fr_repeat(4,72px)_72px] items-center border-b border-[#F3F4F6] bg-[#FAFAFB] px-5 py-2 text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                          <div className="pl-4">Menu</div>
                          {PERMISSION_TYPES.map((pt) => (
                            <div key={pt} className="text-center">{pt}</div>
                          ))}
                          <div className="text-center">All</div>
                        </div>

                        {submenus.map((menuItem) => {
                          const menuAllOn = menuItem.permissions.every((p) => p.status);
                          const label = MENU_LABELS[menuItem.menu] ?? MENU_LABELS[menuItem.menu.toLowerCase().trim()] ?? menuItem.menu;
                          const inherited = inheritedMap.get(menuItem.menu);
                          const hasInherited = inherited?.permissions.some((p) => p.status);

                          return (
                            <div
                              key={menuItem.menu}
                              className="grid grid-cols-[1fr_repeat(4,72px)_72px] items-center border-b border-[#F9FAFB] px-5 py-3 hover:bg-[#FAFAFA]"
                            >
                              <div className="flex items-center gap-2 pl-4 text-[12px] text-[#374151]">
                                <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#D1D5DB]" />
                                {label}
                                {hasInherited && (
                                  <span className="rounded-full bg-[#D1FAE5] px-1.5 py-0.5 text-[9px] font-medium text-[#065F46]">
                                    Inherited
                                  </span>
                                )}
                              </div>
                              {PERMISSION_TYPES.map((pt) => {
                                const perm = menuItem.permissions.find((p) => p.name === pt);
                                const isInherited = inherited?.permissions.find((p) => p.name === pt)?.status;
                                return (
                                  <div key={pt} className="flex flex-col items-center justify-center gap-0.5">
                                    <input
                                      type="checkbox"
                                      checked={perm?.status ?? false}
                                      onChange={(e) => setPermission(menuItem.menu, pt, e.target.checked)}
                                      className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[#4F46E5]"
                                    />
                                    {isInherited && (
                                      <span className="text-[9px] text-[#6B7280]">inherited</span>
                                    )}
                                  </div>
                                );
                              })}
                              <div className="flex justify-center">
                                <button
                                  onClick={() => toggleAllInMenu(menuItem.menu)}
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                                    menuAllOn
                                      ? "border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEF2F2]"
                                      : "border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6]"
                                  }`}
                                >
                                  {menuAllOn ? "None" : "All"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
