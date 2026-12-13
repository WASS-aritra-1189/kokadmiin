import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(relative, overrides = {}, globals = {}) {
  const filename = new URL(`../${relative}`, import.meta.url);
  const source = readFileSync(filename, "utf8").replaceAll("import.meta.env", "globalThis.__env");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename.pathname,
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    require: (name) => overrides[name] ?? require(name),
    URL,
    ...globals,
  });
  return exports;
}

const urls = load("src/lib/safe-url.ts");
const csv = load("src/lib/spreadsheet-security.ts");

test("API links reject executable, credentialed and ambiguous destinations", () => {
  for (const value of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.test",
    "/\\evil.test",
    "https://user:pass@evil.test",
    "https://good.test\n.evil.test",
    "file:///etc/passwd",
    null,
    {},
  ]) {
    assert.equal(urls.safeWebUrl(value), undefined, String(value));
  }
  for (const value of [
    "https://courier.example/track?a=1",
    "http://localhost:3000/image.jpg",
    "/images/cover.jpg",
  ]) {
    assert.equal(urls.safeWebUrl(value), value);
  }
});

test("new windows have no opener or referrer and unsafe URLs never open", () => {
  const calls = [];
  const helper = load(
    "src/lib/safe-url.ts",
    {},
    { window: { open: (...args) => calls.push(args) } },
  );
  assert.throws(() => helper.openSafeWebUrl("javascript:alert(1)"), /unsafe/);
  assert.equal(calls.length, 0);
  helper.openSafeWebUrl("https://courier.example/label.pdf");
  assert.deepEqual(calls[0], [
    "https://courier.example/label.pdf",
    "_blank",
    "noopener,noreferrer",
  ]);
});

test("CSV cells neutralize formulas and keep numeric values numeric", () => {
  for (const value of [
    "=1+1",
    "+cmd",
    "-cmd",
    "@SUM(A1)",
    "  =1+1",
    "\t=1+1",
    "\r=1+1",
    "\n=1+1",
  ]) {
    assert.equal(csv.safeCsvCell(value), `'${value}`);
  }
  assert.equal(csv.safeCsvCell(-12), -12);
  assert.equal(csv.safeCsvCell(25.5), 25.5);
  assert.equal(csv.safeCsvCell("Book title"), "Book title");
});

test("CSV export protects headers, formatted values and actual serialized cells", () => {
  const XLSX = require("xlsx");
  let output;
  const exporter = load("src/lib/export-excel.ts", {
    "./spreadsheet-security": csv,
    xlsx: {
      ...XLSX,
      writeFile: (wb) => {
        output = XLSX.utils.sheet_to_csv(wb.Sheets.Sheet1);
      },
    },
  });
  exporter.exportToCSV(
    "safe",
    [
      { key: "title", header: "=HEADER()" },
      { key: "amount", header: "Amount" },
      { key: "format", header: "Formatted", formatter: () => "+FORMULA()" },
    ],
    [{ title: '=HYPERLINK("https://evil.test")', amount: -10 }],
  );
  assert.match(output, /'=HEADER\(\)/);
  assert.match(output, /'=HYPERLINK/);
  assert.match(output, /'\+FORMULA\(\)/);
  assert.match(output, /,-10,/);
});

test("chart configuration cannot escape a style element or add CSS rules", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { ChartStyle } = load("src/components/ui/chart.tsx", { "@/lib/utils": { cn: () => "" } });
  const html = renderToStaticMarkup(
    React.createElement(ChartStyle, {
      id: 'test"]} body { color: red }',
      config: {
        good: { color: "#123456" },
        attack: { color: "</style><script>alert(1)</script>" },
        css: { color: "red; background: url(https://evil.test)" },
        "bad-key;}": { color: "red" },
      },
    }),
  );
  assert.match(html, /--color-good: #123456/);
  assert.doesNotMatch(html, /<script|--color-attack|--color-css|--color-bad/);
});

test("API client preserves valid requests and blocks token forwarding to other origins", async () => {
  const storage = new Map([["bookadmin.token", "synthetic-test-token"]]);
  const { api } = load(
    "src/lib/axios.ts",
    {},
    {
      __env: { VITE_API_URL: "https://api.example.test/api/v1" },
      window: { location: { origin: "https://admin.example.test", protocol: "https:" } },
      localStorage: { getItem: (key) => storage.get(key) },
    },
  );
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  await api.post("/orders/order1/status", { status: "CONFIRMED" });
  assert.equal(calls[0].headers.Authorization, "Bearer synthetic-test-token");
  assert.equal(calls[0].method, "post");
  assert.equal(calls[0].url, "/orders/order1/status");
  assert.equal(calls[0].data, '{"status":"CONFIRMED"}');
  for (const url of [
    "https://evil.test/steal",
    "//evil.test/steal",
    "http://api.example.test/insecure",
  ]) {
    await assert.rejects(api.get(url), /untrusted API/);
  }
  await assert.rejects(api.get("/steal", { baseURL: "https://evil.test" }), /untrusted API/);
  assert.equal(calls.length, 1);
});

test("unauthorized API responses clear credentials and redirect to login", async () => {
  const storage = new Map([
    ["bookadmin.token", "synthetic-test-token"],
    ["bookadmin.user", "{}"],
  ]);
  const location = { origin: "https://admin.example.test", protocol: "https:", href: "" };
  const { api } = load(
    "src/lib/axios.ts",
    {},
    {
      __env: { VITE_API_URL: "https://api.example.test/api/v1" },
      window: { location },
      localStorage: {
        getItem: (key) => storage.get(key),
        removeItem: (key) => storage.delete(key),
      },
    },
  );
  api.defaults.adapter = async () => {
    throw { response: { status: 401 } };
  };
  await assert.rejects(api.get("/orders"));
  assert.equal(storage.size, 0);
  assert.equal(location.href, "/login");
});
