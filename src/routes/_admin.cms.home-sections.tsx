import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Loader2, Plus, Trash2, X, GripVertical, Eye, EyeOff, Pencil,
  BookOpen, Sparkles, Star, LayoutGrid, Building2, UserRound, Rows3, ListChecks, Filter, Percent,
} from "lucide-react";
import { homeSectionService, type HomeSection } from "@/services/home-section.service";
import { booksService } from "@/services/books.service";
import { api } from "@/lib/axios";

export const Route = createFileRoute("/_admin/cms/home-sections")({
  component: HomeSectionsPage,
});

const KNOWN_SECTION_TYPES = [
  "bestsellers", "new_releases", "staff_picks", "book_row",
  "category_scroller", "publisher_scroller", "author_section", "custom_book_row", "attribute_section", "discount_section",
];

const ATTRIBUTES = [
  { value: "board", label: "Board", endpoint: "/boards/active" },
  { value: "class", label: "Class", endpoint: "/school-classes/active" },
  { value: "author", label: "Author", endpoint: "/authors" },
  { value: "publisher", label: "Publisher", endpoint: "/publishers" },
  { value: "genre", label: "Genre", endpoint: "/genres/active" },
] as const;

type AttributeValue = "board" | "class" | "author" | "publisher" | "genre";

// ─── Preset templates ────────────────────────────────────────────────────────
const PRESETS = [
  {
    icon: Star,
    color: "#F59E0B",
    bg: "#FFFBEB",
    label: "Bestsellers",
    sectionType: "bestsellers",
    title: "Bestsellers this week",
    subTitle: "Most loved by readers",
    apiEndpoint: "/books/best-sellers?limit=10",
    config: '{ "limit": 10 }',
    description: "Top selling books row",
  },
  {
    icon: Sparkles,
    color: "#10B981",
    bg: "#ECFDF5",
    label: "New Releases",
    sectionType: "new_releases",
    title: "New Releases",
    subTitle: "Fresh off the press",
    apiEndpoint: "/books/new-releases?limit=10",
    config: '{ "limit": 10 }',
    description: "Latest arrivals book row",
  },
  {
    icon: BookOpen,
    color: "#3B82F6",
    bg: "#EFF6FF",
    label: "Staff Picks",
    sectionType: "staff_picks",
    title: "Staff Picks",
    subTitle: "Handpicked by our team",
    apiEndpoint: "/books/staff-picks?limit=12",
    config: '{ "limit": 12 }',
    description: "Curated book row by staff",
  },
  {
    icon: ListChecks,
    color: "#7C3AED",
    bg: "#F5F3FF",
    label: "Custom Book Row",
    sectionType: "custom_book_row",
    title: "Our Picks",
    subTitle: "Handpicked just for you",
    apiEndpoint: "",
    config: '{ "bookIds": [] }',
    description: "Manually pick books to display",
  },
  {
    icon: Rows3,
    color: "#8B5CF6",
    bg: "#F5F3FF",
    label: "Custom Book Row",
    sectionType: "book_row",
    title: "Featured Books",
    subTitle: "A curated selection",
    apiEndpoint: "/books/public?limit=10",
    config: '{ "limit": 10 }',
    description: "Any book row with custom endpoint",
  },
  {
    icon: LayoutGrid,
    color: "#EC4899",
    bg: "#FDF2F8",
    label: "Category Scroller",
    sectionType: "category_scroller",
    title: "Browse by Category",
    subTitle: "Explore",
    apiEndpoint: "",
    config: "",
    description: "Auto-scrolling genre strip",
  },
  {
    icon: Building2,
    color: "#0EA5E9",
    bg: "#F0F9FF",
    label: "Publisher Scroller",
    sectionType: "publisher_scroller",
    title: "Choose from leading publishers",
    subTitle: "Trusted names",
    apiEndpoint: "",
    config: "",
    description: "Auto-scrolling publisher strip",
  },
  {
    icon: UserRound,
    color: "#F97316",
    bg: "#FFF7ED",
    label: "Author Section",
    sectionType: "author_section",
    title: "Browse by Author",
    subTitle: "Meet the writers",
    apiEndpoint: "/authors/featured?limit=20",
    config: '{ "limit": 20 }',
    description: "Featured authors carousel",
  },
  {
    icon: Filter,
    color: "#6366F1",
    bg: "#EEF2FF",
    label: "Attribute Section",
    sectionType: "attribute_section",
    title: "Books by Attribute",
    subTitle: "Curated by category",
    apiEndpoint: "",
    config: '{ "attribute": "", "attributeValueId": "", "limit": 12 }',
    description: "Books filtered by board, class, author, publisher or genre",
  },
  {
    icon: Percent,
    color: "#DC2626",
    bg: "#FEF2F2",
    label: "Discount Section",
    sectionType: "discount_section",
    title: "Books on Discount",
    subTitle: "Great deals for you",
    apiEndpoint: "",
    config: '{ "discountPct": 0, "limit": 12 }',
    description: "Books filtered by a specific discount %",
  },
];

// ─── Page ────────────────────────────────────────────────────────────────────
function HomeSectionsPage() {
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HomeSection | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOverPreset, setDragOverPreset] = useState<string | null>(null);
  const sectionsRef = useRef<HomeSection[]>([]);

  const fetchSections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await homeSectionService.getAll({ limit: 100 });
      // Always sort by position so the admin list matches the storefront order
      const sorted = [...res.data.data].sort((a, b) => a.position - b.position);
      sectionsRef.current = sorted;
      setSections(sorted);
      setTotal(res.data.total);
    } catch {
      toast.error("Failed to load home sections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSections(); }, [fetchSections]);

  const handleToggle = async (section: HomeSection) => {
    try {
      const updated = await homeSectionService.toggle(section.id, !section.isActive);
      setSections((prev) => prev.map((s) => (s.id === section.id ? { ...s, ...updated } : s)));
    } catch {
      toast.error("Failed to update visibility.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this section?")) return;
    try {
      await homeSectionService.delete(id);
      setSections((prev) => prev.filter((s) => s.id !== id));
      setTotal((t) => t - 1);
    } catch {
      toast.error("Failed to delete section.");
    }
  };

  const handleSaved = (_section: HomeSection, isNew: boolean) => {
    // Refetch to get the authoritative position from the backend
    fetchSections();
    if (isNew) setTotal((t) => t + 1);
    setModalOpen(false);
    setEditing(null);
  };

  // Open modal pre-filled from a preset
  const openFromPreset = (preset: typeof PRESETS[0]) => {
    setEditing({
      id: "",
      sectionType: preset.sectionType,
      title: preset.title,
      subTitle: preset.subTitle,
      apiEndpoint: preset.apiEndpoint,
      isActive: true,
      config: preset.config ? JSON.parse(preset.config) : null,
      createdAt: "",
      updatedAt: "",
    } as any);
    setModalOpen(true);
  };

  // Drag from preset card → drop onto the active sections list
  const handlePresetDragStart = (e: React.DragEvent, preset: typeof PRESETS[0]) => {
    e.dataTransfer.setData("preset", preset.sectionType);
  };

  const handleSectionListDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverPreset(null);
    const presetType = e.dataTransfer.getData("preset");
    if (!presetType) return;
    const preset = PRESETS.find((p) => p.sectionType === presetType);
    if (!preset) return;
    openFromPreset(preset);
  };

  // Reorder within active sections list
  const handleDragStart = (id: string) => {
    setDragging(id);
    // snapshot current order at drag start so we can rollback on failure
    sectionsRef.current = sections;
  };
  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.stopPropagation(); // prevent outer onDragOver from firing for section rows
    if (!dragging || dragging === targetId) return;
    setSections((prev) => {
      const from = prev.findIndex((s) => s.id === dragging);
      const to = prev.findIndex((s) => s.id === targetId);
      if (from === -1 || to === -1) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      sectionsRef.current = next;
      return next;
    });
  };
  const handleDragEnd = async () => {
    setDragging(null);
    const ordered = sectionsRef.current;
    try {
      await homeSectionService.reorder(ordered.map((s) => s.id));
      toast.success("Section order saved.");
    } catch {
      toast.error("Failed to save order — reverting.");
      // Rollback to what the server last confirmed
      fetchSections();
    }
  };

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Content</div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Home Page Sections</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">{total} sections · drag to reorder</p>
        </div>
        <button
          onClick={() => { setEditing(null); setModalOpen(true); }}
          className="flex items-center gap-1.5 h-8 rounded-md bg-[#4F46E5] px-3 text-[12px] font-medium text-white hover:bg-[#4338CA]"
        >
          <Plus className="h-3.5 w-3.5" /> Add Custom
        </button>
      </div>

      {/* ── Preset Templates ── */}
      <div className="mt-6">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-3">
          Section Templates — drag onto the list below or click to add
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
          {PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <div
                key={preset.sectionType}
                draggable
                onDragStart={(e) => handlePresetDragStart(e, preset)}
                onClick={() => openFromPreset(preset)}
                className="group flex cursor-grab flex-col items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3 text-center transition-all hover:border-[#4F46E5] hover:shadow-sm active:cursor-grabbing active:opacity-70 select-none"
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-lg transition-transform group-hover:scale-110"
                  style={{ background: preset.bg }}
                >
                  <Icon className="h-4 w-4" style={{ color: preset.color }} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#111827] leading-tight">{preset.label}</p>
                  <p className="mt-0.5 text-[10px] text-[#9CA3AF] leading-tight">{preset.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Active Sections List ── */}
      <div
        className="mt-6"
        onDragOver={(e) => { e.preventDefault(); setDragOverPreset("list"); }}
        onDragLeave={() => setDragOverPreset(null)}
        onDrop={handleSectionListDrop}
      >
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-3">
          Active Layout — drag rows to reorder
        </p>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-[#6B7280]">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span className="text-[13px]">Loading…</span>
          </div>
        ) : (
          <div
            className={`space-y-2 min-h-[80px] rounded-xl transition-colors ${
              dragOverPreset === "list" ? "bg-[#EEF2FF] ring-2 ring-[#4F46E5] ring-dashed" : ""
            }`}
          >
            {sections.length === 0 && dragOverPreset !== "list" && (
              <div className="flex flex-col items-center justify-center py-16 text-[#9CA3AF] rounded-xl border-2 border-dashed border-[#E5E7EB]">
                <GripVertical className="h-6 w-6 mb-2 opacity-30" />
                <span className="text-[13px]">No sections yet.</span>
                <span className="text-[11px] mt-0.5">Drag a template here or click one above.</span>
              </div>
            )}
            {sections.map((section, index) => (
              <div
                key={section.id}
                draggable
                onDragStart={() => handleDragStart(section.id)}
                onDragOver={(e) => handleDragOver(e, section.id)}
                onDragEnd={handleDragEnd}
                className={`flex items-center gap-3 rounded-lg border bg-white px-4 py-3 transition-shadow ${
                  dragging === section.id ? "opacity-50 shadow-lg" : "border-[#E5E7EB]"
                }`}
              >
                <GripVertical className="h-4 w-4 text-[#9CA3AF] cursor-grab shrink-0" />
                <span className="w-5 text-center text-[11px] font-semibold text-[#9CA3AF]">{index + 1}</span>

                {/* Icon from preset */}
                {(() => {
                  const preset = PRESETS.find((p) => p.sectionType === section.sectionType);
                  if (!preset) return null;
                  const Icon = preset.icon;
                  return (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md" style={{ background: preset.bg }}>
                      <Icon className="h-3.5 w-3.5" style={{ color: preset.color }} />
                    </div>
                  );
                })()}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#111827] truncate">{section.title}</span>
                    <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-medium text-[#6B7280] shrink-0">
                      {section.sectionType}
                    </span>
                    {!KNOWN_SECTION_TYPES.includes(section.sectionType) && (
                      <span className="rounded-full bg-[#FEF9C3] border border-[#FDE047] px-2 py-0.5 text-[10px] font-medium text-[#854D0E] shrink-0">
                        ⚠ not supported yet
                      </span>
                    )}
                  </div>
                  {section.subTitle && (
                    <p className="text-[11px] text-[#9CA3AF] truncate mt-0.5">{section.subTitle}</p>
                  )}
                  {section.apiEndpoint && (
                    <p className="text-[10px] text-[#6B7280] font-mono truncate mt-0.5">{section.apiEndpoint}</p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleToggle(section)}
                    title={section.isActive ? "Hide section" : "Show section"}
                    className={`rounded-md p-1.5 transition-colors ${
                      section.isActive ? "text-[#10B981] hover:bg-[#ECFDF5]" : "text-[#9CA3AF] hover:bg-[#F3F4F6]"
                    }`}
                  >
                    {section.isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button aria-label="Edit"
                    onClick={() => { setEditing(section); setModalOpen(true); }}
                    className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button aria-label="Delete"
                    onClick={() => handleDelete(section.id)}
                    className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <SectionModal
          section={editing}
          onClose={() => { setModalOpen(false); setEditing(null); }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function SectionModal({
  section,
  onClose,
  onSaved,
}: {
  section: HomeSection | null;
  onClose: () => void;
  onSaved: (s: HomeSection, isNew: boolean) => void;
}) {
  const isNew = !section || section.id === "";
  const [form, setForm] = useState({
    sectionType: section?.sectionType ?? "",
    title: section?.title ?? "",
    subTitle: section?.subTitle ?? "",
    apiEndpoint: section?.apiEndpoint ?? "",
    isActive: section?.isActive ?? true,
    config: section?.config ? JSON.stringify(section.config, null, 2) : "",
  });
  const [saving, setSaving] = useState(false);

  // ── Attribute section state ──────────────────────────────────────────────
  // ── Attribute section state ──────────────────────────────────────────────
  const [attrAttribute, setAttrAttribute] = useState<AttributeValue>(
    (section?.config?.attribute as AttributeValue) ?? "board"
  );
  const [attrValueId, setAttrValueId] = useState<string>(section?.config?.attributeValueId ?? "");
  const [attrValueName, setAttrValueName] = useState<string>("");
  const [attrLimit, setAttrLimit] = useState<number>(section?.config?.limit ?? 12);
  const [attrValues, setAttrValues] = useState<{ id: string; name: string }[]>([]);
  const [attrValuesLoading, setAttrValuesLoading] = useState(false);
  const [attrLoadingMore, setAttrLoadingMore] = useState(false);
  const [attrHasMore, setAttrHasMore] = useState(false);
  const [attrSearch, setAttrSearch] = useState("");
  const attrListRef = useRef<HTMLDivElement>(null);
  const attrPageRef = useRef(1);
  const attrSearchRef = useRef("");
  const attrLoadingMoreRef = useRef(false);
  const attrHasMoreRef = useRef(false);

  const fetchAttrValues = useCallback(async (attribute: AttributeValue, search: string, page: number, append: boolean) => {
    const found = ATTRIBUTES.find((a) => a.value === attribute);
    if (!found) return;
    if (page === 1) setAttrValuesLoading(true);
    else { attrLoadingMoreRef.current = true; setAttrLoadingMore(true); }
    try {
      const r: any = await api.get(found.endpoint, { params: { limit: 20, page, search: search.trim() || undefined } });
      // Plain array (boards/active, school-classes/active, genres/active)
      // OR { success, data: { data: [...], total } } (authors, publishers)
      const payload = r.data;
      const raw: any[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data?.data)
          ? payload.data.data
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
      const total: number | undefined = payload?.data?.total ?? payload?.total;
      const items: { id: string; name: string }[] = raw.map((i: any) => ({ id: i.id, name: i.name }));
      setAttrValues((prev) => append ? [...prev, ...items] : items);
      const hasMore = total !== undefined ? page * 20 < total : false;
      setAttrHasMore(hasMore);
      attrHasMoreRef.current = hasMore;
      attrPageRef.current = page;
    } catch {
      if (!append) setAttrValues([]);
    } finally {
      setAttrValuesLoading(false);
      attrLoadingMoreRef.current = false;
      setAttrLoadingMore(false);
    }
  }, []);

  // Reset + fetch when attribute type changes (preserve selection on initial open)
  const prevAttrAttribute = useRef<AttributeValue | null>(null);
  useEffect(() => {
    if (form.sectionType !== "attribute_section") return;
    const isTypeChange = prevAttrAttribute.current !== null && prevAttrAttribute.current !== attrAttribute;
    prevAttrAttribute.current = attrAttribute;
    if (isTypeChange) { setAttrValueId(""); setAttrValueName(""); setAttrSearch(""); }
    attrPageRef.current = 1;
    attrHasMoreRef.current = false;
    setAttrValues([]);
    fetchAttrValues(attrAttribute, "", 1, false);
  }, [attrAttribute, form.sectionType, fetchAttrValues]);

  // Debounced search
  useEffect(() => {
    if (form.sectionType !== "attribute_section") return;
    attrSearchRef.current = attrSearch;
    const t = setTimeout(() => {
      attrPageRef.current = 1;
      fetchAttrValues(attrAttribute, attrSearch, 1, false);
    }, 300);
    return () => clearTimeout(t);
  }, [attrSearch, attrAttribute, form.sectionType, fetchAttrValues]);

  // Infinite scroll
  useEffect(() => {
    const el = attrListRef.current;
    if (!el) return;
    const onScroll = () => {
      if (attrLoadingMoreRef.current || !attrHasMoreRef.current) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40)
        fetchAttrValues(attrAttribute, attrSearchRef.current, attrPageRef.current + 1, true);
    };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [attrAttribute, fetchAttrValues]);

  // Resolve name for existing attributeValueId once list loads
  useEffect(() => {
    if (!attrValueId || !attrValues.length) return;
    const found = attrValues.find((v) => v.id === attrValueId);
    if (found) setAttrValueName(found.name);
  }, [attrValues, attrValueId]);

  // ── Pinned books state (for attribute_section) ───────────────────────────
  const [pinnedBooks, setPinnedBooks] = useState<any[]>([]);
  const [attrAllBooks, setAttrAllBooks] = useState<any[]>([]);
  const [attrAllBooksLoading, setAttrAllBooksLoading] = useState(false);
  const [attrAllBooksLoadingMore, setAttrAllBooksLoadingMore] = useState(false);
  const [attrAllBooksHasMore, setAttrAllBooksHasMore] = useState(false);
  const [attrBookSearch, setAttrBookSearch] = useState("");
  const attrAllBooksPageRef = useRef(1);
  const attrAllBooksLoadingMoreRef = useRef(false);
  const attrAllBooksHasMoreRef = useRef(false);
  const attrAllBooksListRef = useRef<HTMLDivElement>(null);
  const attrBookSearchRef = useRef("");
  const PINNED_MAX = 6;
  const ATTR_BOOKS_LIMIT = 20;

  const colMap: Record<string, string> = {
    board: "boardId", class: "classId", author: "authorId", publisher: "publisherId", genre: "genreId",
  };

  const fetchAttrAllBooks = useCallback(async (valueId: string, attribute: AttributeValue, search: string, page: number, append: boolean) => {
    if (!valueId) return;
    if (page === 1) setAttrAllBooksLoading(true);
    else { attrAllBooksLoadingMoreRef.current = true; setAttrAllBooksLoadingMore(true); }
    try {
      const r: any = await api.get("/books/public", {
        params: { [colMap[attribute]]: valueId, limit: ATTR_BOOKS_LIMIT, page, status: "ACTIVE", search: search.trim() || undefined },
      });
      const items: any[] = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      const total: number = r.data?.data?.total ?? r.data?.total ?? 0;
      setAttrAllBooks((prev) => append ? [...prev, ...items] : items);
      const hasMore = total > page * ATTR_BOOKS_LIMIT;
      setAttrAllBooksHasMore(hasMore);
      attrAllBooksHasMoreRef.current = hasMore;
      attrAllBooksPageRef.current = page;
    } catch {
      if (!append) setAttrAllBooks([]);
    } finally {
      setAttrAllBooksLoading(false);
      attrAllBooksLoadingMoreRef.current = false;
      setAttrAllBooksLoadingMore(false);
    }
  }, []);

  // Load books when attrValueId changes
  useEffect(() => {
    if (form.sectionType !== "attribute_section" || !attrValueId) {
      setAttrAllBooks([]);
      setAttrAllBooksHasMore(false);
      attrAllBooksHasMoreRef.current = false;
      return;
    }
    attrAllBooksPageRef.current = 1;
    attrBookSearchRef.current = "";
    fetchAttrAllBooks(attrValueId, attrAttribute, "", 1, false);
  }, [attrValueId, attrAttribute, form.sectionType, fetchAttrAllBooks]);

  // Debounced search for books
  useEffect(() => {
    if (form.sectionType !== "attribute_section" || !attrValueId) return;
    attrBookSearchRef.current = attrBookSearch;
    const t = setTimeout(() => {
      attrAllBooksPageRef.current = 1;
      fetchAttrAllBooks(attrValueId, attrAttribute, attrBookSearch, 1, false);
    }, 300);
    return () => clearTimeout(t);
  }, [attrBookSearch, attrValueId, attrAttribute, form.sectionType, fetchAttrAllBooks]);

  // Infinite scroll for books list
  useEffect(() => {
    const el = attrAllBooksListRef.current;
    if (!el) return;
    const onScroll = () => {
      if (attrAllBooksLoadingMoreRef.current || !attrAllBooksHasMoreRef.current) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40)
        fetchAttrAllBooks(attrValueId, attrAttribute, attrBookSearchRef.current, attrAllBooksPageRef.current + 1, true);
    };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [attrValueId, attrAttribute, fetchAttrAllBooks]);

  // When editing an existing section, restore pinned books from config
  useEffect(() => {
    if (!section?.id || section.sectionType !== "attribute_section") return;
    const ids: string[] = section.config?.pinnedBookIds ?? [];
    if (!ids.length) return;
    Promise.all(ids.map((id) => booksService.findOne(id).catch(() => null)))
      .then((books) => setPinnedBooks(books.filter(Boolean)));
  }, [section?.id]);

  const addPinnedBook = (book: any) => {
    setPinnedBooks((prev) =>
      prev.find((b) => b.id === book.id) || prev.length >= PINNED_MAX ? prev : [...prev, book]
    );
  };
  const removePinnedBook = (id: string) => setPinnedBooks((prev) => prev.filter((b) => b.id !== id));
  const movePinnedBook = (from: number, to: number) => {
    setPinnedBooks((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const filteredAttrBooks = attrAllBooks;

  // ── Book picker state (for custom_book_row) ──────────────────────────────
  const [bookSearch, setBookSearch] = useState("");
  const [bookResults, setBookResults] = useState<any[]>([]);
  const [bookSearching, setBookSearching] = useState(false);
  const [bookPage, setBookPage] = useState(1);
  const [bookHasMore, setBookHasMore] = useState(false);
  const [bookLoadingMore, setBookLoadingMore] = useState(false);
  const bookSearchRef = useRef("");
  const bookListRef = useRef<HTMLDivElement>(null);
  const [pickedBooks, setPickedBooks] = useState<any[]>([]);

  // Load existing picked books when editing a custom_book_row
  useEffect(() => {
    if (!section?.id || section.sectionType !== "custom_book_row") return;
    const ids: string[] = section.config?.bookIds ?? [];
    if (!ids.length) return;
    Promise.all(ids.map((id) => booksService.findOne(id).catch(() => null)))
      .then((books) => setPickedBooks(books.filter(Boolean)));
  }, [section?.id]);

  const BOOK_LIMIT = 20;

  const fetchBooks = useCallback(async (q: string, page: number, append: boolean) => {
    if (!q.trim()) { setBookResults([]); setBookHasMore(false); return; }
    page === 1 ? setBookSearching(true) : setBookLoadingMore(true);
    try {
      const res = await booksService.getAll({ search: q, limit: BOOK_LIMIT, page, status: "ACTIVE" });
      const items = res.data ?? [];
      const total = res.total ?? 0;
      setBookResults((prev) => append ? [...prev, ...items] : items);
      setBookHasMore(page * BOOK_LIMIT < total);
      setBookPage(page);
    } catch {
      if (!append) setBookResults([]);
    } finally {
      setBookSearching(false);
      setBookLoadingMore(false);
    }
  }, []);

  // Debounced search — reset to page 1 on new query
  useEffect(() => {
    bookSearchRef.current = bookSearch;
    const t = setTimeout(() => {
      setBookPage(1);
      setBookHasMore(false);
      fetchBooks(bookSearch, 1, false);
    }, 350);
    return () => clearTimeout(t);
  }, [bookSearch, fetchBooks]);

  // Infinite scroll inside the results dropdown
  useEffect(() => {
    const el = bookListRef.current;
    if (!el) return;
    const onScroll = () => {
      if (bookLoadingMore || !bookHasMore) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
        fetchBooks(bookSearchRef.current, bookPage + 1, true);
      }
    };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [bookHasMore, bookLoadingMore, bookPage, fetchBooks]);

  const addBook = (book: any) => {
    setPickedBooks((prev) => prev.find((b) => b.id === book.id) ? prev : [...prev, book]);
  };
  const removeBook = (id: string) => setPickedBooks((prev) => prev.filter((b) => b.id !== id));
  const moveBook = (from: number, to: number) => {
    setPickedBooks((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const set = (key: string, value: any) => setForm((f) => ({ ...f, [key]: value }));

  const applyPreset = (presetType: string) => {
    const preset = PRESETS.find((p) => p.sectionType === presetType);
    if (!preset) return;
    setForm({
      sectionType: preset.sectionType,
      title: preset.title,
      subTitle: preset.subTitle,
      apiEndpoint: preset.apiEndpoint,
      isActive: true,
      config: preset.config,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sectionType.trim() || !form.title.trim()) {
      toast.error("Section type and title are required.");
      return;
    }
    let config: Record<string, any> | null = null;
    if (form.sectionType === "custom_book_row") {
      config = { bookIds: pickedBooks.map((b) => b.id) };
    } else if (form.sectionType === "attribute_section") {
      if (!attrAttribute || !attrValueId) {
        toast.error("Please select an attribute and a value.");
        return;
      }
      config = { attribute: attrAttribute, attributeValueId: attrValueId, limit: attrLimit, pinnedBookIds: pinnedBooks.map((b) => b.id) };
    } else if (form.sectionType === "discount_section") {
      if (!discountPct) {
        toast.error("Please select a discount percentage.");
        return;
      }
      config = { discountPct, limit: discountLimit };
    } else if (form.config.trim()) {
      try { config = JSON.parse(form.config); }
      catch { toast.error("Config must be valid JSON."); return; }
    }
    setSaving(true);
    try {
      const payload: any = {
        sectionType: form.sectionType.trim(),
        title: form.title.trim(),
        subTitle: form.subTitle.trim() || null,
        isActive: form.isActive,
        config,
      };
      if (form.sectionType !== "custom_book_row" && form.sectionType !== "attribute_section" && form.sectionType !== "discount_section") {
        payload.apiEndpoint = form.apiEndpoint.trim() || null;
      }
      const saved = isNew
        ? await homeSectionService.create(payload)
        : await homeSectionService.update(section!.id, payload);
      if (form.sectionType === "custom_book_row") {
        const withEndpoint = await homeSectionService.update(saved.id, {
          apiEndpoint: `/home-sections/${saved.id}/books`,
        });
        onSaved(withEndpoint, isNew);
      } else if (form.sectionType === "attribute_section") {
        const withEndpoint = await homeSectionService.update(saved.id, {
          apiEndpoint: `/home-sections/${saved.id}/attribute-books`,
        });
        onSaved(withEndpoint, isNew);
      } else if (form.sectionType === "discount_section") {
        const withEndpoint = await homeSectionService.update(saved.id, {
          apiEndpoint: `/books/by-discount?discount=${discountPct}&limit=${discountLimit}`,
        });
        onSaved(withEndpoint, isNew);
      } else {
        onSaved(saved, isNew);
      }
    } catch {
      toast.error("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── Discount section state ──────────────────────────────────────────────
  const [discountPct, setDiscountPct] = useState<number>(section?.config?.discountPct ?? 0);
  const [discountLimit, setDiscountLimit] = useState<number>(section?.config?.limit ?? 12);
  const [availableDiscounts, setAvailableDiscounts] = useState<number[]>([]);
  const [discountsLoading, setDiscountsLoading] = useState(false);

  useEffect(() => {
    if (form.sectionType !== "discount_section") return;
    setDiscountsLoading(true);
    api.get("/books/discounts")
      .then((r: any) => {
        const list: number[] = r.data?.data ?? r.data ?? [];
        setAvailableDiscounts(list);
        if (!discountPct && list.length) setDiscountPct(list[0]);
      })
      .catch(() => {})
      .finally(() => setDiscountsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.sectionType]);

  const matchedPreset = PRESETS.find((p) => p.sectionType === form.sectionType);
  const isCustom = form.sectionType === "custom_book_row";
  const isAttribute = form.sectionType === "attribute_section";
  const isDiscount = form.sectionType === "discount_section";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" onClick={onClose}>
      <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div className="flex items-center gap-2">
            {matchedPreset && (() => {
              const Icon = matchedPreset.icon;
              return (
                <div className="flex h-7 w-7 items-center justify-center rounded-md" style={{ background: matchedPreset.bg }}>
                  <Icon className="h-3.5 w-3.5" style={{ color: matchedPreset.color }} />
                </div>
              );
            })()}
            <h2 className="text-[15px] font-semibold">{isNew ? "Add Section" : "Edit Section"}</h2>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">

          {isNew && (
            <Field label="Quick fill from template">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {PRESETS.map((p) => {
                  const Icon = p.icon;
                  const active = form.sectionType === p.sectionType;
                  return (
                    <button
                      key={p.sectionType}
                      type="button"
                      onClick={() => applyPreset(p.sectionType)}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition-all ${
                        active ? "border-[#4F46E5] bg-[#EEF2FF]" : "border-[#E5E7EB] hover:border-[#4F46E5] hover:bg-[#F9FAFB]"
                      }`}
                    >
                      <div className="flex h-6 w-6 items-center justify-center rounded-md" style={{ background: p.bg }}>
                        <Icon className="h-3 w-3" style={{ color: p.color }} />
                      </div>
                      <span className="text-[9px] font-medium text-[#374151] leading-tight">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Section Type *" hint='e.g. "bestsellers", "hero_banner"'>
              <input
                value={form.sectionType}
                onChange={(e) => set("sectionType", e.target.value)}
                placeholder="bestsellers"
                className={inputCls}
              />
              {form.sectionType.trim() && !KNOWN_SECTION_TYPES.includes(form.sectionType.trim()) && (
                <div className="mt-1.5 flex items-start gap-1.5 rounded-md bg-[#FEF9C3] border border-[#FDE047] px-3 py-2">
                  <span className="text-[#854D0E] text-[11px] leading-snug">
                    ⚠️ <strong>"{form.sectionType.trim()}"</strong> is not a known section type.
                  </span>
                </div>
              )}
            </Field>

            <Field label="Title *">
              <input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Our Picks" className={inputCls} />
            </Field>

            <Field label="Sub Title">
              <input value={form.subTitle} onChange={(e) => set("subTitle", e.target.value)} placeholder="Handpicked just for you" className={inputCls} />
            </Field>
          </div>

          {/* Custom book row — book picker */}
          {isCustom && (
            <Field label={`Pick Books (${pickedBooks.length} selected)`} hint="Search and add books. Drag rows to reorder.">
              <input
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Search by title or author…"
                className={inputCls}
              />
              {/* Search results */}
              {bookSearching && <p className="mt-1 text-[11px] text-[#9CA3AF]">Searching…</p>}
              {!bookSearching && bookResults.length > 0 && (
                <div ref={bookListRef} className="mt-1 max-h-52 overflow-y-auto rounded-md border border-[#E5E7EB] bg-white">
                  {bookResults.map((b) => {
                    const already = pickedBooks.some((p) => p.id === b.id);
                    const outOfStock = b.quantity === 0;
                    const blocked = already || outOfStock;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => addBook(b)}
                        disabled={blocked}
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] transition hover:bg-[#F9FAFB] ${
                          blocked ? "opacity-40 cursor-not-allowed" : ""
                        }`}
                      >
                        {b.coverImage && <img src={b.coverImage} className="h-8 w-6 rounded object-cover shrink-0" />}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{b.title}</p>
                          <p className="truncate text-[10px] text-[#9CA3AF]">{b.author?.name ?? ""}</p>
                        </div>
                        {already
                          ? <span className="ml-auto text-[10px] text-[#10B981]">Added</span>
                          : outOfStock
                            ? <span className="ml-auto text-[10px] text-[#EF4444]">Out of stock</span>
                            : <span className="ml-auto text-[10px] text-[#4F46E5]">+ Add</span>}
                      </button>
                    );
                  })}
                  {bookLoadingMore && (
                    <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-[#9CA3AF]">
                      <Loader2 className="h-3 w-3 animate-spin" /> Loading more…
                    </div>
                  )}
                  {!bookLoadingMore && !bookHasMore && bookResults.length > 0 && (
                    <div className="py-1.5 text-center text-[10px] text-[#D1D5DB]">All results shown</div>
                  )}
                </div>
              )}
              {/* Picked list */}
              {pickedBooks.length > 0 && (
                <div className="mt-2 space-y-1">
                  {pickedBooks.map((b, idx) => (
                    <div key={b.id} className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1.5">
                      <span className="w-4 text-center text-[10px] text-[#9CA3AF] shrink-0">{idx + 1}</span>
                      {b.coverImage && <img src={b.coverImage} className="h-7 w-5 rounded object-cover shrink-0" />}
                      <span className="flex-1 truncate text-[12px] font-medium">{b.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" disabled={idx === 0} onClick={() => moveBook(idx, idx - 1)}
                          className="rounded px-1 text-[11px] text-[#9CA3AF] hover:text-[#374151] disabled:opacity-30">↑</button>
                        <button type="button" disabled={idx === pickedBooks.length - 1} onClick={() => moveBook(idx, idx + 1)}
                          className="rounded px-1 text-[11px] text-[#9CA3AF] hover:text-[#374151] disabled:opacity-30">↓</button>
                        <button aria-label="Remove item" type="button" onClick={() => removeBook(b.id)}
                          className="rounded p-0.5 text-[#9CA3AF] hover:text-[#EF4444]"><X className="h-3 w-3" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Field>
          )}

          {/* Attribute section — 3-step flow */}
          {isAttribute && (
            <div className="space-y-4">

              {/* Step 1 — Attribute type */}
              <div className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-2">Step 1 — Choose Attribute</p>
                <div className="flex flex-wrap gap-2">
                  {ATTRIBUTES.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => setAttrAttribute(a.value as AttributeValue)}
                      className={`h-8 rounded-md border px-3 text-[12px] font-medium transition ${
                        attrAttribute === a.value
                          ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]"
                          : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#4F46E5]"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2 — Attribute value */}
              <div className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-2">
                  Step 2 — Select {ATTRIBUTES.find((a) => a.value === attrAttribute)?.label}
                  {attrValueId && attrValueName && (
                    <span className="ml-2 normal-case font-normal text-[#4F46E5]">✓ {attrValueName}</span>
                  )}
                </p>
                <input
                  value={attrSearch}
                  onChange={(e) => setAttrSearch(e.target.value)}
                  placeholder={`Search ${attrAttribute}…`}
                  className={inputCls}
                />
                <div ref={attrListRef} className="mt-1 max-h-40 overflow-y-auto rounded-md border border-[#E5E7EB] bg-white">
                  {attrValuesLoading && (
                    <div className="flex items-center justify-center gap-1.5 py-3 text-[11px] text-[#9CA3AF]">
                      <Loader2 className="h-3 w-3 animate-spin" /> Loading…
                    </div>
                  )}
                  {!attrValuesLoading && attrValues.length === 0 && (
                    <div className="py-3 text-center text-[11px] text-[#9CA3AF]">No results</div>
                  )}
                  {attrValues.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => { setAttrValueId(v.id); setAttrValueName(v.name); }}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] transition hover:bg-[#F9FAFB] ${
                        attrValueId === v.id ? "bg-[#EEF2FF] font-medium text-[#4F46E5]" : ""
                      }`}
                    >
                      {v.name}
                      {attrValueId === v.id && <span className="ml-auto text-[10px] text-[#4F46E5]">✓</span>}
                    </button>
                  ))}
                  {attrLoadingMore && (
                    <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-[#9CA3AF]">
                      <Loader2 className="h-3 w-3 animate-spin" /> Loading more…
                    </div>
                  )}
                </div>
              </div>

              {/* Step 3 — Featured books (only after value is selected) */}
              {attrValueId && (
                <div className="rounded-lg border border-[#E5E7EB] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
                    Step 3 — Pin Featured Books
                    <span className="ml-2 normal-case font-normal text-[#9CA3AF]">
                      {pinnedBooks.length}/{PINNED_MAX} selected · shown first on homepage
                    </span>
                  </p>
                  <p className="text-[10px] text-[#9CA3AF] mb-2">Select up to {PINNED_MAX} books from <strong>{attrValueName}</strong> to feature at the top. Others appear on "Show more".</p>

                  {/* Search within the filtered books */}
                  <input
                    value={attrBookSearch}
                    onChange={(e) => setAttrBookSearch(e.target.value)}
                    placeholder={`Search books in ${attrValueName}…`}
                    className={`${inputCls} mb-2`}
                  />

                  {attrAllBooksLoading ? (
                    <div className="flex items-center gap-1.5 py-4 justify-center text-[11px] text-[#9CA3AF]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading books for {attrValueName}…
                    </div>
                  ) : attrAllBooks.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-[#9CA3AF]">No books found for this selection.</div>
                  ) : (
                    <div ref={attrAllBooksListRef} className="max-h-52 overflow-y-auto rounded-md border border-[#E5E7EB] bg-white">
                      {filteredAttrBooks.length === 0 && (
                        <div className="py-3 text-center text-[11px] text-[#9CA3AF]">No matching books</div>
                      )}
                      {filteredAttrBooks.map((b) => {
                        const already = pinnedBooks.some((p) => p.id === b.id);
                        const full = !already && pinnedBooks.length >= PINNED_MAX;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => already ? removePinnedBook(b.id) : addPinnedBook(b)}
                            disabled={full}
                            className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] transition ${
                              already ? "bg-[#F0FDF4]" : "hover:bg-[#F9FAFB]"
                            } ${full ? "opacity-40 cursor-not-allowed" : ""}`}
                          >
                            {b.coverImage
                              ? <img src={b.coverImage} className="h-9 w-6 rounded object-cover shrink-0" />
                              : <div className="h-9 w-6 rounded bg-[#F3F4F6] shrink-0" />}
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-[#111827]">{b.title}</p>
                              <p className="truncate text-[10px] text-[#9CA3AF]">{b.author?.name ?? ""}</p>
                            </div>
                            {already ? (
                              <span className="ml-auto shrink-0 flex items-center gap-1 text-[10px] font-medium text-[#10B981]">
                                ✓ Pinned
                              </span>
                            ) : full ? (
                              <span className="ml-auto shrink-0 text-[10px] text-[#9CA3AF]">Max {PINNED_MAX}</span>
                            ) : (
                              <span className="ml-auto shrink-0 text-[10px] font-medium text-[#4F46E5]">+ Pin</span>
                            )}
                          </button>
                        );
                      })}
                      {attrAllBooksLoadingMore && (
                        <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-[#9CA3AF]">
                          <Loader2 className="h-3 w-3 animate-spin" /> Loading more…
                        </div>
                      )}
                      {!attrAllBooksLoadingMore && !attrAllBooksHasMore && filteredAttrBooks.length > 0 && (
                        <div className="py-1.5 text-center text-[10px] text-[#D1D5DB]">All books shown</div>
                      )}
                    </div>
                  )}

                  {/* Pinned order */}
                  {pinnedBooks.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[10px] font-semibold text-[#374151] mb-1.5">Pinned order — drag ↑↓ to reorder:</p>
                      <div className="space-y-1">
                        {pinnedBooks.map((b, idx) => (
                          <div key={b.id} className="flex items-center gap-2 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-1.5">
                            <span className="w-5 text-center text-[10px] font-bold text-[#166534] shrink-0">{idx + 1}</span>
                            {b.coverImage
                              ? <img src={b.coverImage} className="h-7 w-5 rounded object-cover shrink-0" />
                              : <div className="h-7 w-5 rounded bg-[#D1FAE5] shrink-0" />}
                            <span className="flex-1 truncate text-[12px] font-medium text-[#166534]">{b.title}</span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button type="button" disabled={idx === 0} onClick={() => movePinnedBook(idx, idx - 1)}
                                className="rounded px-1.5 py-0.5 text-[11px] text-[#9CA3AF] hover:text-[#374151] disabled:opacity-30">↑</button>
                              <button type="button" disabled={idx === pinnedBooks.length - 1} onClick={() => movePinnedBook(idx, idx + 1)}
                                className="rounded px-1.5 py-0.5 text-[11px] text-[#9CA3AF] hover:text-[#374151] disabled:opacity-30">↓</button>
                              <button aria-label="Remove item" type="button" onClick={() => removePinnedBook(b.id)}
                                className="rounded p-0.5 text-[#9CA3AF] hover:text-[#EF4444]"><X className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Limit */}
                  <div className="mt-3 flex items-center gap-3">
                    <label className="text-[11px] font-medium text-[#374151] shrink-0">Total books to load:</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={attrLimit}
                      onChange={(e) => setAttrLimit(Math.max(1, Number(e.target.value)))}
                      className="h-8 w-20 rounded-md border border-[#E5E7EB] px-2 text-[13px] outline-none focus:border-[#4F46E5]"
                    />
                    <span className="text-[10px] text-[#9CA3AF]">books max on homepage</span>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* Discount section — discount picker + limit */}
          {isDiscount && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Discount % *" hint={discountsLoading ? "Loading available discounts…" : "Select a discount from your books"}>
                  {discountsLoading ? (
                    <div className="flex items-center gap-1.5 h-9 text-[12px] text-[#9CA3AF]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
                    </div>
                  ) : availableDiscounts.length === 0 ? (
                    <p className="text-[12px] text-[#EF4444]">No discounted books found. Add discountPrice to books first.</p>
                  ) : (
                    <select
                      value={discountPct}
                      onChange={(e) => setDiscountPct(Number(e.target.value))}
                      className={inputCls}
                    >
                      {availableDiscounts.map((pct) => (
                        <option key={pct} value={pct}>{pct}% off</option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Display Limit" hint="Max books shown on homepage">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={discountLimit}
                    onChange={(e) => setDiscountLimit(Math.max(1, Number(e.target.value)))}
                    className={inputCls}
                  />
                </Field>
              </div>
              {discountPct > 0 && (
                <div className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[11px] text-[#991B1B]">
                  🏷️ Will show up to <strong>{discountLimit}</strong> books with approximately <strong>{discountPct}% off</strong>
                </div>
              )}
            </div>
          )}

          {/* API endpoint + config side by side */}
          {!isCustom && !isAttribute && !isDiscount && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="API Endpoint" hint="Backend endpoint for this section's data">
                <input
                  value={form.apiEndpoint}
                  onChange={(e) => set("apiEndpoint", e.target.value)}
                  placeholder="/books/public?filter=bestsellers&limit=10"
                  className={`${inputCls} font-mono text-[12px]`}
                />
              </Field>
              <Field label="Extra Config (JSON)" hint='Optional e.g. { "limit": 10 }'>
                <textarea
                  value={form.config}
                  onChange={(e) => set("config", e.target.value)}
                  rows={1}
                  placeholder='{ "limit": 10 }'
                  className={`${inputCls} h-9 font-mono text-[11px] resize-none py-2`}
                />
              </Field>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input type="checkbox" id="isActive" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)}
              className="h-4 w-4 rounded border-[#E5E7EB] accent-[#4F46E5]" />
            <label htmlFor="isActive" className="text-[13px] text-[#374151]">Visible on homepage</label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-8 rounded-md border border-[#E5E7EB] px-4 text-[12px] text-[#374151] hover:bg-[#F3F4F6]">Cancel</button>
            <button aria-busy={saving} type="submit" disabled={saving}
              className="h-8 rounded-md bg-[#4F46E5] px-4 text-[12px] font-medium text-white disabled:opacity-50 hover:bg-[#4338CA]">
              {saving ? "Saving…" : isNew ? "Add Section" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const inputCls = "h-9 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-[13px] outline-none focus:border-[#4F46E5]";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[11px] font-medium text-[#374151] mb-1 block">{label}</label>
      {children}
      {hint && <p className="mt-0.5 text-[10px] text-[#9CA3AF]">{hint}</p>}
    </div>
  );
}
