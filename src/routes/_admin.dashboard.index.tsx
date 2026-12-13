import { DashboardReadMore } from "@/components/admin/DashboardReadMore";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import {
  Area,
  AreaChart,
  Line,
  LineChart,
  Label,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  Bar,
  BarChart,
  XAxis,
  YAxis,
  Cell,
  Pie,
  PieChart,
} from "recharts";
import {
  RefreshCw,
  Search,
  BookOpen,
  Package,
  ShoppingBag,
  Wallet,
  AlertTriangle,
  Download,
  FileText,
  FileSpreadsheet,
  X,
} from "lucide-react";
import { dashboardService } from "@/services/dashboard.service";
import { useState } from "react";
import {
  DashboardDateFilter,
  defaultDashboardDate,
  type DashboardDateState,
} from "@/components/ui/dashboard-date-filter";

function currency(v: number) {
  return (
    "Rs. " +
    Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

export const Route = createFileRoute("/_admin/dashboard/")({
  component: DashboardPage,
});

const statusColors: Record<string, string> = {
  PENDING: "#F59E0B",
  CONFIRMED: "#8B5CF6",
  PROCESSING: "#0EA5E9",
  PACKED: "#6366F1",
  SHIPPED: "#0EA5E9",
  DELIVERED: "#10B981",
  CANCELLED: "#6B7280",
  REFUNDED: "#EF4444",
  RETURN_REQUESTED: "#F97316",
  RETURN_APPROVED: "#F59E0B",
  RETURNED: "#EF4444",
  EXCHANGE_REQUESTED: "#8B5CF6",
  EXCHANGE_APPROVED: "#8B5CF6",
  EXCHANGED: "#10B981",
  New: "#4F46E5",
  Processing: "#F59E0B",
  Packed: "#8B5CF6",
  Shipped: "#0EA5E9",
  Delivered: "#10B981",
  Returned: "#EF4444",
  Cancelled: "#6B7280",
};

function buildDashboardRows(data: any) {
  const period = "";
  const summaryRows = [
    {
      label: "Total Revenue",
      value: `Rs. ${Number(data?.totalRevenue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    },
    { label: "Total Orders", value: String(data?.totalOrders || 0) },
    {
      label: "Avg. Order Value",
      value: `Rs. ${Number(data?.averageOrderValue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    },
    { label: "Total Books", value: String(data?.totalBooks || 0) },
    { label: "Total Stock Units", value: String(data?.totalStock || 0) },
    { label: "Bunches", value: String(data?.totalBunch || 0) },
    { label: "Bunch Orders", value: String(data?.totalBunchOrders || 0) },
  ];
  const statusRows = (data?.orderByStatus || []).map((s: any) => ({
    status: s.status,
    count: Number(s.count),
    share: data?.totalOrders ? `${((s.count / data.totalOrders) * 100).toFixed(1)}%` : "0%",
  }));
  const trendRows = (data?.revenueGraph?.labels || []).map((label: string, i: number) => ({
    date: label,
    orders: data?.revenueGraph?.datasets?.[1]?.data?.[i] ?? "-",
    revenue: Number(data.revenueGraph.datasets?.[0]?.data?.[i] || 0),
    revenueFormatted: `Rs. ${Number(data.revenueGraph.datasets?.[0]?.data?.[i] || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
  }));
  const topBooksRows = (data?.topSellingBooks || []).map((b: any, i: number) => ({
    rank: i + 1,
    title: b.title ?? "",
    author: b.author ?? "-",
    category: b.category ?? "-",
    price: b.price
      ? `Rs. ${Number(b.price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
      : "-",
    totalSold: Number(b.totalSold ?? 0),
    revenue: b.price
      ? `Rs. ${(Number(b.price) * Number(b.totalSold ?? 0)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
      : "-",
  }));
  const recentRows = (data?.recentOrders || []).map((o: any) => ({
    orderNumber: o.orderNumber ?? "",
    customer: o.customer?.name ?? "",
    email: o.customer?.email ?? "",
    phone: o.customer?.phone ?? "-",
    paymentMethod: o.paymentMethod ?? "",
    status: o.status ?? "",
    items: o.itemCount ?? "-",
    total: `Rs. ${Number(o.paidAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    date: o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-IN") : "-",
  }));
  return { summaryRows, statusRows, trendRows, topBooksRows, recentRows };
}

// Draw a simple bar chart onto the PDF canvas using jsPDF line/rect primitives
function drawBarChart(
  doc: any,
  data: { label: string; value: number }[],
  x: number,
  y: number,
  w: number,
  h: number,
  color: [number, number, number],
) {
  if (!data.length) return;
  const max = Math.max(...data.map((d) => d.value), 1);
  const barW = Math.floor((w - (data.length - 1) * 2) / data.length);
  // axis
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.3);
  doc.line(x, y, x, y + h);
  doc.line(x, y + h, x + w, y + h);
  // bars
  doc.setFillColor(...color);
  data.forEach((d, i) => {
    const bh = Math.max(1, (d.value / max) * (h - 6));
    const bx = x + i * (barW + 2);
    const by = y + h - bh;
    doc.rect(bx, by, barW, bh, "F");
    // label
    doc.setFontSize(5.5);
    doc.setTextColor(120, 120, 120);
    const lbl = d.label.length > 5 ? d.label.slice(0, 5) : d.label;
    doc.text(lbl, bx + barW / 2, y + h + 4, { align: "center" });
  });
  doc.setTextColor(0, 0, 0);
}

async function exportDashboardPDF(data: any, date: DashboardDateState) {
  const [{ jsPDF }, { applyPlugin }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  applyPlugin(jsPDF);

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const period =
    date.preset === "custom"
      ? `${date.startDate} to ${date.endDate}`
      : date.preset.replace(/_/g, " ");
  const generated = new Date().toLocaleString("en-IN");
  const { summaryRows, statusRows, trendRows, topBooksRows, recentRows } = buildDashboardRows(data);

  // ── Page 1: Header + KPI boxes + Revenue bar chart + Status table ──────────
  // Header band
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pw, 18, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("KOK Books — Dashboard Overview", 14, 11);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Period: ${period}`, pw - 14, 8, { align: "right" });
  doc.text(`Generated: ${generated}`, pw - 14, 13, { align: "right" });
  doc.setTextColor(0, 0, 0);

  // KPI boxes — 4 across
  const kpis = [
    {
      label: "Total Revenue",
      value: summaryRows[0].value,
      color: [79, 70, 229] as [number, number, number],
    },
    {
      label: "Total Orders",
      value: summaryRows[1].value,
      color: [14, 165, 233] as [number, number, number],
    },
    {
      label: "Avg. Order Value",
      value: summaryRows[2].value,
      color: [16, 185, 129] as [number, number, number],
    },
    {
      label: "Total Stock",
      value: summaryRows[4].value,
      color: [245, 158, 11] as [number, number, number],
    },
  ];
  const boxW = (pw - 28 - 9) / 4;
  kpis.forEach((kpi, i) => {
    const bx = 14 + i * (boxW + 3);
    const by = 22;
    doc.setFillColor(248, 249, 252);
    doc.roundedRect(bx, by, boxW, 20, 2, 2, "F");
    doc.setDrawColor(...kpi.color);
    doc.setLineWidth(0.8);
    doc.line(bx, by, bx + boxW, by); // top accent line
    doc.setLineWidth(0.2);
    doc.setDrawColor(230, 230, 230);
    doc.roundedRect(bx, by, boxW, 20, 2, 2, "S");
    doc.setFontSize(7);
    doc.setTextColor(107, 114, 128);
    doc.setFont("helvetica", "normal");
    doc.text(kpi.label.toUpperCase(), bx + boxW / 2, by + 7, { align: "center" });
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, bx + boxW / 2, by + 15, { align: "center" });
  });
  doc.setTextColor(0, 0, 0);

  // Secondary KPI row — Books, Bunches, Bunch Orders
  const kpis2 = [
    { label: "Total Books", value: summaryRows[3].value },
    { label: "Bunches", value: summaryRows[5].value },
    { label: "Bunch Orders", value: summaryRows[6].value },
  ];
  const box2W = (pw - 28 - 6) / 3;
  kpis2.forEach((kpi, i) => {
    const bx = 14 + i * (box2W + 3);
    const by = 45;
    doc.setFillColor(248, 249, 252);
    doc.roundedRect(bx, by, box2W, 12, 1.5, 1.5, "F");
    doc.setDrawColor(230, 230, 230);
    doc.setLineWidth(0.2);
    doc.roundedRect(bx, by, box2W, 12, 1.5, 1.5, "S");
    doc.setFontSize(6.5);
    doc.setTextColor(107, 114, 128);
    doc.setFont("helvetica", "normal");
    doc.text(kpi.label, bx + 4, by + 5);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(17, 24, 39);
    doc.text(kpi.value, bx + 4, by + 10);
  });
  doc.setTextColor(0, 0, 0);

  // Revenue bar chart
  const chartY = 62;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(17, 24, 39);
  doc.text("Revenue Trend", 14, chartY - 2);
  doc.setFont("helvetica", "normal");
  if (trendRows.length) {
    drawBarChart(
      doc,
      trendRows.map((r) => ({ label: r.date, value: r.revenue })),
      14,
      chartY,
      pw / 2 - 20,
      38,
      [79, 70, 229],
    );
  } else {
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text("No trend data for this period.", 14, chartY + 20);
  }

  // Orders by status table (right side of page 1)
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(17, 24, 39);
  doc.text("Orders by Status", pw / 2 + 4, chartY - 2);
  if (statusRows.length) {
    (doc as any).autoTable({
      startY: chartY,
      margin: { left: pw / 2 + 4, right: 14 },
      head: [["Status", "Count", "Share"]],
      body: statusRows.map((r) => [r.status, r.count, r.share]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [17, 24, 39], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    });
  }

  // ── Page 2: Revenue trend detail table ─────────────────────────────────────
  if (trendRows.length) {
    doc.addPage();
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, pw, 14, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Revenue Trend — Detail", 14, 9);
    doc.setTextColor(0, 0, 0);
    (doc as any).autoTable({
      startY: 18,
      margin: { left: 14, right: 14 },
      head: [["Date", "Revenue"]],
      body: trendRows.map((r) => [r.date, r.revenueFormatted]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [238, 242, 255] },
      columnStyles: { 1: { halign: "right" } },
    });
  }

  // ── Page 3: Top selling books ───────────────────────────────────────────────
  if (topBooksRows.length) {
    doc.addPage();
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, pw, 14, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Top Selling Books", 14, 9);
    doc.setTextColor(0, 0, 0);
    (doc as any).autoTable({
      startY: 18,
      margin: { left: 14, right: 14 },
      head: [["#", "Title", "Author", "Category", "Price", "Units Sold", "Est. Revenue"]],
      body: topBooksRows.map((r) => [
        r.rank,
        r.title,
        r.author,
        r.category,
        r.price,
        r.totalSold,
        r.revenue,
      ]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [240, 253, 244] },
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
      },
    });
  }

  // ── Page 4: Recent orders ───────────────────────────────────────────────────
  if (recentRows.length) {
    doc.addPage();
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, pw, 14, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Recent Orders", 14, 9);
    doc.setTextColor(0, 0, 0);
    (doc as any).autoTable({
      startY: 18,
      margin: { left: 14, right: 14 },
      head: [["Order #", "Customer", "Email", "Payment", "Status", "Total", "Date"]],
      body: recentRows.map((r) => [
        r.orderNumber,
        r.customer,
        r.email,
        r.paymentMethod,
        r.status,
        r.total,
        r.date,
      ]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [14, 165, 233], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [240, 249, 255] },
      columnStyles: { 5: { halign: "right" } },
    });
  }

  // Page numbers
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`Page ${p} of ${totalPages}`, pw - 14, doc.internal.pageSize.getHeight() - 5, {
      align: "right",
    });
    doc.text("KOK Books — Confidential", 14, doc.internal.pageSize.getHeight() - 5);
  }

  doc.save(`dashboard-${period.replace(/\s+/g, "-")}.pdf`);
}

type RevenuePoint = { d: string; v: number };
type OrderStatusPoint = { name: string; value: number };
function finiteNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}
function chartCurrency(value: number) {
  const magnitude = Math.abs(value);
  if (magnitude >= 10_000_000) return `₹${(value / 10_000_000).toFixed(1)}Cr`;
  if (magnitude >= 100_000) return `₹${(value / 100_000).toFixed(1)}L`;
  if (magnitude >= 1000) return `₹${(value / 1000).toFixed(1)}k`;
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function DashboardPage() {
  const [chartType, setChartType] = useState<"area" | "bar" | "line">("area");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [showAllBooks, setShowAllBooks] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const Chart = chartType === "area" ? AreaChart : chartType === "bar" ? BarChart : LineChart;
  const [date, setDate] = useState<DashboardDateState>(defaultDashboardDate("today"));

  const isCustomReady = date.preset !== "custom" || (!!date.startDate && !!date.endDate);

  const { data, isLoading, isError, isFetching, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["dashboard-overview", date],
    queryFn: () =>
      dashboardService.getOverview({
        filter: date.preset,
        ...(date.preset === "custom" ? { startDate: date.startDate, endDate: date.endDate } : {}),
      }),
    enabled: isCustomReady,
  });

  const revenueSeries: RevenuePoint[] =
    data?.revenueGraph?.labels?.map((label: string, i: number) => ({
      d: String(label),
      v: finiteNumber(data?.revenueGraph?.datasets?.[0]?.data?.[i]),
    })) || [];

  const donutData: OrderStatusPoint[] =
    data?.orderByStatus?.map((status: { status: string; count: number | string }) => ({
      name: String(status.status),
      value: Math.max(0, finiteNumber(status.count)),
    })) || [];
  const plottedRevenue = revenueSeries.reduce((sum, point) => sum + point.v, 0);
  const peakRevenue = revenueSeries.reduce<RevenuePoint | null>(
    (best, point) => (!best || point.v > best.v ? point : best),
    null,
  );
  const representedOrders = donutData.reduce((sum, point) => sum + point.value, 0);
  const selectedStatus = donutData.find((status) => status.name === orderStatus);
  const statusShare = (count: number) =>
    representedOrders ? `${((count / representedOrders) * 100).toFixed(1)}%` : "0%";
  const toggleStatus = (name: string) =>
    setOrderStatus((current) => (current === name ? "all" : name));

  const availableBooks = data?.topSellingBooks || [];
  const topBooks = showAllBooks ? availableBooks : availableBooks.slice(0, 6);
  const recentOrders = data?.recentOrders || [];
  const filteredRecent = recentOrders.filter(
    (order: {
      orderNumber?: string;
      status?: string;
      customer?: { name?: string; email?: string };
    }) => {
      const query = orderSearch.trim().toLowerCase();
      return (
        (orderStatus === "all" || order.status === orderStatus) &&
        [order.orderNumber, order.customer?.name, order.customer?.email].some((value) =>
          (value ?? "").toLowerCase().includes(query),
        )
      );
    },
  );
  const recent = showAllRecent ? filteredRecent : filteredRecent.slice(0, 6);
  const recentStatuses = Array.from(
    new Set<string>([
      ...recentOrders.map((order: { status: string }) => order.status),
      ...donutData.map((status) => status.name),
      ...(orderStatus !== "all" ? [orderStatus] : []),
    ]),
  );
  const recentPaidAmount = recent.reduce(
    (sum: number, order: { paidAmount?: number | string }) => sum + finiteNumber(order.paidAmount),
    0,
  );
  const periodLabel =
    date.preset === "custom"
      ? `${date.startDate || "Start date"} – ${date.endDate || "End date"}`
      : date.preset.replace(/_/g, " ");

  const handleExportPDF = () => {
    exportDashboardPDF(data, date);
  };

  const handleExportExcel = () => {
    const { summaryRows, statusRows, trendRows, topBooksRows, recentRows } =
      buildDashboardRows(data);
    const period = date.preset === "custom" ? `${date.startDate} to ${date.endDate}` : date.preset;
    const wb = XLSX.utils.book_new();

    // Summary sheet with styled header row
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 28 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");

    // Order status with share
    if (statusRows.length) {
      const statusSheet = XLSX.utils.json_to_sheet(
        statusRows.map((r) => ({ Status: r.status, Count: r.count, "Share (%)": r.share })),
      );
      statusSheet["!cols"] = [{ wch: 22 }, { wch: 10 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, statusSheet, "Order Status");
    }

    // Revenue trend
    if (trendRows.length) {
      const trendSheet = XLSX.utils.json_to_sheet(
        trendRows.map((r) => ({ Date: r.date, "Revenue (Rs.)": r.revenue })),
      );
      trendSheet["!cols"] = [{ wch: 18 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, trendSheet, "Revenue Trend");
    }

    // Top books with all columns
    if (topBooksRows.length) {
      const booksSheet = XLSX.utils.json_to_sheet(
        topBooksRows.map((r) => ({
          "#": r.rank,
          Title: r.title,
          Author: r.author,
          Category: r.category,
          "Price (Rs.)": r.price,
          "Units Sold": r.totalSold,
          "Est. Revenue": r.revenue,
        })),
      );
      booksSheet["!cols"] = [
        { wch: 4 },
        { wch: 40 },
        { wch: 20 },
        { wch: 16 },
        { wch: 14 },
        { wch: 12 },
        { wch: 18 },
      ];
      XLSX.utils.book_append_sheet(wb, booksSheet, "Top Books");
    }

    // Recent orders with all columns
    if (recentRows.length) {
      const ordersSheet = XLSX.utils.json_to_sheet(
        recentRows.map((r) => ({
          "Order #": r.orderNumber,
          Customer: r.customer,
          Email: r.email,
          Phone: r.phone,
          Payment: r.paymentMethod,
          Status: r.status,
          "Total (Rs.)": r.total,
          Date: r.date,
        })),
      );
      ordersSheet["!cols"] = [
        { wch: 16 },
        { wch: 22 },
        { wch: 28 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 16 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(wb, ordersSheet, "Recent Orders");
    }

    XLSX.writeFile(wb, `dashboard-${period}.xlsx`);
  };

  if (isLoading)
    return (
      <div className="p-6" role="status" aria-label="Loading dashboard">
        <div className="mb-8 h-24 rounded-2xl bg-[#e8ebf5] animate-pulse motion-reduce:animate-none" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl border border-[#dfe4ef] bg-white animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
        <p className="mt-6 text-sm text-[#687087]">Loading your bookstore overview…</p>
      </div>
    );

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
            Your workspace
          </div>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Bookstore overview</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            A clear view of your books, orders and revenue.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching || !isCustomReady}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#dfe4ef] bg-white px-3 text-xs font-medium hover:bg-[#ededfa] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
            />
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
          <DashboardDateFilter value={date} onChange={setDate} />
          <details className="relative">
            <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg bg-[#353583] px-4 text-xs font-medium text-white hover:bg-[#292966] focus-visible:outline-2 focus-visible:outline-offset-2">
              <Download className="h-3.5 w-3.5" /> Export
            </summary>
            <div className="absolute right-0 top-full z-10 mt-2 min-w-[150px] rounded-md border border-[#E5E7EB] bg-white py-1 shadow-lg">
              <button
                onClick={handleExportPDF}
                disabled={!data || isError || !isCustomReady}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-[#374151] hover:bg-[#F9FAFB]"
              >
                <FileText className="h-3.5 w-3.5" /> Export PDF
              </button>
              <button
                onClick={handleExportExcel}
                disabled={!data || isError || !isCustomReady}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-[#374151] hover:bg-[#F9FAFB]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
              </button>
            </div>
          </details>
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2b8b5] bg-[#fff4f2] p-4 text-sm text-[#b3261e]"
        >
          Dashboard data could not be loaded. Try refreshing.
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="font-semibold underline disabled:opacity-50"
          >
            Try again
          </button>
        </div>
      )}
      {!isCustomReady && (
        <p
          role="status"
          className="mt-5 rounded-xl border border-[#dfe4ef] bg-white p-4 text-sm text-[#687087]"
        >
          Choose both dates to view a custom period.
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#687087]">
        <span className="rounded-full border border-[#dfe4ef] bg-white px-3 py-1.5 capitalize">
          Period: {periodLabel}
        </span>
        <span aria-live="polite">
          {isFetching
            ? "Updating overview…"
            : dataUpdatedAt
              ? `Last updated ${new Date(dataUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Awaiting data"}
        </span>
      </div>
      {!isError && isCustomReady && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label="Total Revenue"
              value={currency(data?.totalRevenue || 0)}
              icon={Wallet}
              tint="#4F46E5"
              details={
                <p>
                  Revenue reported for the selected period. Expand the revenue chart below to
                  inspect each displayed point.
                </p>
              }
            />
            <Kpi
              label="Orders"
              value={String(data?.totalOrders || 0)}
              icon={ShoppingBag}
              tint="#0EA5E9"
              details={
                <p>
                  Orders reported for the selected period. Select a status in the chart to filter
                  the recent orders available in this overview.
                </p>
              }
            />
            <Kpi
              label="Avg. order value"
              value={currency(data?.averageOrderValue || 0)}
              icon={Package}
              tint="#10B981"
              details={
                <p>
                  Average order value reported for the selected period. Use the same date filter
                  when comparing dashboard figures.
                </p>
              }
            />
            <Kpi
              label="Stock"
              value={String(data?.totalStock || 0)}
              icon={AlertTriangle}
              tint="#F59E0B"
              details={
                <p>
                  Stock quantity reported in this overview, across{" "}
                  {finiteNumber(data?.totalBooks).toLocaleString("en-IN")} books. Expand Stock Info
                  below for the other reported inventory figures.
                </p>
              }
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Revenue trend"
                subtitle={`Selected period · ${periodLabel}`}
                right={
                  <div
                    className="flex rounded-lg border border-[#dfe4ef] bg-[#f6f7fb] p-1"
                    role="group"
                    aria-label="Chart display"
                  >
                    {(["area", "bar", "line"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        aria-pressed={chartType === type}
                        onClick={() => setChartType(type)}
                        className={`rounded-md px-3 py-1 text-xs capitalize transition ${chartType === type ? "bg-white font-semibold text-[#353583] shadow-sm" : "text-[#687087] hover:text-[#353583]"}`}
                      >
                        {type === "area" ? "Trend" : type === "bar" ? "Bars" : "Line"}
                      </button>
                    ))}
                  </div>
                }
              />
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-[#80889a]">
                    Plotted revenue
                  </p>
                  <p className="mt-1 text-lg font-semibold text-[#252747]">
                    {currency(plottedRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-[#80889a]">
                    Highest point
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#555570]">
                    {peakRevenue
                      ? `${peakRevenue.d} · ${currency(peakRevenue.v)}`
                      : "No chart data"}
                  </p>
                </div>
              </div>
              <div className="h-64 px-2 pb-2" role="region" aria-label="Revenue chart">
                {!revenueSeries.length ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#687087]">
                    No revenue data for this period.
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer>
                      <Chart
                        accessibilityLayer
                        data={revenueSeries}
                        margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                        <XAxis
                          dataKey="d"
                          stroke="#9CA3AF"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#9CA3AF"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={chartCurrency}
                        />
                        <Tooltip
                          contentStyle={{
                            fontSize: 12,
                            borderRadius: 8,
                            border: "1px solid #E5E7EB",
                          }}
                          formatter={(v: number) => currency(v)}
                        />
                        {chartType === "area" ? (
                          <Area
                            name="Revenue"
                            type="monotone"
                            dataKey="v"
                            stroke="#353583"
                            strokeWidth={2.5}
                            fill="url(#rev)"
                          />
                        ) : chartType === "bar" ? (
                          <Bar
                            name="Revenue"
                            dataKey="v"
                            fill="#5555a6"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={36}
                          />
                        ) : (
                          <Line
                            name="Revenue"
                            type="monotone"
                            dataKey="v"
                            stroke="#353583"
                            strokeWidth={2.5}
                            dot={false}
                            activeDot={{ r: 5 }}
                          />
                        )}
                      </Chart>
                    </ResponsiveContainer>
                  </>
                )}
              </div>
              <DashboardReadMore label="revenue">
                <p>
                  Inspect the figures behind the chart. These totals cover its displayed points.
                </p>
                <div className="mt-3 max-h-64 overflow-auto rounded-lg border border-[#dfe4ef] bg-white">
                  <table className="w-full text-xs">
                    <caption className="sr-only">Revenue figures plotted above</caption>
                    <thead className="sticky top-0 bg-[#f7f8fc]">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left">
                          Period
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Revenue
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {!revenueSeries.length && (
                        <tr>
                          <td colSpan={2} className="px-3 py-4 text-center text-[#80889a]">
                            No revenue figures for this period.
                          </td>
                        </tr>
                      )}
                      {revenueSeries.map((point, index) => (
                        <tr key={`${point.d}-${index}`} className="border-t border-[#edf0f6]">
                          <td className="px-3 py-2">{point.d}</td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums text-[#444762]">
                            {currency(point.v)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3">
                  {revenueSeries.length} chart points · Average per point:{" "}
                  <span className="font-semibold text-[#444762]">
                    {revenueSeries.length ? currency(plottedRevenue / revenueSeries.length) : "—"}
                  </span>
                </p>
              </DashboardReadMore>
            </Card>

            <Card className="flex flex-col">
              <CardHeader
                title="Orders by status"
                subtitle={`${data?.totalOrders || 0} orders · select a status`}
              />
              <div className="grid flex-1 grid-cols-2 items-center gap-2 p-4">
                <div className="h-48" role="region" aria-label="Order status chart">
                  {representedOrders > 0 ? (
                    <ResponsiveContainer>
                      <PieChart>
                        <Tooltip
                          formatter={(value: number) => [
                            `${Number(value).toLocaleString("en-IN")} orders · ${statusShare(Number(value))}`,
                            "Orders",
                          ]}
                        />
                        <Pie
                          data={donutData}
                          innerRadius={42}
                          outerRadius={65}
                          dataKey="value"
                          nameKey="name"
                          paddingAngle={3}
                          stroke="none"
                          onClick={(entry) => {
                            if (typeof entry.name === "string") toggleStatus(entry.name);
                          }}
                        >
                          {donutData.map((status) => (
                            <Cell
                              key={status.name}
                              fill={statusColors[status.name] ?? "#687087"}
                              fillOpacity={
                                orderStatus === "all" || orderStatus === status.name ? 1 : 0.3
                              }
                              style={{ cursor: "pointer" }}
                            />
                          ))}
                          <Label
                            value={(selectedStatus?.value ?? representedOrders).toLocaleString(
                              "en-IN",
                            )}
                            position="center"
                            style={{ fill: "#252747", fontSize: 21, fontWeight: 600 }}
                          />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-center text-xs text-[#80889a]">
                      No status data
                    </div>
                  )}
                </div>
                <div className="max-h-64 min-w-0 space-y-1 overflow-y-auto">
                  {donutData.map((status) => (
                    <button
                      type="button"
                      key={status.name}
                      aria-label={`Filter recent orders: ${status.name.replace(/_/g, " ")}`}
                      aria-pressed={orderStatus === status.name}
                      onClick={() => toggleStatus(status.name)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-[10px] transition ${orderStatus === status.name ? "bg-[#ededfa] text-[#353583] ring-1 ring-[#d4d0ef]" : "text-[#555570] hover:bg-[#f3f4fa]"}`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: statusColors[status.name] ?? "#687087" }}
                        />
                        <span className="break-words">{status.name.replace(/_/g, " ")}</span>
                      </span>
                      <span className="shrink-0 text-right font-semibold tabular-nums">
                        {status.value.toLocaleString("en-IN")}
                        <span className="block text-[9px] font-normal text-[#80889a]">
                          {statusShare(status.value)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {orderStatus !== "all" && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f6] px-5 py-3 text-xs text-[#687087]">
                  <span role="status">
                    Recent orders filtered: {orderStatus.replace(/_/g, " ")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOrderStatus("all")}
                    className="font-semibold text-[#353583] hover:underline"
                  >
                    Clear status filter
                  </button>
                </div>
              )}
              <DashboardReadMore label="order statuses">
                <p>
                  Status counts describe the selected period. Chart selections filter the recent
                  orders available below; they do not change the overview totals.
                </p>
                <dl className="mt-3 divide-y divide-[#e7eaf2]">
                  {donutData.map((status) => (
                    <div key={status.name} className="flex items-center justify-between gap-3 py-2">
                      <dt>{status.name.replace(/_/g, " ")}</dt>
                      <dd className="font-semibold text-[#444762]">
                        {status.value.toLocaleString("en-IN")} · {statusShare(status.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2">
                  {representedOrders.toLocaleString("en-IN")} orders represented in this chart.
                </p>
              </DashboardReadMore>
            </Card>
          </div>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Top selling books"
                subtitle="Best sellers for the selected period"
              />
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead className="text-[10px] uppercase tracking-wider text-[#6B7280]">
                    <tr className="border-b border-[#E5E7EB]">
                      <th className="px-4 py-2 text-left">Book</th>
                      <th className="px-4 py-2 text-right">Units sold</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!topBooks.length && (
                      <tr>
                        <td colSpan={2} className="p-8 text-center text-sm text-[#687087]">
                          No book sales for this period.
                        </td>
                      </tr>
                    )}
                    {topBooks.map((b: any) => (
                      <tr
                        key={b.bookId}
                        className="border-b border-[#F3F4F6] last:border-0 hover:bg-[#FAFAF9]"
                      >
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ededfa] text-[#5555a6]">
                              <BookOpen className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="font-medium text-[#111827]">{b.title}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-medium tabular-nums">
                          {b.totalSold} sold
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <DashboardReadMore label="top selling books">
                <p>
                  Best sellers for the selected period. Showing {topBooks.length} of{" "}
                  {availableBooks.length} available entries.
                </p>
                {availableBooks.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllBooks((open) => !open)}
                    className="mt-3 rounded-lg border border-[#dfe4ef] bg-white px-3 py-2 font-semibold text-[#353583] hover:bg-[#ededfa]"
                  >
                    {showAllBooks ? "Show top 6 books" : `Show all ${availableBooks.length} books`}
                  </button>
                )}
              </DashboardReadMore>
            </Card>

            <Card>
              <CardHeader title="Stock Info" subtitle={`${data?.totalBooks || 0} books`} />
              <div className="divide-y divide-[#F3F4F6] px-4 py-3">
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] text-[#6B7280]">Total Books</span>
                  <span className="text-[12px] font-semibold">{data?.totalBooks || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] text-[#6B7280]">Total Stock</span>
                  <span className="text-[12px] font-semibold">{data?.totalStock || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] text-[#6B7280]">Bunches</span>
                  <span className="text-[12px] font-semibold">{data?.totalBunch || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] text-[#6B7280]">Bunch Orders</span>
                  <span className="text-[12px] font-semibold">{data?.totalBunchOrders || 0}</span>
                </div>
              </div>
              <DashboardReadMore label="stock">
                <p>Additional detail from the current overview.</p>
                <dl className="mt-2 space-y-2">
                  <div className="flex justify-between gap-3">
                    <dt>Stock units per reported book</dt>
                    <dd className="font-semibold text-[#444762]">
                      {finiteNumber(data?.totalBooks) > 0
                        ? (
                            finiteNumber(data?.totalStock) / finiteNumber(data?.totalBooks)
                          ).toLocaleString("en-IN", { maximumFractionDigits: 1 })
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Reported bunch orders</dt>
                    <dd className="font-semibold text-[#444762]">
                      {finiteNumber(data?.totalBunchOrders).toLocaleString("en-IN")}
                    </dd>
                  </div>
                </dl>
              </DashboardReadMore>
            </Card>
          </div>

          <div className="mt-4">
            <Card>
              <CardHeader
                title="Recent orders"
                right={
                  <a className="text-[11px] font-medium text-[#4F46E5]" href="/orders">
                    View all →
                  </a>
                }
              />
              <div className="flex flex-wrap items-center gap-3 border-b border-[#edf0f6] p-4">
                {(orderStatus !== "all" || orderSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderStatus("all");
                      setOrderSearch("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#ededfa] px-3 py-2 text-xs font-semibold text-[#353583]"
                  >
                    <X className="h-3 w-3" />
                    Reset recent-order filters
                  </button>
                )}
                <div className="relative min-w-0 w-full flex-none sm:w-auto sm:flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#80889a]" />
                  <input
                    aria-label="Search recent orders"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Find an order or customer…"
                    className="h-10 w-full border bg-white pl-9 pr-3 text-sm"
                  />
                </div>
                <select
                  aria-label="Filter recent orders by status"
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                  className="h-10 max-w-full border bg-white px-3 text-xs"
                >
                  <option value="all">All statuses</option>
                  {recentStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <span role="status" className="text-xs text-[#687087]">
                  {recent.length} of {recentOrders.length} recent orders
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead className="text-[10px] uppercase tracking-wider text-[#6B7280]">
                    <tr className="border-b border-[#E5E7EB]">
                      <th className="px-4 py-2 text-left">Order</th>
                      <th className="px-4 py-2 text-left">Customer</th>
                      <th className="px-4 py-2 text-left">Payment</th>
                      <th className="px-4 py-2 text-left">Status</th>
                      <th className="px-4 py-2 text-right">Items</th>
                      <th className="px-4 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!recent.length && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-sm text-[#687087]">
                          {recentOrders.length
                            ? "No recent orders match your filters."
                            : "No recent orders for this period."}
                        </td>
                      </tr>
                    )}
                    {recent.map((o: any) => (
                      <tr
                        key={o.id}
                        className="border-b border-[#F3F4F6] last:border-0 hover:bg-[#FAFAF9]"
                      >
                        <td className="px-4 py-2 font-mono text-[11px] text-[#4F46E5]">
                          {o.orderNumber}
                        </td>
                        <td className="px-4 py-2">
                          <div className="font-medium">{o.customer?.name}</div>
                          <div className="text-[10px] text-[#6B7280]">{o.customer?.email}</div>
                        </td>
                        <td className="px-4 py-2 text-[#4B5563]">{o.paymentMethod}</td>
                        <td className="px-4 py-2">
                          <StatusPill status={o.status} />
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{o.itemCount ?? "—"}</td>
                        <td className="px-4 py-2 text-right font-medium tabular-nums">
                          {currency(o.paidAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <DashboardReadMore label="recent orders">
                <p>
                  Showing {recent.length} of {filteredRecent.length} matching orders from the{" "}
                  {recentOrders.length} recent records available in this overview.
                </p>
                <p className="mt-2">
                  Recorded paid amount for the rows shown:{" "}
                  <span className="font-semibold text-[#444762]">{currency(recentPaidAmount)}</span>
                </p>
                {filteredRecent.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllRecent((open) => !open)}
                    className="mt-3 rounded-lg border border-[#dfe4ef] bg-white px-3 py-2 font-semibold text-[#353583] hover:bg-[#ededfa]"
                  >
                    {showAllRecent
                      ? "Show latest 6 orders"
                      : `Show all ${filteredRecent.length} matching recent orders`}
                  </button>
                )}
              </DashboardReadMore>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  icon: Icon,
  tint,
  details,
}: {
  label: string;
  value: string;
  icon: any;
  tint: string;
  details?: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dfe4ef] bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
      <div className="px-5 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
            {label}
          </div>
          <div className="rounded-xl p-2.5" style={{ background: tint + "15", color: tint }}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-4 pb-5 break-words text-[26px] font-semibold tracking-tight tabular-nums">
          {value}
        </div>
      </div>
      {details && <DashboardReadMore label={label.toLowerCase()}>{details}</DashboardReadMore>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={"overflow-hidden rounded-2xl border border-[#dfe4ef] bg-white " + className}>
      {children}
    </div>
  );
}
export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0f6] px-5 py-4">
      <div>
        <div className="text-[13px] font-semibold">{title}</div>
        {subtitle && <div className="text-[10px] text-[#6B7280]">{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}
function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-3">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
          <span className="h-2 w-2 rounded-full" style={{ background: i.color }} />
          {i.label}
        </div>
      ))}
    </div>
  );
}
export function StatusPill({ status }: { status: string }) {
  const color = statusColors[status] ?? "#6B7280";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
      style={{ background: color + "15", color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {status}
    </span>
  );
}
