// Pemeriksaan U4-8 daftar tugas `/tugas` (keputusan Owner 2026-11-13).
// A (tanpa browser): `lib/task-list.ts` — lingkup per persona dari getVisibleTasks/getVisibleProjects, filter Proyek/Status/
//   Tenggat lewat query (?proyek, ?status, ?tenggat) yang tidak pernah memperluas lingkup, proyek di luar lingkup = "tidak
//   ditemukan" netral, urutan presentasi (terlambat → hari ini → mendatang naik → tanpa tenggat → selesai), 2 tugas seed
//   terlambat, data runtime, fungsi murni, dan pemeriksaan sumber (tanpa seed langsung, tanpa peta label lokal, tanpa mutasi).
// B (Chrome via CDP, dev server): tabel 1280 per persona, kartu 375 (mobile + sentuhan) Mandor dan Anggota Tim, 768, filter dan
//   URL (dibagikan, dimuat ulang, kembali dari detail, reset), state kosong/filter kosong/tidak ditemukan/memuat, tidak ada nama
//   proyek di luar lingkup yang pernah terlihat, tugas runtime (hook uji development U4-7), label "(data demo)" pada progres
//   TaskCard dan tabel tugas detail proyek (regresi U4-5), overflow, axe, target sentuh 44px, font input 16px.
// Nilai harapan ditulis LITERAL (bukan dihitung dari access.ts). Representasi UI mock, BUKAN otorisasi.
// Jalankan: npm run check:u4-tasks [-- <folder-bukti>] [--unit-only]
import "./lib/register-ts.mjs";

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { createBrowser, waitFor } from "./lib/cdp.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const UNIT_ONLY = args.includes("--unit-only");
const OUT = resolve(args.find((a) => !a.startsWith("--")) ?? join(ROOT, ".u4-tasks-check"));
mkdirSync(OUT, { recursive: true });

const results = { checks: [], measurements: {}, failures: [] };
const rec = (name, ok, detail = "") => {
  results.checks.push({ name, ok: !!ok, detail });
  if (!ok) {
    results.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log("FAIL:", name, detail);
  } else console.log("ok:  ", name, detail);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const q = (s) => JSON.stringify(s);
const finish = () => {
  writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 2));
  const total = results.checks.length;
  console.log(results.failures.length ? `\n${results.failures.length} masalah dari ${total} pemeriksaan.` : `\nSemua ${total} pemeriksaan lolos.`);
};

const NOT_FOUND_TEXT = "Proyek tidak ditemukan dalam lingkup Anda.";
const ALL_SORTED = ["t-002", "t-003", "t-005", "t-006", "t-004", "t-001"]; // terlambat (28 Feb, 5 Mar) → mendatang (25 Mar, 1 Apr, 10 Apr) → selesai
const U = { budi: "u-001", siti: "u-002", ahmad: "u-003", dewi: "u-004", eko: "u-005", rina: "u-006" };

// ================= A. Logika daftar (tanpa browser) =================
const load = (rel) => import(pathToFileURL(join(ROOT, "src", rel)).href);
const mock = await load("data/mock.ts");
const store = await load("lib/mock-store.ts");
const demo = await load("lib/demo-date.ts");
const access = await load("lib/access.ts");
const tl = await load("lib/task-list.ts").catch((e) => {
  rec("A modul lib/task-list.ts tersedia", false, e.message.split("\n")[0]);
  return null;
});
const user = (id) => mock.MOCK_USERS.find((u) => u.id === id);
const seed = () => ({ users: store.SEED.users, projects: store.SEED.projects, members: store.SEED.members, tasks: store.SEED.tasks });
const params = (obj) => ({ get: (k) => (k in obj ? obj[k] : null) });

if (tl) {
  const view = (id, query = {}, data = seed()) => tl.getTaskListView(id === null ? null : typeof id === "string" ? user(id) : id, data, tl.parseTaskListFilters(params(query)));
  const ids = (v) => v.tasks.map((t) => t.id);
  const eq = (label, actual, expected) => rec(`A ${label}`, same(actual, expected), `diharapkan ${q(expected)}, hasil ${q(actual)}`);

  // Lingkup per persona (urutan presentasi).
  eq("Owner: 6 tugas terurut terlambat → mendatang → selesai", ids(view(U.budi)), ALL_SORTED);
  eq("Siti (Admin principal p-001, p-002): 6 tugas", ids(view(U.siti)), ALL_SORTED);
  eq("Ahmad (Mandor p-001, p-002): 6 tugas (G5)", ids(view(U.ahmad)), ALL_SORTED);
  eq("Eko (Mandor p-001, p-002): 6 tugas", ids(view(U.eko)), ALL_SORTED);
  eq("Dewi (Anggota Tim): hanya tugas miliknya t-002, t-006 (J5)", ids(view(U.dewi)), ["t-002", "t-006"]);
  eq("Rina (Admin Kantor tanpa proyek): 0 tugas", ids(view(U.rina)), []);
  eq("tanpa pengguna: 0 tugas", ids(view(null)), []);
  eq("Guest: 0 tugas", ids(view({ id: "u-guest", name: "Tamu", email: "t@x", role: "GUEST" })), []);
  eq("jumlah lingkup sama dengan getVisibleTasks per persona", Object.values(U).map((id) => view(id).scopeTotal), Object.values(U).map((id) => access.getVisibleTasks(user(id), seed()).length));
  eq("seed tetap 2 tugas terlambat dalam lingkup Owner (t-002, t-003)", view(U.budi).tasks.filter((t) => demo.getDeadlineState(t) === "OVERDUE").map((t) => t.id), ["t-002", "t-003"]);

  // Pilihan filter proyek = proyek dalam lingkup.
  const opts = (id) => view(id).projects.map((p) => p.id);
  eq("opsi proyek Owner: 5 proyek", opts(U.budi), ["p-001", "p-002", "p-003", "p-004", "p-005"]);
  eq("opsi proyek Siti: p-001, p-002", opts(U.siti), ["p-001", "p-002"]);
  eq("opsi proyek Ahmad: p-001, p-002", opts(U.ahmad), ["p-001", "p-002"]);
  eq("opsi proyek Dewi: hanya p-001", opts(U.dewi), ["p-001"]);
  eq("opsi proyek Rina: kosong", opts(U.rina), []);

  // Filter.
  eq("Owner ?proyek=p-001", ids(view(U.budi, { proyek: "p-001" })), ["t-002", "t-003", "t-006", "t-001"]);
  eq("Owner ?proyek=p-002", ids(view(U.budi, { proyek: "p-002" })), ["t-005", "t-004"]);
  eq("Owner ?status=TODO", ids(view(U.budi, { status: "TODO" })), ["t-003", "t-005", "t-006"]);
  eq("Owner ?status=IN_PROGRESS", ids(view(U.budi, { status: "IN_PROGRESS" })), ["t-002", "t-004"]);
  eq("Owner ?status=DONE", ids(view(U.budi, { status: "DONE" })), ["t-001"]);
  eq("Owner ?tenggat=OVERDUE", ids(view(U.budi, { tenggat: "OVERDUE" })), ["t-002", "t-003"]);
  eq("Owner ?tenggat=UPCOMING (tanggal naik)", ids(view(U.budi, { tenggat: "UPCOMING" })), ["t-005", "t-006", "t-004"]);
  eq("Owner ?tenggat=DUE_TODAY (seed: tidak ada)", ids(view(U.budi, { tenggat: "DUE_TODAY" })), []);
  eq("Owner ?tenggat=NONE (seed: tidak ada)", ids(view(U.budi, { tenggat: "NONE" })), []);
  eq("Owner ?proyek=p-001&status=TODO", ids(view(U.budi, { proyek: "p-001", status: "TODO" })), ["t-003", "t-006"]);
  const p2late = view(U.budi, { proyek: "p-002", tenggat: "OVERDUE" });
  eq("Owner ?proyek=p-002&tenggat=OVERDUE: kosong karena filter, BUKAN tidak ditemukan", [ids(p2late), p2late.projectNotFound, p2late.hasActiveFilters], [[], false, true]);
  eq("Owner ?proyek=p-003 (proyek dalam lingkup tanpa tugas): kosong, bukan tidak ditemukan", [ids(view(U.budi, { proyek: "p-003" })), view(U.budi, { proyek: "p-003" }).projectNotFound], [[], false]);
  eq("Dewi ?proyek=p-001&status=TODO", ids(view(U.dewi, { proyek: "p-001", status: "TODO" })), ["t-006"]);

  // Filter tidak pernah memperluas lingkup; proyek di luar lingkup dan proyek tidak ada diperlakukan SAMA.
  for (const [who, id, proj] of [["Dewi", U.dewi, "p-002"], ["Dewi", U.dewi, "p-999"], ["Siti", U.siti, "p-003"], ["Rina", U.rina, "p-001"], ["Ahmad", U.ahmad, "p-004"]]) {
    const v = view(id, { proyek: proj });
    eq(`${who} ?proyek=${proj}: tidak ditemukan, 0 tugas`, [v.projectNotFound, ids(v)], [true, []]);
  }
  const outScope = view(U.dewi, { proyek: "p-002" });
  const missing = view(U.dewi, { proyek: "p-999" });
  eq("proyek di luar lingkup dan proyek tidak ada menghasilkan keadaan identik (tidak mengungkap keberadaan)", { ...outScope, filters: null }, { ...missing, filters: null });
  eq("Dewi ?status=IN_PROGRESS tetap hanya tugas miliknya", ids(view(U.dewi, { status: "IN_PROGRESS" })), ["t-002"]);

  // Parsing query: nilai tidak dikenal diabaikan.
  eq("?status=xyz diabaikan (sama dengan tanpa filter)", ids(view(U.budi, { status: "xyz" })), ALL_SORTED);
  eq("?tenggat=DONE diabaikan (Selesai adalah status, bukan opsi tenggat)", ids(view(U.budi, { tenggat: "DONE" })), ALL_SORTED);
  eq("?proyek= kosong diabaikan", [ids(view(U.budi, { proyek: "" })), view(U.budi, { proyek: "" }).hasActiveFilters], [ALL_SORTED, false]);
  eq("parse: nilai valid", tl.parseTaskListFilters(params({ proyek: "p-001", status: "DONE", tenggat: "OVERDUE" })), { projectId: "p-001", status: "DONE", deadline: "OVERDUE" });
  eq("query: dibangun dengan nama parameter proyek/status/tenggat", tl.buildTaskListQuery({ projectId: "p-001", status: "TODO", deadline: null }), "?proyek=p-001&status=TODO");
  eq("query: tanpa filter = string kosong", tl.buildTaskListQuery({ projectId: null, status: null, deadline: null }), "");
  eq("opsi status dan tenggat (urutan)", [tl.TASK_STATUS_FILTERS, tl.TASK_DEADLINE_FILTERS], [["TODO", "IN_PROGRESS", "DONE"], ["OVERDUE", "DUE_TODAY", "UPCOMING", "NONE"]]);

  // Data runtime: jatuh tempo hari ini (21 Mar 2026) dan tanpa tenggat; proyek tanpa Admin (p-003) hanya Owner.
  const runtime = {
    ...seed(),
    tasks: [
      ...store.SEED.tasks,
      { id: "t-007", code: "TSK-007", projectId: "p-003", title: "Uji hari ini", status: "TODO", priority: "MEDIUM", assigneeId: undefined, dueDate: "2026-03-21", progress: 0 },
      { id: "t-008", code: "TSK-008", projectId: "p-001", title: "Uji tanpa tenggat", status: "TODO", priority: "LOW", assigneeId: "u-004", progress: 0 },
    ],
  };
  eq("runtime Owner: hari ini setelah terlambat, tanpa tenggat sebelum selesai", ids(view(U.budi, {}, runtime)), ["t-002", "t-003", "t-007", "t-005", "t-006", "t-004", "t-008", "t-001"]);
  eq("runtime Siti: tugas p-003 (tanpa Admin principal) tidak terlihat", ids(view(U.siti, {}, runtime)), ["t-002", "t-003", "t-005", "t-006", "t-004", "t-008", "t-001"]);
  eq("runtime Dewi: tugas tanpa tenggat miliknya terlihat", ids(view(U.dewi, {}, runtime)), ["t-002", "t-006", "t-008"]);
  eq("runtime Owner ?tenggat=DUE_TODAY", ids(view(U.budi, { tenggat: "DUE_TODAY" }, runtime)), ["t-007"]);
  eq("runtime Owner ?tenggat=NONE", ids(view(U.budi, { tenggat: "NONE" }, runtime)), ["t-008"]);
  eq("urutan tidak mengubah data: status/progres tugas sama", view(U.budi, {}, runtime).tasks.map((t) => [t.id, t.status, t.progress]).sort(), runtime.tasks.map((t) => [t.id, t.status, t.progress]).sort());

  // Sanitasi filter (review): proyek yang tidak ada/di luar lingkup dibuang saat filter lain diubah.
  const dewiProjects = view(U.dewi).projects;
  eq("sanitasi: proyek di luar lingkup dibuang, status dipertahankan", tl.sanitizeTaskListFilters({ projectId: "p-002", status: "IN_PROGRESS", deadline: null }, dewiProjects), { projectId: null, status: "IN_PROGRESS", deadline: null });
  eq("sanitasi: proyek tidak ada dibuang", tl.sanitizeTaskListFilters({ projectId: "p-999", status: null, deadline: "OVERDUE" }, dewiProjects), { projectId: null, status: null, deadline: "OVERDUE" });
  eq("sanitasi: proyek dalam lingkup dipertahankan", tl.sanitizeTaskListFilters({ projectId: "p-001", status: null, deadline: null }, dewiProjects), { projectId: "p-001", status: null, deadline: null });
  eq("Selesai + Tenggat dikenali (tidak pernah cocok) dan memang kosong", [tl.isDoneWithDeadlineFilter({ projectId: null, status: "DONE", deadline: "OVERDUE" }), tl.isDoneWithDeadlineFilter({ projectId: null, status: "DONE", deadline: null }), ids(view(U.budi, { status: "DONE", tenggat: "OVERDUE" }))], [true, false, []]);

  const frozen = seed();
  const before = JSON.stringify(frozen);
  view(U.budi, { proyek: "p-001", status: "TODO" }, frozen);
  rec("A fungsi daftar murni: data masukan tidak berubah", JSON.stringify(frozen) === before);
}

// Pemeriksaan sumber.
{
  const read = (rel) => {
    try {
      return readFileSync(join(ROOT, "src", rel), "utf8");
    } catch {
      return "";
    }
  };
  const page = read("app/(app)/tugas/page.tsx");
  const list = read("components/tasks/task-list.tsx");
  const lib = read("lib/task-list.ts");
  rec("A sumber: tugas/page.tsx tidak membaca MOCK_TASKS/MOCK_PROJECTS langsung", !!page && !/MOCK_(TASKS|PROJECTS)/.test(page));
  rec("A sumber: task-list.tsx ada dan tidak membaca seed langsung", !!list && !/@\/data\/mock/.test(list));
  rec("A sumber: task-list.tsx tidak memakai fungsi mutasi store (daftar hanya baca)", !!list && !/(createTask|updateTask|setTask|addProjectMember|removeProjectMember|setProjectAdmin|updateProject|deleteProject)\b/.test(list));
  rec("A sumber: task-list.tsx dan lib/task-list.ts tidak memuat label status/tenggat sendiri (satu sumber labels.ts)", !!list && !!lib && !/"(Belum Dimulai|Dalam Progres|Terlambat|Jatuh tempo hari ini|Mendatang|Tanpa tenggat)"/.test(list + lib));
  rec("A sumber: lingkup dari getVisibleTasks + getVisibleProjects di lib/task-list.ts", /getVisibleTasks/.test(lib) && /getVisibleProjects/.test(lib));
  rec("A sumber: teks 'Belum ditugaskan' tidak lagi didefinisikan lokal di project-detail.tsx", !/const UNASSIGNED\s*=/.test(read("components/projects/project-detail.tsx")));
}

if (UNIT_ONLY) {
  finish();
  process.exit(results.failures.length ? 1 : 0);
}

// ================= B. Browser =================
const APP_PORT = 3540;
const BASE = `http://localhost:${APP_PORT}`;
const SESSION_KEY = "proyekin-demo-session";
const dev = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(APP_PORT)], { cwd: ROOT, stdio: "ignore" });
const browser = await createBrowser({ cdpPort: 9690 });
const { send, evaluate, setViewport, tap, pressKey } = browser;
const cleanup = () => {
  try {
    dev.kill();
  } catch {
    /* sudah berhenti */
  }
  browser.close();
};
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(130));
process.on("unhandledRejection", (error) => {
  console.error("GALAT:", error instanceof Error ? error.message : error);
  finish();
  process.exit(1);
});
await waitFor(async () => (await fetch(`${BASE}/masuk`)).ok, 120000, "dev server");

const axeSource = readFileSync(join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");
const AXE_RUN = `(async () => {
  const r = await axe.run({ exclude: [["nextjs-portal"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
  return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " :: " + (n.failureSummary || "").split("\\n").slice(0, 2).join(" | ")) }));
})()`;
async function checkAxe(label) {
  if (!(await evaluate(`typeof window.axe !== "undefined"`))) await evaluate(axeSource);
  const v = await evaluate(AXE_RUN);
  results.measurements[`axe ${label}`] = v;
  rec(`axe 0 pelanggaran: ${label}`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.join("; ")}`).join(" || "));
}
async function checkOverflow(label) {
  const o = await evaluate(`({ s: document.documentElement.scrollWidth, w: window.innerWidth })`);
  rec(`overflow halaman: ${label}`, o.s <= o.w + 1, `${o.s} <= ${o.w}`);
}
async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.data, "base64"));
}

// Pengamat: nama proyek terlarang yang PERNAH terlihat di <main> (kunci di sessionStorage).
await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `(() => { const check = () => { try { const banned = JSON.parse(sessionStorage.getItem("__bannedNames") || "[]"); if (!banned.length) return; const m = document.querySelector("main"); if (!m) return;
    const t = m.innerText || ""; const hit = banned.find((n) => t.includes(n)); if (hit) sessionStorage.setItem("__bannedSeen", hit); } catch {} };
    new MutationObserver(check).observe(document, { childList: true, subtree: true, attributes: true, characterData: true }); })();`,
});

async function navigate(path) {
  await send("Page.navigate", { url: `${BASE}${path}` });
  await waitFor(() => evaluate(`document.readyState === "complete"`), 90000, `muat ${path}`);
  await evaluate(`document.fonts.ready.then(() => true)`);
}
async function setSession(userId, banned = []) {
  await navigate("/masuk");
  await evaluate(`sessionStorage.clear(); sessionStorage.setItem(${q(SESSION_KEY)}, JSON.stringify({ userId: ${q(userId)}, loginAt: new Date().toISOString() })); sessionStorage.setItem("__bannedNames", ${q(JSON.stringify(banned))});`);
}
const ready = () =>
  waitFor(() => evaluate(`(() => { const d = document.querySelector('[data-slot="task-list"][data-state="ready"]'); return !!d && d.checkVisibility(); })()`), 30000, "daftar tugas siap").catch(() => false);
const READ = `(() => {
  const vis = (e) => !!e && e.checkVisibility();
  const rows = [...document.querySelectorAll('[data-slot="records-desktop"] tr[data-slot="task-row"]')].filter(vis);
  const cards = [...document.querySelectorAll('[data-slot="records-mobile"] [data-slot="task-card"]')].filter(vis);
  const state = ["task-empty", "task-filter-empty", "task-project-not-found"].find((s) => vis(document.querySelector('[data-slot="' + s + '"]'))) ?? (rows.length || cards.length ? "list" : "none");
  return {
    description: document.querySelector('[data-slot="task-list"] [data-slot="page-header"] p')?.innerText.trim() ?? null,
    count: document.querySelector('[data-slot="task-count"]')?.innerText.trim() ?? null,
    state,
    stateText: (() => { const s = ["task-empty", "task-filter-empty", "task-project-not-found"].map((x) => document.querySelector('[data-slot="' + x + '"]')).find(vis); return s ? s.innerText.replace(/\\s+/g, " ").trim() : null; })(),
    rows: rows.map((r) => r.getAttribute("data-task-id")),
    cards: cards.map((c) => c.getAttribute("data-task-id")),
    tableVisible: vis(document.querySelector('[data-slot="records-desktop"]')),
    cardsVisible: vis(document.querySelector('[data-slot="records-mobile"]')),
    filters: { proyek: document.querySelector("#filter-proyek")?.value ?? null, status: document.querySelector("#filter-status")?.value ?? null, tenggat: document.querySelector("#filter-tenggat")?.value ?? null },
    projectOptions: [...(document.querySelector("#filter-proyek")?.options ?? [])].map((o) => o.textContent.trim()),
    search: location.search,
    path: location.pathname,
  };
})()`;
const read = () => evaluate(READ);
const setFilter = async (id, value) => {
  const before = await evaluate(`location.search`);
  // Elemen tidak ada → kembali tanpa melempar, agar asersi berikutnya tetap berjalan dan gagal dengan sendirinya.
  const found = await evaluate(`(() => { const s = document.querySelector(${q(id)}); if (!s) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${q(value)}); s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  if (!found) return;
  await waitFor(async () => ((await evaluate(`location.search`)) !== before ? true : null), 10000, `URL berubah setelah filter ${id}`).catch(() => null);
  await waitFor(async () => (await evaluate(`!!document.querySelector('[data-slot="task-list"][data-state="ready"]')`)) || null, 10000, "siap setelah filter").catch(() => null);
};

const NOTICE_REF = "Status tenggat dihitung terhadap tanggal acuan demo 21 Maret 2026, bukan tanggal hari ini.";
// "Penanggung Jawab" sama dengan tabel tugas di detail proyek (konsistensi design system).
const HEADERS = ["Kode", "Judul", "Proyek", "Penanggung Jawab", "Status", "Prioritas", "Tenggat"];

// B1. HTML prerender: tanpa data tugas; teks memuat ada.
{
  const html = await (await fetch(`${BASE}/tugas`)).text();
  const titles = mock.MOCK_TASKS.map((t) => t.title).filter((t) => html.includes(t));
  rec("B HTML /tugas tanpa judul tugas (data dirender setelah sesi diketahui)", titles.length === 0, titles.join(" | "));
  rec("B HTML /tugas memuat teks memuat 'Memuat daftar tugas'", html.includes("Memuat daftar tugas"));
}

// B2. Desktop 1280 per persona.
await setViewport({ width: 1280, height: 900 });
const DESKTOP = [
  { key: "budi", id: U.budi, rows: ALL_SORTED, description: "6 tugas dalam lingkup akses Anda.", options: 6 },
  { key: "siti", id: U.siti, rows: ALL_SORTED, description: "6 tugas dalam lingkup akses Anda.", options: 3 },
  { key: "dewi", id: U.dewi, rows: ["t-002", "t-006"], description: "2 tugas yang ditugaskan kepada Anda.", options: 2 },
  { key: "rina", id: U.rina, rows: [], description: "0 tugas dalam lingkup akses Anda.", options: 1 },
];
for (const p of DESKTOP) {
  await setSession(p.id);
  await navigate("/tugas");
  await ready();
  const d = await read();
  results.measurements[`${p.key} 1280`] = d;
  rec(`B ${p.key} 1280: deskripsi lingkup`, d.description === p.description, q(d.description));
  rec(`B ${p.key} 1280: tabel terlihat, kartu tersembunyi`, p.rows.length ? d.tableVisible && !d.cardsVisible : !d.tableVisible && !d.cardsVisible, q([d.tableVisible, d.cardsVisible]));
  rec(`B ${p.key} 1280: baris ${q(p.rows)} (urutan presentasi)`, same(d.rows, p.rows), q(d.rows));
  rec(`B ${p.key} 1280: opsi filter proyek hanya dalam lingkup (${p.options - 1} proyek + Semua)`, d.projectOptions.length === p.options && d.projectOptions[0] === "Semua proyek", q(d.projectOptions));
  const notice = await evaluate(`[...document.querySelectorAll('[data-slot="demo-data-notice"]')].find((n) => n.checkVisibility())?.innerText.replace(/\\s+/g, " ") ?? ""`);
  rec(`B ${p.key} 1280: catatan data demo + acuan tanggal tampil`, notice.includes(NOTICE_REF) && notice.includes("memori tab ini"), notice);
  if (p.rows.length) {
    rec(`B ${p.key} 1280: jumlah 'Menampilkan ${p.rows.length} dari ${p.rows.length} tugas.'`, d.count === `Menampilkan ${p.rows.length} dari ${p.rows.length} tugas.`, q(d.count));
    const t = await evaluate(`(() => { const box = [...document.querySelectorAll('[data-slot="table-container"]')].find((b) => b.checkVisibility()); return { label: box.getAttribute("aria-label"), headers: [...box.querySelectorAll("th")].map((th) => th.textContent.trim()), scroll: box.scrollWidth > box.clientWidth + 1 }; })()`);
    rec(`B ${p.key} 1280: kolom tabel persis ${HEADERS.join(", ")} (tanpa Progres)`, same(t.headers, HEADERS), q(t.headers));
    rec(`B ${p.key} 1280: tabel bernama 'Tabel tugas' tanpa gulir horizontal`, t.label === "Tabel tugas" && !t.scroll, q(t));
  } else {
    rec(`B ${p.key} 1280: state kosong lingkup dengan penjelasan`, d.state === "task-empty" && d.stateText === "Belum ada tugas dalam lingkup Anda Tugas muncul di sini setelah dibuat di proyek yang Anda tangani atau ikuti.", q(d.stateText));
  }
  await checkOverflow(`${p.key} /tugas 1280`);
  await checkAxe(`${p.key} /tugas 1280`);
  await shot(`${p.key}-tugas-1280`);
}

// Isi baris Owner: nama dari relasi User, proyek, status/prioritas dari labels.ts, tenggat + lencana, tautan detail.
{
  await setSession(U.budi);
  await navigate("/tugas");
  await ready();
  const cells = await evaluate(`[...document.querySelectorAll('[data-slot="records-desktop"] tr[data-slot="task-row"]')].map((r) => ({ id: r.getAttribute("data-task-id"), cells: [...r.cells].map((c) => c.innerText.replace(/\\s+/g, " ").trim()), href: r.querySelector("a")?.getAttribute("href") }))`);
  results.measurements["budi baris"] = cells;
  const row = (id) => cells.find((r) => r.id === id);
  // Sel Proyek: kode di baris pertama, nama di bawahnya (innerText dinormalkan → "PRJ-001 Renovasi ...").
  rec("B budi: baris t-002 lengkap (kode, judul, proyek, penanggung jawab dari User, status, prioritas, tenggat Terlambat)", same(row("t-002")?.cells, ["TSK-002", "Pengecekan sistem kelistrikan lama", "PRJ-001 Renovasi Gedung Kantor Batam", "Dewi Lestari", "Dalam Progres", "Tinggi", "28 Feb 2026 Terlambat"]), q(row("t-002")?.cells));
  rec("B budi: baris t-001 Selesai tanpa lencana terlambat", same(row("t-001")?.cells, ["TSK-001", "Pembongkaran dinding partisi lantai 1", "PRJ-001 Renovasi Gedung Kantor Batam", "Ahmad Rizal", "Selesai", "Tinggi", "15 Feb 2026"]), q(row("t-001")?.cells));
  rec("B budi: tiap judul (6 baris) bertaut ke /tugas/[id]", cells.length === 6 && cells.every((r) => r.href === `/tugas/${r.id}`), q(cells.map((r) => r.href)));
  rec("B budi: tepat 2 lencana 'Terlambat'", (await evaluate(`[...document.querySelectorAll('[data-slot="records-desktop"] [data-deadline-state="OVERDUE"]')].filter((e) => e.checkVisibility()).length`)) === 2);

  // Filter lewat UI → URL; dimuat ulang; reset.
  await setFilter("#filter-proyek", "p-001");
  let d = await read();
  rec("B filter proyek p-001 → URL ?proyek=p-001 dan 4 baris", d.search === "?proyek=p-001" && same(d.rows, ["t-002", "t-003", "t-006", "t-001"]), q([d.search, d.rows]));
  rec("B jumlah diperbarui 'Menampilkan 4 dari 6 tugas.' (role=status)", d.count === "Menampilkan 4 dari 6 tugas." && (await evaluate(`document.querySelector('[data-slot="task-count"]')?.getAttribute("role")`)) === "status", q(d.count));
  await setFilter("#filter-status", "TODO");
  d = await read();
  rec("B filter proyek + status → URL ?proyek=p-001&status=TODO dan 2 baris", d.search === "?proyek=p-001&status=TODO" && same(d.rows, ["t-003", "t-006"]), q([d.search, d.rows]));
  await send("Page.reload");
  await waitFor(() => evaluate(`document.readyState === "complete"`), 60000, "muat ulang");
  await ready();
  d = await read();
  rec("B muat ulang URL yang sama: filter dan hasil dipertahankan (dapat dibagikan)", same(d.filters, { proyek: "p-001", status: "TODO", tenggat: "" }) && same(d.rows, ["t-003", "t-006"]), q([d.filters, d.rows]));
  const resetVisible = await evaluate(`(() => { const b = document.querySelector('[data-action="reset-task-filters"]'); if (!b || !b.checkVisibility()) return null; const r = b.getBoundingClientRect(); return { h: Math.round(r.height), text: b.textContent.trim() }; })()`);
  rec("B tombol 'Atur ulang filter' tampil saat filter aktif, tinggi >= 44px", !!resetVisible && resetVisible.text === "Atur ulang filter" && resetVisible.h >= 44, q(resetVisible));
  await evaluate(`document.querySelector('[data-action="reset-task-filters"]')?.click()`);
  await waitFor(async () => ((await evaluate(`location.search`)) === "" ? true : null), 10000, "reset").catch(() => null);
  d = await read();
  rec("B reset: URL /tugas tanpa query, semua filter 'Semua', 6 baris", d.search === "" && same(d.filters, { proyek: "", status: "", tenggat: "" }) && same(d.rows, ALL_SORTED), q([d.search, d.filters, d.rows]));
  rec("B reset: tombol reset tidak tampil tanpa filter aktif", !(await evaluate(`!!document.querySelector('[data-action="reset-task-filters"]')?.checkVisibility()`)));

  // Filter tanpa hasil.
  await navigate("/tugas?proyek=p-002&tenggat=OVERDUE");
  await ready();
  d = await read();
  rec("B filter tanpa hasil: state 'filter kosong' + aksi atur ulang", d.state === "task-filter-empty" && d.stateText === "Tidak ada tugas yang cocok dengan filter Ubah pilihan filter atau atur ulang untuk melihat semua tugas dalam lingkup Anda. Atur ulang filter", q(d.stateText));
  await checkAxe("budi filter kosong 1280");
  await shot("budi-tugas-filter-kosong-1280");

  // Selesai + Tenggat: pesan filter kosong menjelaskan sebabnya (review).
  await navigate("/tugas?status=DONE&tenggat=OVERDUE");
  await ready();
  d = await read();
  rec("B Selesai + Tenggat: filter kosong menjelaskan bahwa tugas Selesai tidak punya status tenggat", d.state === "task-filter-empty" && d.stateText?.includes("Tugas Selesai tidak memiliki status tenggat. Kosongkan pilihan Tenggat untuk melihat tugas yang sudah selesai."), q(d.stateText));

  // URL langsung dan nilai tidak dikenal.
  await navigate("/tugas?tenggat=OVERDUE");
  await ready();
  d = await read();
  rec("B URL langsung ?tenggat=OVERDUE: 2 baris terlambat, pilihan tenggat 'OVERDUE'", same(d.rows, ["t-002", "t-003"]) && d.filters.tenggat === "OVERDUE", q([d.rows, d.filters]));
  await navigate("/tugas?status=bogus");
  await ready();
  d = await read();
  rec("B ?status tidak dikenal diabaikan: 6 baris, pilihan status 'Semua'", same(d.rows, ALL_SORTED) && d.filters.status === "", q([d.rows, d.filters]));

  // Konsisten saat navigasi: buka detail dari daftar terfilter, lalu kembali.
  await navigate("/tugas?proyek=p-002");
  await ready();
  await evaluate(`document.querySelector('[data-slot="records-desktop"] tr[data-slot="task-row"] a')?.click()`);
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas/t-005" ? true : null), 15000, "buka detail").catch(() => null);
  rec("B klik judul membuka /tugas/t-005 (navigasi klien)", (await evaluate(`location.pathname`)) === "/tugas/t-005");
  await evaluate(`history.back()`);
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas" ? true : null), 15000, "kembali").catch(() => null);
  await ready();
  d = await read();
  rec("B kembali dari detail: URL ?proyek=p-002 dan filter tetap", d.search === "?proyek=p-002" && d.filters.proyek === "p-002" && same(d.rows, ["t-005", "t-004"]), q([d.search, d.filters, d.rows]));

  // Keyboard: filter dapat dicapai dan fokus terlihat.
  // Penanda fokus dibandingkan dengan keadaan TANPA fokus (box-shadow bawaan kontrol tidak boleh dianggap cincin fokus).
  const styleOf = `(() => { const el = document.querySelector("#filter-proyek"); if (!el) return null; const s = getComputedStyle(el); return { outline: s.outlineStyle + " " + s.outlineWidth, shadow: s.boxShadow, border: s.borderColor }; })()`;
  // Dicapai dengan tombol Tab sungguhan (fokus programatik setelah klik tidak memicu :focus-visible di Chrome).
  await evaluate(`document.activeElement?.blur()`);
  const idle = await evaluate(styleOf);
  for (let i = 0; i < 40 && (await evaluate(`document.activeElement?.id`)) !== "filter-proyek"; i++) await pressKey("Tab");
  const focused = await evaluate(styleOf);
  const focusId = await evaluate(`document.activeElement.id`);
  rec("B keyboard: select proyek dapat difokus dan penanda fokus berbeda dari keadaan tanpa fokus", focusId === "filter-proyek" && !same(idle, focused), q({ idle, focused }));
  await pressKey("Tab");
  rec("B keyboard: Tab berikutnya ke select status", (await evaluate(`document.activeElement.id`)) === "filter-status");
  // WCAG 3.2.2/2.4.3 (accessibility-review): mengganti pilihan dengan keyboard memperbarui URL dan hasil di tempat, dan fokus
  // TETAP di select (pengguna keyboard tidak terlempar ke awal halaman).
  const beforeKey = await evaluate(`location.search`);
  await pressKey("ArrowDown");
  await waitFor(async () => ((await evaluate(`location.search`)) !== beforeKey ? true : null), 10000, "URL berubah lewat keyboard").catch(() => null);
  await waitFor(async () => (await evaluate(`!!document.querySelector('[data-slot="task-list"][data-state="ready"]')`)) || null, 10000, "siap").catch(() => null);
  const kb = await read();
  rec("B keyboard: ArrowDown pada Status memfilter (URL ?proyek=p-002&status=TODO, 1 baris) dan fokus tetap di select Status",
    kb.search === "?proyek=p-002&status=TODO" && same(kb.rows, ["t-005"]) && (await evaluate(`document.activeElement?.id`)) === "filter-status",
    q([kb.search, kb.rows, await evaluate(`document.activeElement?.id`)]));
  const labelled = await evaluate(`["filter-proyek", "filter-status", "filter-tenggat"].map((id) => document.querySelector('label[for="' + id + '"]')?.textContent.trim() ?? null)`);
  rec("B filter berlabel Proyek, Status, Tenggat", same(labelled, ["Proyek", "Status", "Tenggat"]), q(labelled));
}

// B3. Tidak ditemukan: proyek di luar lingkup dan proyek tidak ada → pesan netral yang sama, tanpa kebocoran nama.
{
  const P2 = "Pembangunan Gudang Logistik Tanjung Pinang";
  const texts = [];
  for (const proj of ["p-002", "p-999"]) {
    await setSession(U.dewi, [P2, "PRJ-002"]);
    await navigate(`/tugas?proyek=${proj}`);
    await ready();
    const d = await read();
    texts.push(d.stateText);
    rec(`B dewi ?proyek=${proj}: '${NOT_FOUND_TEXT}' tanpa daftar`, d.state === "task-project-not-found" && d.stateText?.startsWith(NOT_FOUND_TEXT) && d.rows.length === 0 && d.cards.length === 0, q(d.stateText));
    rec(`B dewi ?proyek=${proj}: nama/kode proyek di luar lingkup tidak pernah terlihat`, !(await evaluate(`sessionStorage.getItem("__bannedSeen")`)), String(await evaluate(`sessionStorage.getItem("__bannedSeen")`)));
    rec(`B dewi ?proyek=${proj}: opsi proyek hanya 'Semua proyek' + PRJ-001`, same(d.projectOptions, ["Semua proyek", "PRJ-001 · Renovasi Gedung Kantor Batam"]), q(d.projectOptions));
  }
  rec("B pesan untuk proyek di luar lingkup dan proyek tidak ada identik", texts[0] === texts[1] && !!texts[0], q(texts));
  // axe dan tangkapan diambil SAAT state tidak ditemukan masih tampil (halaman ?proyek=p-999 dari iterasi terakhir).
  rec("B state 'tidak ditemukan' masih tampil saat axe/tangkapan", (await read()).state === "task-project-not-found");
  await checkAxe("dewi tidak ditemukan 1280");
  await shot("dewi-tugas-tidak-ditemukan-1280");
  // Kontrol positif: pengamat yang sama HARUS mendeteksi nama proyek yang memang tampil (PRJ-001 untuk Dewi), agar hasil
  // "tidak pernah terlihat" di atas bermakna.
  await setSession(U.dewi, ["PRJ-001"]);
  await navigate("/tugas");
  await ready();
  rec("B kontrol positif: pengamat kebocoran mendeteksi kode proyek yang memang tampil", (await evaluate(`sessionStorage.getItem("__bannedSeen")`)) === "PRJ-001");
  await setSession(U.siti);
  await navigate("/tugas?proyek=p-003");
  await ready();
  const s = await read();
  rec("B siti ?proyek=p-003 (bukan proyeknya): tidak ditemukan", s.state === "task-project-not-found" && s.stateText?.startsWith(NOT_FOUND_TEXT), q(s.stateText));
  // Review: mengubah Status saat proyek di URL tidak valid membuang proyek itu (tidak terkunci pada "tidak ditemukan").
  await setFilter("#filter-status", "IN_PROGRESS");
  const after = await read();
  rec("B siti: ubah Status dari keadaan tidak ditemukan → ?status=IN_PROGRESS tanpa proyek, daftar tampil", after.search === "?status=IN_PROGRESS" && after.state === "list" && same(after.rows, ["t-002", "t-004"]), q([after.search, after.state, after.rows]));
}

// B4. Tugas runtime (hook uji development U4-7): jatuh tempo hari ini tampil setelah yang terlambat.
{
  await setSession(U.budi);
  await navigate("/tugas");
  await ready();
  const hook = await waitFor(() => evaluate(`typeof window.__PROYEKIN_TEST__?.createTask === "function"`), 30000, "hook").catch(() => false);
  rec("B hook uji development tersedia", hook);
  if (hook) {
    await evaluate(`window.__PROYEKIN_TEST__.createTask({ projectId: "p-003", title: "Survei titik akses", status: "TODO", priority: "MEDIUM", dueDate: "2026-03-21", progress: 0 }).id`);
    await waitFor(async () => ((await read()).rows.length === 7 ? true : null), 10000, "tugas runtime").catch(() => null);
    const d = await read();
    rec("B tugas runtime (21 Mar 2026) muncul di posisi ke-3, setelah 2 tugas terlambat", same(d.rows, ["t-002", "t-003", "t-007", "t-005", "t-006", "t-004", "t-001"]), q(d.rows));
    const cells = await evaluate(`[...(document.querySelector('tr[data-task-id="t-007"]')?.cells ?? [])].map((c) => c.innerText.replace(/\\s+/g, " ").trim())`);
    rec("B tugas runtime: lencana 'Jatuh tempo hari ini' dan 'Belum ditugaskan'", cells[3] === "Belum ditugaskan" && cells[6] === "21 Mar 2026 Jatuh tempo hari ini", q(cells));
    rec("B jumlah diperbarui tanpa muat ulang 'Menampilkan 7 dari 7 tugas.'", d.count === "Menampilkan 7 dari 7 tugas.", q(d.count));
    const wide = await evaluate(`(() => { const box = [...document.querySelectorAll('[data-slot="table-container"]')].find((b) => b.checkVisibility()); return box ? { scroll: box.scrollWidth, client: box.clientWidth } : null; })()`);
    rec("B tabel 1280 tetap tanpa gulir horizontal dengan lencana terpanjang 'Jatuh tempo hari ini'", !!wide && wide.scroll <= wide.client + 1, q(wide));
    await checkOverflow("budi /tugas runtime 1280");
    await shot("budi-tugas-runtime-1280");
  }
}

// B5. Mobile 375 (mobile + sentuhan): Mandor dan Anggota Tim.
await setViewport({ width: 375, height: 800, mobile: true, touch: true });
for (const p of [
  { key: "ahmad", id: U.ahmad, cards: ALL_SORTED },
  { key: "dewi", id: U.dewi, cards: ["t-002", "t-006"] },
]) {
  await setSession(p.id);
  await navigate("/tugas");
  await ready();
  const d = await read();
  results.measurements[`${p.key} 375`] = d;
  rec(`B ${p.key} 375: kartu terlihat, tabel tersembunyi`, d.cardsVisible && !d.tableVisible);
  rec(`B ${p.key} 375: kartu ${q(p.cards)} (urutan presentasi)`, same(d.cards, p.cards), q(d.cards));
  const geo = await evaluate(`(() => {
    if (!document.querySelector("#filter-proyek")) return { cards: [], sel: [] };
    const cards = [...document.querySelectorAll('[data-slot="records-mobile"] [data-slot="task-card"]')].filter((c) => c.checkVisibility());
    const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) }; };
    const sel = ["#filter-proyek", "#filter-status", "#filter-tenggat"].map((s) => { const e = document.querySelector(s); return { ...r(e), font: parseFloat(getComputedStyle(e).fontSize) }; });
    return { cards: cards.map((c) => ({ ...r(c), links: c.querySelectorAll("a").length, href: c.querySelector("a")?.getAttribute("href"), hoverOnly: c.querySelectorAll("[class*='group-hover']").length, text: c.innerText.replace(/\\s+/g, " ") })), sel };
  })()`);
  results.measurements[`${p.key} 375 geometri`] = geo;
  rec(`B ${p.key} 375: satu kolom (lebar dan x sama, di dalam viewport)`, geo.cards.length === p.cards.length && geo.cards.every((c) => c.x === geo.cards[0].x && c.w === geo.cards[0].w && c.right <= 375), q(geo.cards.map((c) => `${c.x}/${c.w}`)));
  rec(`B ${p.key} 375: tiap kartu satu tautan ke /tugas/[id] (seluruh kartu area sentuh >= 44px), tanpa aksi hover-only`, geo.cards.length === p.cards.length && geo.cards.every((c, i) => c.links === 1 && c.href === `/tugas/${p.cards[i]}` && c.h >= 44 && c.hoverOnly === 0), q(geo.cards.map((c) => [c.links, c.href, c.h])));
  rec(`B ${p.key} 375: kartu memuat proyek, penanggung jawab, status, dan progres berlabel '(data demo)'`, geo.cards.length === p.cards.length && geo.cards.every((c) => c.text.includes("PRJ-00") && c.text.includes("Penanggung jawab:") && /(Belum Dimulai|Dalam Progres|Selesai)/.test(c.text) && c.text.includes("(data demo)")), q(geo.cards.map((c) => c.text.slice(0, 160))));
  rec(`B ${p.key} 375: filter native ditumpuk (x sama, y naik), tinggi >= 44px, font >= 16px`, geo.sel.length === 3 && geo.sel.every((s) => s.x === geo.sel[0].x && s.h >= 44 && s.font >= 16) && geo.sel[1].y > geo.sel[0].y && geo.sel[2].y > geo.sel[1].y, q(geo.sel));
  const pg = await evaluate(`[...document.querySelectorAll('[data-slot="records-mobile"] [data-slot="task-progress"]')].filter((e) => e.checkVisibility()).map((cell) => {
    const bar = cell.querySelector('[role="progressbar"]').getBoundingClientRect();
    const rects = [...cell.querySelectorAll("span")].filter((s) => /%|data demo/.test(s.textContent)).map((s) => s.getBoundingClientRect());
    const overlap = rects.length === 2 && !(rects[0].right <= rects[1].left || rects[1].right <= rects[0].left || rects[0].bottom <= rects[1].top || rects[1].bottom <= rects[0].top);
    return { bar: Math.round(bar.width), spans: rects.length, overlap };
  })`);
  rec(`B ${p.key} 375: progres kartu tidak terjepit (bar >= 48px) dan persen tidak menimpa '(data demo)'`, pg.length === p.cards.length && pg.every((g) => g.bar >= 48 && g.spans === 2 && !g.overlap), q(pg));
  await checkOverflow(`${p.key} /tugas 375`);
  await checkAxe(`${p.key} /tugas 375`);
  await shot(`${p.key}-tugas-375`);
}
// Ketuk kartu → detail tanpa muat ulang (Anggota Tim).
{
  await evaluate(`window.__u48Mark = "m1"`);
  await tap('[data-slot="records-mobile"] [data-task-id="t-006"] a').catch(() => null);
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas/t-006" ? true : null), 15000, "ketuk kartu").catch(() => null);
  rec("B dewi 375: ketuk kartu membuka /tugas/t-006 tanpa muat ulang dokumen", (await evaluate(`location.pathname`)) === "/tugas/t-006" && (await evaluate(`window.__u48Mark === "m1"`)));
}
// Rina 375: kosong.
{
  await setSession(U.rina);
  await navigate("/tugas");
  await ready();
  const d = await read();
  rec("B rina 375: state kosong lingkup, tanpa kartu", d.state === "task-empty" && d.cards.length === 0, q(d.stateText));
  await checkOverflow("rina /tugas 375");
  await checkAxe("rina /tugas 375");
  await shot("rina-tugas-375");
}

// B6. 768 (tablet): Siti.
await setViewport({ width: 768, height: 1024 });
{
  await setSession(U.siti);
  await navigate("/tugas");
  await ready();
  const d = await read();
  rec("B siti 768: kartu (bukan tabel), urutan presentasi", d.cardsVisible && !d.tableVisible && same(d.cards, ALL_SORTED), q(d.cards));
  const lefts = await evaluate(`[...new Set([...document.querySelectorAll('[data-slot="records-mobile"] [data-slot="task-card"]')].map((c) => Math.round(c.getBoundingClientRect().left)))]`);
  rec("B siti 768: dua kolom kartu", lefts.length === 2, q(lefts));
  await checkOverflow("siti /tugas 768");
  await checkAxe("siti /tugas 768");
  await shot("siti-tugas-768");
}

// B7. Regresi U4-5 dan konsumen TaskCard: progres berlabel "(data demo)" di detail proyek (tabel 1280 dan kartu 375).
{
  await setViewport({ width: 1280, height: 900 });
  await setSession(U.budi);
  await navigate("/proyek/p-001?tab=tugas");
  await waitFor(() => evaluate(`!!document.querySelector('[data-detail="found"]')?.checkVisibility()`), 30000, "detail proyek").catch(() => null);
  await evaluate(`document.querySelector('[data-tab="tugas"]')?.click()`);
  await waitFor(() => evaluate(`[...document.querySelectorAll('[data-slot="project-task-table"] tr[data-slot="project-task-row"]')].some((r) => r.checkVisibility())`), 15000, "tabel tugas proyek").catch(() => null);
  const prog = await evaluate(`[...document.querySelectorAll('[data-slot="project-task-table"] tr[data-slot="project-task-row"]')].filter((r) => r.checkVisibility()).map((r) => r.cells[r.cells.length - 1].innerText.replace(/\\s+/g, " ").trim())`);
  rec("B detail proyek 1280: tiap sel progres tabel tugas berlabel '(data demo)'", prog.length === 4 && prog.every((t) => /^\d+% \(data demo\)$/.test(t)), q(prog));
  const aria = await evaluate(`[...document.querySelectorAll('[data-slot="project-task-table"] [role="progressbar"]')].filter((e) => e.checkVisibility()).map((e) => e.getAttribute("aria-label"))`);
  rec("B detail proyek 1280: nama progressbar menyebut data demo untuk pembaca layar", aria.length === 4 && aria.every((a) => a.endsWith("(data demo)")), q(aria));
  // Geometri (temuan review): bar tidak terjepit dan persen tidak menimpa label "(data demo)".
  const geo = await evaluate(`[...document.querySelectorAll('[data-slot="project-task-table"] [data-slot="task-progress"]')].filter((e) => e.checkVisibility()).map((cell) => {
    const bar = cell.querySelector('[role="progressbar"]').getBoundingClientRect();
    const spans = [...cell.querySelectorAll("span")].filter((s) => /%|data demo/.test(s.textContent));
    const rects = spans.map((s) => s.getBoundingClientRect());
    const overlap = rects.length === 2 && !(rects[0].right <= rects[1].left || rects[1].right <= rects[0].left || rects[0].bottom <= rects[1].top || rects[1].bottom <= rects[0].top);
    return { bar: Math.round(bar.width), spans: rects.length, overlap };
  })`);
  rec("B detail proyek 1280: bar progres >= 48px dan persen tidak menimpa '(data demo)'", geo.length === 4 && geo.every((g) => g.bar >= 48 && g.spans === 2 && !g.overlap), q(geo));
  await checkAxe("budi detail proyek tab tugas 1280");
  await setViewport({ width: 375, height: 800, mobile: true, touch: true });
  await navigate("/proyek/p-001");
  await waitFor(() => evaluate(`!!document.querySelector('[data-detail="found"]')?.checkVisibility()`), 30000, "detail proyek 375").catch(() => null);
  await evaluate(`document.querySelector('[data-tab="tugas"]')?.click()`);
  await waitFor(() => evaluate(`[...document.querySelectorAll('[data-slot="project-task-cards"] [data-slot="task-card"]')].some((c) => c.checkVisibility())`), 15000, "kartu tugas proyek").catch(() => null);
  const cardsProg = await evaluate(`[...document.querySelectorAll('[data-slot="project-task-cards"] [data-slot="task-card"]')].filter((c) => c.checkVisibility()).map((c) => c.innerText.includes("(data demo)"))`);
  rec("B detail proyek 375: TaskCard berlabel '(data demo)' pada progres", cardsProg.length === 4 && cardsProg.every(Boolean), q(cardsProg));
  await checkOverflow("budi detail proyek tab tugas 375");
  await checkAxe("budi detail proyek tab tugas 375");
  await shot("budi-detail-proyek-tugas-375");
  // Style guide: contoh TaskCard tetap valid.
  await navigate("/style-guide");
  await waitFor(() => evaluate(`!!document.querySelector('[data-slot="task-card"]')`), 30000, "style guide").catch(() => null);
  const sg = await evaluate(`[...document.querySelectorAll('[data-slot="task-card"]')].map((c) => c.innerText.includes("(data demo)"))`);
  rec("B style guide: semua contoh TaskCard berlabel '(data demo)'", sg.length > 0 && sg.every(Boolean), q(sg));
}

await evaluate(`sessionStorage.clear()`);
finish();
cleanup();
process.exit(results.failures.length ? 1 : 0);
