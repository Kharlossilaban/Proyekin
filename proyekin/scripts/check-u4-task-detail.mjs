// Pemeriksaan U4-9 Part 1: detail tugas /tugas/[taskId] (keputusan Owner 2026-11-17). Tampilan baca; sejak Part 2 (2026-11-17) pelaku yang
// BERWENANG juga mendapat tepat satu kontrol ubah STATUS (select + tombol Simpan, diuji di check-u4-task-status.mjs). Untuk pelaku tanpa wewenang
// dan proyek Arsip tetap TANPA kontrol apa pun; tidak pernah ada slider/input progres.
// A (tanpa browser): lingkup lihat tugas per persona (canViewTask/getVisibleTasks), proyek tanpa Admin principal, proyek Arsip,
//   Guest/aktor kosong, label (labels.ts), dan pemeriksaan sumber (tanpa mutasi, tanpa input/slider, tanpa seed langsung,
//   tanpa hook uji baru, tanpa salinan aturan role, tanpa warna mentah).
// B (Chrome via CDP, dev server): isi detail per persona (kode, judul, deskripsi, proyek, penanggung jawab, status, prioritas,
//   tanggal mulai, tenggat, progres "(data demo)"), tugas di luar lingkup dan ID tidak dikenal = state not-found IDENTIK tanpa
//   kebocoran judul, tugas runtime lewat navigasi klien (spike dev + hook uji U4-7 yang sudah ada) termasuk proyek Arsip hanya
//   baca, tidak ada kontrol ubah, responsif 375 (mobile + sentuhan) / 768 / 1280, overflow, target sentuh 44px, axe.
// Nilai harapan ditulis LITERAL (bukan dihitung dari access.ts). Representasi UI mock, BUKAN otorisasi.
// Guest di browser dicakup check:u4-access (URL langsung /tugas/t-001 → akses ditolak); di sini Guest diuji pada logika (A).
// Jalankan: npm run check:u4-task-detail [-- <folder-bukti>] [--unit-only]
import "./lib/register-ts.mjs";

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { createBrowser, sleep, waitFor } from "./lib/cdp.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const UNIT_ONLY = args.includes("--unit-only");
const OUT = resolve(args.find((a) => !a.startsWith("--")) ?? join(ROOT, ".u4-task-detail-check"));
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

const U = { budi: "u-001", siti: "u-002", ahmad: "u-003", dewi: "u-004", eko: "u-005", rina: "u-006" };
const ALL_TASKS = ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"];
const NOT_FOUND_TITLE = "Tugas tidak ditemukan";

// ================= A. Logika akses (tanpa browser) =================
const load = (rel) => import(pathToFileURL(join(ROOT, "src", rel)).href);
const mock = await load("data/mock.ts");
const store = await load("lib/mock-store.ts");
const access = await load("lib/access.ts");
const labels = await load("lib/labels.ts");
const user = (id) => mock.MOCK_USERS.find((u) => u.id === id);
const seed = () => ({ users: store.SEED.users, projects: store.SEED.projects, members: store.SEED.members, tasks: store.SEED.tasks });
const GUEST = { id: "u-guest", name: "Tamu", email: "t@x", role: "GUEST" };
const eq = (label, actual, expected) => rec(`A ${label}`, same(actual, expected), `diharapkan ${q(expected)}, hasil ${q(actual)}`);

{
  const data = seed();
  const visible = (actor, d = data) => d.tasks.filter((t) => access.canViewTask(actor, t, d)).map((t) => t.id);
  eq("Owner melihat semua 6 tugas", visible(user(U.budi)), ALL_TASKS);
  eq("Siti (Admin principal p-001, p-002) melihat semua 6 tugas", visible(user(U.siti)), ALL_TASKS);
  eq("Rina (Admin Kantor tanpa proyek) tidak melihat tugas apa pun", visible(user(U.rina)), []);
  eq("Ahmad (Mandor p-001, p-002) melihat semua 6 tugas proyek anggotanya (G5)", visible(user(U.ahmad)), ALL_TASKS);
  eq("Eko (Mandor p-001, p-002) melihat semua 6 tugas", visible(user(U.eko)), ALL_TASKS);
  eq("Dewi (Anggota Tim) hanya tugas miliknya t-002 dan t-006 (J5)", visible(user(U.dewi)), ["t-002", "t-006"]);
  eq("Guest tidak melihat tugas apa pun", visible(GUEST), []);
  eq("tanpa aktor (null/undefined) tidak melihat tugas apa pun", [visible(null), visible(undefined)], [[], []]);
  eq("getVisibleTasks sejalan dengan canViewTask untuk semua persona", [U.budi, U.siti, U.rina, U.ahmad, U.eko, U.dewi].map((id) => access.getVisibleTasks(user(id), data).map((t) => t.id)), [ALL_TASKS, ALL_TASKS, [], ALL_TASKS, ALL_TASKS, ["t-002", "t-006"]]);
  eq("bagian Tugas: Guest ditolak, empat role lain boleh", ["OWNER", "ADMIN", "MANDOR", "ANGGOTA", "GUEST"].map((role) => access.canAccessSection({ ...GUEST, role }, "tugas")), [true, true, true, true, false]);

  // Proyek tanpa Admin principal (p-003): hanya Owner. Proyek Arsip (p-005): lingkup sama, tetapi tidak ada mutasi.
  const extra = [
    { id: "t-007", code: "TSK-007", projectId: "p-003", title: "Uji tanpa Admin", status: "TODO", priority: "LOW", progress: 0 },
    { id: "t-008", code: "TSK-008", projectId: "p-005", title: "Uji Arsip", status: "IN_PROGRESS", priority: "HIGH", assigneeId: "u-004", progress: 40 },
    { id: "t-009", code: "TSK-009", projectId: "p-001", title: "Milik Ahmad", status: "TODO", priority: "LOW", assigneeId: "u-003", progress: 0 },
  ];
  const runtime = { ...data, tasks: [...data.tasks, ...extra], members: [...data.members, { projectId: "p-005", userId: "u-003" }, { projectId: "p-005", userId: "u-004" }] };
  eq("runtime: Owner melihat tugas proyek tanpa Admin (t-007) dan Arsip (t-008)", visible(user(U.budi), runtime).filter((id) => ["t-007", "t-008"].includes(id)), ["t-007", "t-008"]);
  eq("runtime: Siti TIDAK melihat t-007 (p-003 tanpa Admin principal) maupun t-008 (p-005 bukan proyeknya)", visible(user(U.siti), runtime).filter((id) => ["t-007", "t-008"].includes(id)), []);
  eq("runtime: Ahmad (anggota p-005) melihat t-008, tidak melihat t-007 (bukan anggota p-003)", visible(user(U.ahmad), runtime).filter((id) => ["t-007", "t-008"].includes(id)), ["t-008"]);
  eq("runtime: Dewi (anggota p-005) melihat t-008 miliknya, bukan t-009 milik Ahmad di p-001", visible(user(U.dewi), runtime).filter((id) => ["t-008", "t-009"].includes(id)), ["t-008"]);
  rec("A proyek Arsip (p-005) hanya baca: tidak ada izin ubah/status/tugas ulang/tambah untuk siapa pun (detail tetap dapat dibuka)", [U.budi, U.siti, U.ahmad, U.dewi].every((id) => {
    const t = runtime.tasks.find((x) => x.id === "t-008");
    const a = user(id);
    return !access.canEditTask(a, t, runtime) && !access.canChangeTaskStatus(a, t, runtime) && !access.canReassignTask(a, t, runtime);
  }) && access.isProjectReadOnly(runtime.projects.find((p) => p.id === "p-005")));
  rec("A tugas dengan proyek yang tidak ada: tidak terlihat oleh siapa pun (termasuk Owner)", !access.canViewTask(user(U.budi), { id: "t-x", code: "TSK-X", projectId: "p-404", title: "x", status: "TODO", priority: "LOW", progress: 0 }, data));
  eq("tidak ada hapus tugas untuk role mana pun (J6)", access.canDeleteTask(), false);

  // Label: satu sumber labels.ts.
  eq("label progres menyebut '(data demo)'", labels.TASK_DETAIL_TEXT.fieldProgress, "Progres (data demo)");
  eq("label field detail tugas (kode tugas hanya di header, tanpa label field Kode)", [labels.TASK_DETAIL_TEXT.fieldStatus, labels.TASK_DETAIL_TEXT.fieldPriority, labels.TASK_DETAIL_TEXT.fieldProject, labels.TASK_DETAIL_TEXT.fieldAssignee, labels.TASK_DETAIL_TEXT.fieldStartDate, labels.TASK_DETAIL_TEXT.fieldDueDate, labels.TASK_DETAIL_TEXT.fieldDescription], ["Status", "Prioritas", "Proyek", "Penanggung jawab", "Tanggal mulai", "Tenggat", "Deskripsi"]);
  eq("label penanda proyek Arsip", labels.TASK_DETAIL_TEXT.readOnlyBadge, "Hanya baca");
  rec("A label: tidak ada label field 'Kode' yang tersisa di TASK_DETAIL_TEXT", !("fieldCode" in labels.TASK_DETAIL_TEXT));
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
  const detail = read("components/tasks/task-detail.tsx");
  const page = read("app/(app)/tugas/[taskId]/page.tsx");
  const notFoundPage = read("app/(app)/tugas/[taskId]/not-found.tsx");
  const code = detail.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  rec("A sumber: task-detail.tsx ada dan memakai getVisibleTasks + canViewTask + canAccessSection (access.ts)", !!detail && /getVisibleTasks/.test(code) && /canViewTask/.test(code) && /canAccessSection/.test(code));
  rec("A sumber: task-detail.tsx tidak membaca seed langsung (@/data/mock)", !!detail && !/@\/data\/mock/.test(code));
  rec("A sumber: task-detail.tsx tidak memuat kontrol atau mutasi sendiri (mutasi status hanya di TaskStatusField; tanpa onChange/onSubmit/form)", !!detail && !/(createTask|updateTask|setTask|assignTask|addProjectMember|removeProjectMember|setProjectAdmin|updateProject|deleteProject)\b/.test(code) && !/\bon(Change|Submit|Input)\b|<form|<Input|<Select|<Textarea|<Button|<input|<select|<textarea|type="range"|Slider/.test(code));
  rec("A sumber: progres tidak dihitung dari status (tanpa status → progres di komponen)", !!detail && !/progress\s*[:=]\s*[^;]*status|status[^;\n]*\?[^;\n]*progress/i.test(code) && /value=\{task\.progress\}/.test(code));
  rec("A sumber: label dari labels.ts (tanpa peta status/prioritas/tenggat lokal, tanpa teks 'Belum Dimulai'/'Terlambat' literal)", !!detail && !/"(Belum Dimulai|Dalam Progres|Selesai|Terlambat|Tinggi|Sedang|Rendah)"/.test(code) && /TASK_DETAIL_TEXT/.test(code) && /TASK_STATUS_LABELS/.test(code) && /TASK_PRIORITY_LABELS/.test(code));
  rec("A sumber: tanpa warna mentah (hex/palet default) di task-detail.tsx", !!detail && !/#[0-9a-fA-F]{3,8}\b|\b(?:bg|text|border)-(?:red|green|blue|orange|amber|gray|slate|zinc|white|black)(?:-\d{2,3})?\b/.test(code));
  rec("A sumber: tanpa role/persona/teks di luar scope ('Tukang', 'Project Manager') di detail tugas dan label barunya", !/Tukang|Project Manager/i.test(detail + notFoundPage + read("lib/labels.ts").slice(read("lib/labels.ts").indexOf("U4-9: detail tugas"))));
  rec("A sumber: tanpa salinan literal role di task-detail.tsx (aturan hanya di access.ts)", !/"(OWNER|ADMIN|MANDOR|ANGGOTA|GUEST)"/.test(code));
  rec("A sumber: page.tsx tetap generateStaticParams dari seed (pola U4-0) dan tidak membaca seed untuk isi", /generateStaticParams/.test(page) && /MOCK_TASKS\.map/.test(page) && /<TaskDetail taskId=\{taskId\}/.test(page));
  rec("A sumber: not-found tugas memakai teks netral dari labels.ts (tanpa kode atau ID tugas)", /TASK_DETAIL_TEXT\.notFoundDescription/.test(notFoundPage) && !/taskId|task\./.test(notFoundPage));
  const hookDiff = spawnSync("git", ["diff", "--quiet", "HEAD", "--", "src/lib/use-mock-store.ts", "src/lib/access.ts", "src/types/index.ts", "src/data/mock.ts"], { cwd: ROOT });
  // Catatan Part 2: mock-store.ts dan dev-test-hooks.ts sengaja berubah (changeTaskStatus); batasannya dijaga di check-u4-task-status.mjs.
  rec("A model Task/seed, access.ts, dan use-mock-store.ts tidak diubah (diff terhadap HEAD kosong)", hookDiff.status === 0, `exit ${hookDiff.status}`);
  const publicDebug = spawnSync("git", ["ls-files", "--others", "--exclude-standard", "--", "src/app"], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
  rec("A tidak ada route baru di src/app (tanpa route debug publik)", publicDebug === "", publicDebug);
}

if (UNIT_ONLY) {
  finish();
  process.exit(results.failures.length ? 1 : 0);
}

// ================= B. Browser =================
const APP_PORT = 3550;
const BASE = `http://localhost:${APP_PORT}`;
const SESSION_KEY = "proyekin-demo-session";
const dev = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(APP_PORT)], { cwd: ROOT, stdio: "ignore" });
const browser = await createBrowser({ cdpPort: 9700 });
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
// Pemanasan (sinkronisasi infrastruktur, bukan asersi): `next dev` mengompilasi rute dan potongan JS klien saat kunjungan pertama; buka halaman detail sekali
// dengan batas longgar dan tunggu sampai terhidrasi, agar langkah yang diukur (batas 90 dtk) tidak terhenti oleh kompilasi pertama.
await send("Page.navigate", { url: `${BASE}/tugas/t-001` });
await waitFor(() => evaluate(`!!document.querySelector('[data-detail="found"]') && [...document.querySelectorAll('[data-detail="found"]')].some((e) => e.checkVisibility())`), 240000, "pemanasan rute detail tugas").catch(() => null);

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

// Pengamat: teks terlarang yang PERNAH terlihat di <main> (kunci di sessionStorage).
await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `(() => { const check = () => { try { const banned = JSON.parse(sessionStorage.getItem("__bannedNames") || "[]"); if (!banned.length) return; const m = document.querySelector("main"); if (!m) return;
    const t = m.innerText || ""; const hit = banned.find((n) => t.includes(n)); if (hit) sessionStorage.setItem("__bannedSeen", hit); } catch {} };
    new MutationObserver(check).observe(document, { childList: true, subtree: true, attributes: true, characterData: true }); })();`,
});

async function navigate(path) {
  // Penanda di dokumen LAMA: hilang hanya bila dokumen baru benar-benar menggantikannya (readyState dokumen lama/about:blank
  // sudah "complete" sehingga tidak cukup untuk memastikan navigasi selesai).
  await evaluate(`window.__navMark = 1`).catch(() => null);
  await send("Page.navigate", { url: `${BASE}${path}` });
  await waitFor(() => evaluate(`window.__navMark === undefined && location.href.startsWith(${q(BASE)}) && document.readyState === "complete"`), 90000, `muat ${path}`);
  await evaluate(`document.fonts.ready.then(() => true)`);
}
async function setSession(userId, banned = []) {
  await navigate("/masuk");
  await evaluate(`sessionStorage.clear(); sessionStorage.setItem(${q(SESSION_KEY)}, JSON.stringify({ userId: ${q(userId)}, loginAt: new Date().toISOString() })); sessionStorage.setItem("__bannedNames", ${q(JSON.stringify(banned))});`);
}
/** Hasil akhir halaman detail: found | not-found | denied | timeout. */
const outcome = () =>
  waitFor(
    () =>
      evaluate(`(() => {
        if (location.pathname === "/akses-ditolak" && document.querySelector("h1")?.textContent === "Akses tidak tersedia") return "denied";
        const vis = (sel) => [...document.querySelectorAll(sel)].some((e) => e.checkVisibility());
        if (vis('[data-detail="not-found"]')) return "not-found";
        if (vis('[data-detail="found"]')) return "found";
        return null;
      })()`),
    25000,
    "hasil detail",
  ).catch(() => "timeout");
const open = async (path) => {
  await navigate(path);
  return outcome();
};

const READ = `(() => {
  const vis = (e) => !!e && e.checkVisibility();
  const root = [...document.querySelectorAll('[data-detail="found"]')].find(vis);
  if (!root) return null;
  const fields = {};
  root.querySelectorAll("dl > div").forEach((row) => { fields[row.querySelector("dt").textContent.trim()] = row.querySelector("dd").innerText.replace(/\\s+/g, " ").trim(); });
  const bar = root.querySelector('[role="progressbar"]');
  const interactive = [...root.querySelectorAll('button, input, select, textarea, [role="slider"], [role="button"], [contenteditable="true"], [tabindex]:not([tabindex="-1"])')].filter(vis).length;
  const rect = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) }; };
  return {
    id: root.getAttribute("data-id"),
    entity: root.getAttribute("data-entity"),
    h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim()),
    h2: [...root.querySelectorAll("h2")].filter(vis).map((h) => h.textContent.trim()),
    eyebrow: root.querySelector('[data-slot="page-header"] p')?.textContent.trim() ?? null,
    headerParagraphs: root.querySelectorAll('[data-slot="page-header"] p').length,
    text: root.innerText,
    statusCells: [...root.querySelectorAll('[data-slot="task-status"] dl > div')].map(rect),
    readonlyBadge: (() => { const b = root.querySelector('[data-slot="readonly-badge"]'); return b && vis(b) ? { text: b.textContent.trim(), ...rect(b) } : null; })(),
    fields,
    progress: bar ? { now: bar.getAttribute("aria-valuenow"), label: bar.getAttribute("aria-label") } : null,
    deadlineBadge: root.querySelector('[data-slot="deadline-badge"]')?.getAttribute("data-deadline-state") ?? null,
    archivedNote: root.querySelector('[data-slot="archived-note"]')?.innerText.replace(/\\s+/g, " ").trim() ?? null,
    readonlyAttr: root.getAttribute("data-readonly"),
    interactive,
    links: [...root.querySelectorAll("a")].filter(vis).map((a) => a.getAttribute("href")),
    demoNotice: [...root.querySelectorAll('[data-slot="demo-data-notice"]')].filter(vis).map((n) => n.innerText.replace(/\\s+/g, " ").trim())[0] ?? null,
    sliderCount: root.querySelectorAll('input[type="range"], [role="slider"]').length,
    statusCard: rect(root.querySelector('[data-slot="task-status"]')),
    infoCard: rect(root.querySelector('[data-slot="task-info"]')),
    backLink: rect(root.querySelector('[data-slot="back-link"]')),
    projectLink: rect(root.querySelector('[data-slot="task-project-link"]')),
    bar: rect(bar),
  };
})()`;
const read = () => evaluate(READ);
const notFoundText = () => evaluate(`[...document.querySelectorAll('[data-detail="not-found"]')].find((e) => e.checkVisibility())?.innerText.replace(/\\s+/g, " ").trim() ?? null`);
const NOTICE_REF = "Status tenggat dihitung terhadap tanggal acuan demo 21 Maret 2026, bukan tanggal hari ini.";

// Harapan literal per tugas seed (kunci field mengikuti labels.ts).
const EXPECT = {
  "t-002": {
    title: "Pengecekan sistem kelistrikan lama",
    eyebrow: "TSK-002",
    fields: {
      Status: "Dalam Progres",
      Prioritas: "Tinggi",
      Tenggat: "28 Feb 2026 Terlambat",
      "Progres (data demo)": "60% Angka ini data demo dan tidak dihitung dari status tugas.",
      Proyek: "PRJ-001 · Renovasi Gedung Kantor Batam",
      "Penanggung jawab": "Dewi Lestari",
      "Tanggal mulai": "10 Feb 2026",
      Deskripsi: "Audit menyeluruh terhadap instalasi kelistrikan existing termasuk MCB, kabel, dan panel.",
    },
    progress: "60",
    badge: "OVERDUE",
  },
  "t-005": {
    eyebrow: "TSK-005",
    fields: {
      Status: "Belum Dimulai",
      Prioritas: "Tinggi",
      Tenggat: "25 Mar 2026 Mendatang",
      "Progres (data demo)": "0% Angka ini data demo dan tidak dihitung dari status tugas.",
      Proyek: "PRJ-002 · Pembangunan Gudang Logistik Tanjung Pinang",
      "Penanggung jawab": "Eko Prasetyo",
      "Tanggal mulai": "Belum ditentukan",
      Deskripsi: "Pengadaan baja WF 200.100.5.8 sesuai RAB yang disetujui.",
    },
    progress: "0",
    badge: "UPCOMING",
  },
  "t-001": {
    eyebrow: "TSK-001",
    fields: {
      Status: "Selesai",
      Prioritas: "Tinggi",
      Tenggat: "15 Feb 2026",
      "Progres (data demo)": "100% Angka ini data demo dan tidak dihitung dari status tugas.",
      Proyek: "PRJ-001 · Renovasi Gedung Kantor Batam",
      "Penanggung jawab": "Ahmad Rizal",
      "Tanggal mulai": "1 Feb 2026",
      Deskripsi: "Lakukan pembongkaran seluruh dinding partisi ruang meeting dan ruang kerja di lantai 1.",
    },
    progress: "100",
    badge: null,
  },
};
const titleOf = (id) => mock.MOCK_TASKS.find((t) => t.id === id).title;
// U4-9 Part 2: pelaku yang berwenang mengubah status tiap tugas seed mendapat TEPAT dua kontrol (select + tombol Simpan). Literal, bukan dari access.ts.
const EDITABLE = {
  budi: ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"],
  siti: ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"],
  ahmad: ["t-001", "t-002", "t-004", "t-006"],
  dewi: ["t-002", "t-006"],
};
// U4-9 Part 3: pelaku yang berwenang MENGGANTI penanggung jawab mendapat dua kontrol tambahan (select + tombol Simpan penanggung jawab).
// Mandor hanya atas tugas yang dipegang Anggota Tim (t-002, t-006); Anggota Tim tidak pernah. Literal, bukan dari access.ts.
const REASSIGNABLE = {
  budi: ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"],
  siti: ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"],
  ahmad: ["t-002", "t-006"],
  dewi: [],
};

async function checkDetail(who, id, viewport) {
  const exp = EXPECT[id];
  const d = await read();
  results.measurements[`${who} ${id} ${viewport}`] = d;
  if (!d) {
    rec(`B ${who} ${viewport}: ${id} detail terbaca`, false);
    return null;
  }
  const title = exp.title ?? titleOf(id);
  rec(`B ${who} ${viewport}: ${id} judul h1 '${title}' (satu h1), kode di atas judul`, same(d.h1, [title]) && d.eyebrow === exp.eyebrow, q([d.h1, d.eyebrow]));
  rec(`B ${who} ${viewport}: ${id} semua field existing dari data seed (kode, proyek, penanggung jawab dari User, status, prioritas, mulai, tenggat, progres, deskripsi)`, same(d.fields, exp.fields), q(d.fields));
  rec(`B ${who} ${viewport}: ${id} progres read-only ${exp.progress}% berlabel '(data demo)' (nama progressbar menyebutnya), tanpa slider/input`, d.progress?.now === exp.progress && d.progress.label === `Progres ${exp.eyebrow} (data demo)` && d.sliderCount === 0, q([d.progress, d.sliderCount]));
  rec(`B ${who} ${viewport}: ${id} lencana tenggat ${exp.badge ?? "tidak ada (Selesai)"}`, d.deadlineBadge === exp.badge, String(d.deadlineBadge));
  rec(`B ${who} ${viewport}: ${id} bagian 'Status dan progres' lalu 'Informasi tugas'`, same(d.h2, ["Status dan progres", "Informasi tugas"]), q(d.h2));
  const [projCode, projName] = exp.fields.Proyek.split(" · ");
  const count = (needle) => d.text.split(needle).length - 1;
  rec(`B ${who} ${viewport}: ${id} kode tugas hanya sekali di halaman (di header, bukan field), header hanya memuat kode dan judul`, count(exp.eyebrow) === 1 && d.headerParagraphs === 1 && !("Kode" in d.fields), q([count(exp.eyebrow), d.headerParagraphs]));
  rec(`B ${who} ${viewport}: ${id} proyek hanya sekali di halaman (kode dan nama proyek masing-masing satu kali)`, count(projCode) === 1 && count(projName) === 1, q([count(projCode), count(projName)]));
  rec(`B ${who} ${viewport}: ${id} catatan data demo + acuan tanggal tampil`, !!d.demoNotice && d.demoNotice.includes(NOTICE_REF) && d.demoNotice.includes("memori tab ini"), String(d.demoNotice));
  const editable = (EDITABLE[who] ?? []).includes(id);
  const reassignable = (REASSIGNABLE[who] ?? []).includes(id);
  const expectedControls = (editable ? 2 : 0) + (reassignable ? 2 : 0);
  rec(`B ${who} ${viewport}: ${id} kontrol: ${expectedControls} (status ${editable ? "2" : "0"} + penanggung jawab ${reassignable ? "2" : "0"}) sesuai wewenang; tanpa input/slider progres; hanya tautan kembali dan proyek`, d.interactive === expectedControls && d.sliderCount === 0 && same(d.links, ["/tugas", `/proyek/${exp.fields.Proyek.startsWith("PRJ-001") ? "p-001" : "p-002"}`]), q([d.interactive, d.links]));
  return d;
}

// B1. HTML prerender: tugas seed ada di HTML (pola U4-0) — keterbatasan prerender sama seperti detail proyek.
{
  // Dev server yang baru siap kadang memutus fetch pertama (ECONNRESET) saat halaman pertama dikompilasi: coba ulang sampai siap.
  const html = await waitFor(async () => {
    const r = await fetch(`${BASE}/tugas/t-001`);
    return r.ok ? r.text() : null;
  }, 90000, "HTML /tugas/t-001");
  rec("B HTML /tugas/t-001 memuat judul seed dan data-detail=found (prerender seed; disembunyikan guard sampai sesi diketahui)", html.includes(titleOf("t-001")) && html.includes('data-detail="found"'));
}

// B2. Desktop 1280 per persona.
await setViewport({ width: 1280, height: 900 });
{
  await setSession(U.budi);
  rec("B budi 1280: /tugas/t-002 ditemukan", (await open("/tugas/t-002")) === "found");
  const d = await checkDetail("budi", "t-002", "1280");
  if (d) {
    const rows1280 = [...new Set(d.statusCells.map((c) => c.y))];
    rec("B budi 1280: t-002 dua kartu bertumpuk selebar penuh (x dan lebar sama, lebar >= 900), tanpa ruang kosong di samping", d.statusCard.x === d.infoCard.x && d.statusCard.w === d.infoCard.w && d.infoCard.w >= 900 && d.statusCard.y < d.infoCard.y, q([d.statusCard, d.infoCard]));
    rec("B budi 1280: t-002 keadaan tugas (status, prioritas, tenggat, progres) satu baris 4 kolom, tidak ada yang keluar kartu", d.statusCells.length === 4 && rows1280.length === 1 && d.statusCells.every((c) => c.right <= d.statusCard.right), q(d.statusCells));
    rec("B budi 1280: bar progres >= 100px dan target tautan kembali >= 44px", d.bar.w >= 100 && d.backLink.h >= 44, q([d.bar, d.backLink]));
  }
  await checkOverflow("budi t-002 1280");
  await checkAxe("budi t-002 1280");
  await shot("budi-t-002-1280");
  // Tautan proyek: Owner dapat membuka proyeknya.
  const link = await evaluate(`document.querySelector('[data-slot="task-project-link"]')?.getAttribute("href")`);
  rec("B budi 1280: nama proyek bertaut ke /proyek/p-001 (canViewProject)", link === "/proyek/p-001", String(link));

  rec("B budi 1280: t-005 (tanpa tanggal mulai) ditemukan", (await open("/tugas/t-005")) === "found");
  await checkDetail("budi", "t-005", "1280");
  await shot("budi-t-005-1280");
  rec("B budi 1280: t-001 (Selesai) ditemukan", (await open("/tugas/t-001")) === "found");
  await checkDetail("budi", "t-001", "1280");
  await checkAxe("budi t-001 1280");

  // Setiap tugas seed dapat dibuka Owner.
  const opened = [];
  for (const id of ALL_TASKS) opened.push(`${id}:${await open(`/tugas/${id}`)}`);
  rec("B budi 1280: seed t-001..t-006 semuanya dapat dibuka", opened.every((x) => x.endsWith(":found")), q(opened));
}
{
  await setSession(U.siti);
  const got = [];
  for (const id of ["t-001", "t-004", "t-005"]) got.push(`${id}:${await open(`/tugas/${id}`)}`);
  rec("B siti 1280 (Admin principal p-001, p-002): tugas kedua proyek dapat dibuka", got.every((x) => x.endsWith(":found")), q(got));
  await open("/tugas/t-004");
  const d = await read();
  rec("B siti 1280: t-004 penanggung jawab Ahmad Rizal (relasi User), proyek PRJ-002", d?.fields["Penanggung jawab"] === "Ahmad Rizal" && d.fields.Proyek.startsWith("PRJ-002"), q(d?.fields));
}
{
  await setSession(U.ahmad);
  rec("B ahmad 1280 (Mandor): t-001 milik dirinya ditemukan", (await open("/tugas/t-001")) === "found");
  await checkDetail("ahmad", "t-001", "1280");
  rec("B ahmad 1280 (Mandor): t-005 milik Mandor lain di proyek yang sama tetap dapat DILIHAT (G5)", (await open("/tugas/t-005")) === "found");
  await checkDetail("ahmad", "t-005", "1280");
}
{
  await setSession(U.dewi, [titleOf("t-001")]);
  rec("B dewi 1280 (Anggota Tim): t-002 miliknya ditemukan", (await open("/tugas/t-002")) === "found");
  await checkDetail("dewi", "t-002", "1280");
  rec("B dewi 1280: t-006 miliknya ditemukan", (await open("/tugas/t-006")) === "found");
  // Kontrol positif pengamat: judul yang memang tampil terdeteksi.
  await setSession(U.dewi, [titleOf("t-002")]);
  await open("/tugas/t-002");
  rec("B kontrol positif: pengamat kebocoran mendeteksi judul yang memang tampil", (await evaluate(`sessionStorage.getItem("__bannedSeen")`)) === titleOf("t-002"));
}

// B3. Di luar lingkup dan ID tidak dikenal: not-found IDENTIK, tanpa kebocoran.
{
  const texts = {};
  const cases = [
    ["dewi", U.dewi, "t-001"],
    ["dewi", U.dewi, "t-003"],
    ["dewi", U.dewi, "t-004"],
    ["dewi", U.dewi, "t-005"],
    ["dewi", U.dewi, "t-999"],
    ["rina", U.rina, "t-001"],
    ["rina", U.rina, "t-005"],
    ["budi", U.budi, "t-999"],
    ["budi", U.budi, "abc"],
  ];
  for (const [who, id, task] of cases) {
    const t = mock.MOCK_TASKS.find((x) => x.id === task);
    await setSession(id, t ? [t.title, t.code, t.description ?? "~"] : []);
    const got = await open(`/tugas/${task}`);
    const text = await notFoundText();
    texts[`${who}:${task}`] = text;
    const leak = await evaluate(`sessionStorage.getItem("__bannedSeen")`);
    rec(`B ${who} 1280: /tugas/${task} → not-found (tanpa isi tugas, judul/kode/deskripsi tidak pernah terlihat)`, got === "not-found" && !leak && !!text?.startsWith(NOT_FOUND_TITLE), `${got}${leak ? `, bocor: ${leak}` : ""}`);
  }
  const unique = [...new Set(Object.values(texts))];
  rec("B teks not-found untuk tugas di luar lingkup dan ID tidak dikenal IDENTIK (tidak mengungkap keberadaan tugas)", unique.length === 1 && unique[0].includes("Kembali ke daftar tugas"), q(unique));
  rec("B teks not-found netral: tidak menyebut kode tugas, 'akses ditolak', atau role", !/TSK-|ditolak|Owner|Admin|Mandor|Anggota Tim/.test(unique[0] ?? ""), q(unique[0]));
  // Tampilan not-found dibaca axe dan dilihat (dewi t-001).
  await setSession(U.dewi);
  await open("/tugas/t-001");
  rec("B dewi: not-found punya satu h1 'Tugas tidak ditemukan' dan tautan ke /tugas", (await evaluate(`[...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).map((h) => h.textContent.trim())`)).join() === NOT_FOUND_TITLE && (await evaluate(`[...document.querySelectorAll('[data-detail="not-found"] a')].map((a) => a.getAttribute("href"))`)).join() === "/tugas");
  await checkOverflow("dewi not-found 1280");
  await checkAxe("dewi t-001 not-found 1280");
  await shot("dewi-t-001-tidak-ditemukan-1280");
  // Kembali dari not-found memakai tautan: ke daftar tugas.
  await evaluate(`document.querySelector('[data-detail="not-found"] a').click()`);
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas" ? true : null), 15000, "kembali ke daftar").catch(() => null);
  rec("B dewi: tautan 'Kembali ke daftar tugas' membuka /tugas", (await evaluate(`location.pathname`)) === "/tugas");
}

// B4. Navigasi klien dari daftar → detail (tanpa muat ulang) → kembali; keyboard.
{
  await setSession(U.budi);
  await navigate("/tugas");
  await waitFor(() => evaluate(`[...document.querySelectorAll('tr[data-slot="task-row"]')].some((r) => r.checkVisibility())`), 30000, "daftar tugas");
  await evaluate(`window.__u49Mark = "m1"`);
  await evaluate(`document.querySelector('tr[data-task-id="t-002"] a').click()`);
  rec("B budi: klik judul di daftar → detail t-002 lewat navigasi klien (dokumen tidak dimuat ulang)", (await outcome()) === "found" && (await evaluate(`location.pathname`)) === "/tugas/t-002" && (await evaluate(`window.__u49Mark === "m1"`)));
  await evaluate(`document.querySelector('[data-slot="back-link"]').focus()`);
  await pressKey("Enter");
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas" ? true : null), 15000, "kembali via keyboard").catch(() => null);
  rec("B budi: tautan 'Daftar tugas' dapat diaktifkan dengan keyboard (Enter) dan kembali ke /tugas", (await evaluate(`location.pathname`)) === "/tugas" && (await evaluate(`window.__u49Mark === "m1"`)));
  // Browser back/forward ke detail.
  await evaluate(`history.back()`);
  await outcome();
  rec("B budi: tombol back browser memulihkan detail t-002", (await evaluate(`location.pathname`)) === "/tugas/t-002");
}

// B5. Tugas runtime (navigasi klien, tanpa muat ulang): spike dev + hook uji U4-7 yang sudah ada.
{
  const runtime = async (key, userId, sel, expected, label) => {
    await setSession(userId, expected === "not-found" ? ["Tugas uji runtime", "TSK-007"] : []);
    await navigate("/u4-spike");
    await waitFor(() => evaluate(`!!document.querySelector(${q(sel)})`), 30000, "kontrol spike");
    await sleep(300);
    await evaluate(`window.__u49Mark = "m2"`);
    await evaluate(`document.querySelector(${q(sel)}).click()`);
    const got = await outcome();
    const leak = expected === "not-found" ? await evaluate(`sessionStorage.getItem("__bannedSeen")`) : null;
    rec(`B ${key}: ${label} → ${expected} (navigasi klien, dokumen tidak dimuat ulang)`, got === expected && (await evaluate(`window.__u49Mark === "m2"`)) && !leak, `${got}${leak ? `, bocor: ${leak}` : ""}`);
    return got;
  };
  if ((await runtime("budi", U.budi, '[data-spike-action="create-task-push"]', "found", "tugas runtime t-007 (p-001, tanpa penanggung jawab)")) === "found") {
    const d = await read();
    results.measurements["budi runtime t-007"] = d;
    rec("B budi: detail runtime t-007 memakai nilai kosong yang jelas (belum ditugaskan, belum ditentukan, tanpa tenggat, tanpa deskripsi) dan tanpa lencana tenggat", !!d && d.fields["Penanggung jawab"] === "Belum ditugaskan" && d.fields["Tanggal mulai"] === "Belum ditentukan" && d.fields.Tenggat === "Tanpa tenggat" && d.fields.Deskripsi === "Tidak ada deskripsi." && d.deadlineBadge === null && d.eyebrow === "TSK-007", q(d?.fields));
    rec("B budi: runtime t-007 (Owner berwenang): empat kontrol (ubah status + ganti penanggung jawab), tanpa slider/input progres", d?.interactive === 4 && d.sliderCount === 0, String(d?.interactive));
    await checkAxe("budi runtime t-007 1280");
    // Muat ulang dokumen: store memori reset → ID runtime tidak dikenal.
    await evaluate(`window.__navMark = 1`);
    await send("Page.reload");
    await waitFor(() => evaluate(`window.__navMark === undefined && document.readyState === "complete"`), 60000, "reload");
    rec("B budi: muat ulang pada ID runtime → not-found (store memori reset)", (await outcome()) === "not-found");
  }
  await runtime("siti", U.siti, '[data-spike-action="create-task-push"]', "found", "tugas runtime di p-001 (Admin principal p-001)");
  await runtime("siti", U.siti, '[data-spike-action="create-task-p003-push"]', "not-found", "tugas runtime di p-003 (tanpa Admin principal, bukan proyeknya)");
  await runtime("dewi", U.dewi, '[data-spike-action="create-task-push"]', "not-found", "tugas runtime tanpa penanggung jawab (bukan miliknya)");
  await runtime("ahmad", U.ahmad, '[data-spike-action="create-task-p003-push"]', "not-found", "tugas runtime di p-003 (bukan anggota)");
}

// B6. Proyek Arsip: tetap dapat dilihat dengan akses, tanpa mutasi (tugas runtime di p-005 lewat hook uji U4-7 yang sudah ada).
{
  await setSession(U.budi);
  await navigate("/tugas");
  await waitFor(() => evaluate(`[...document.querySelectorAll('tr[data-slot="task-row"]')].some((r) => r.checkVisibility())`), 30000, "daftar tugas");
  const hook = await waitFor(() => evaluate(`typeof window.__PROYEKIN_TEST__?.createTask === "function"`), 30000, "hook").catch(() => false);
  rec("B hook uji development yang sudah ada tersedia (tidak ada hook baru)", hook);
  if (hook) {
    const id = await evaluate(`window.__PROYEKIN_TEST__.createTask({ projectId: "p-005", title: "Pemeriksaan akhir jembatan", description: "Catatan akhir proyek arsip.\\nLangkah kedua.", status: "IN_PROGRESS", priority: "LOW", dueDate: "2026-03-21", startDate: "2026-03-01", progress: 40 }).id`);
    rec("B hook: tugas runtime di proyek Arsip dibuat dengan ID berurutan t-007", id === "t-007", String(id));
    await waitFor(() => evaluate(`!!document.querySelector('tr[data-task-id="t-007"] a')`), 15000, "baris runtime");
    await evaluate(`window.__u49Mark = "m3"`);
    await evaluate(`document.querySelector('tr[data-task-id="t-007"] a').click()`);
    rec("B budi: tugas runtime di proyek Arsip terbuka lewat navigasi klien", (await outcome()) === "found" && (await evaluate(`window.__u49Mark === "m3"`)));
    const d = await read();
    results.measurements["budi arsip t-007"] = d;
    rec("B budi: proyek Arsip — catatan 'Proyek berstatus Arsip bersifat hanya baca.' + penanda 'Hanya baca', semua field tampil", !!d && d.archivedNote === "Proyek berstatus Arsip bersifat hanya baca." && d.readonlyAttr === "archived" && d.fields.Proyek === "PRJ-005 · Perbaikan Jembatan Kayu Angkut" && d.fields.Status === "Dalam Progres" && d.fields["Tanggal mulai"] === "1 Mar 2026" && d.fields.Tenggat === "21 Mar 2026 Jatuh tempo hari ini" && d.fields.Deskripsi === "Catatan akhir proyek arsip. Langkah kedua.", q([d?.archivedNote, d?.fields]));
    const desc = await evaluate(`(() => { const dd = [...document.querySelectorAll('[data-detail="found"] dl > div')].find((r) => r.querySelector("dt")?.textContent.trim() === "Deskripsi")?.querySelector("dd"); return dd ? { ws: getComputedStyle(dd).whiteSpace, text: dd.innerText } : null; })()`);
    rec("B budi: deskripsi multi-baris mempertahankan baris baru (white-space pre-line)", desc?.ws === "pre-line" && desc.text === "Catatan akhir proyek arsip.\nLangkah kedua.", q(desc));
    rec("B budi: proyek Arsip tanpa kontrol mutasi (tidak ada button/input/select/textarea/slider)", d?.interactive === 0 && d.sliderCount === 0, String(d?.interactive));
    rec("B budi: header menandai 'Hanya baca' sebagai lencana (Badge) terlihat di sisi header", d?.readonlyBadge?.text === "Hanya baca" && d.readonlyBadge.h >= 20, q(d?.readonlyBadge));
    await checkOverflow("budi arsip t-007 1280");
    await checkAxe("budi arsip t-007 1280");
    await shot("budi-arsip-t-007-1280");
    // Proyek Arsip di tablet dan mobile (dokumen sama: store runtime tetap ada; hanya viewport yang berubah).
    for (const vp of [
      { key: "768", w: 768, h: 1024, mobile: false },
      { key: "375", w: 375, h: 800, mobile: true },
    ]) {
      await setViewport({ width: vp.w, height: vp.h, mobile: vp.mobile, touch: vp.mobile });
      await sleep(400);
      const a = await read();
      results.measurements[`budi arsip t-007 ${vp.key}`] = a;
      rec(`B budi ${vp.key}: proyek Arsip — catatan hanya baca, lencana 'Hanya baca' di dalam layar, tanpa kontrol ubah`, !!a && a.archivedNote === "Proyek berstatus Arsip bersifat hanya baca." && a.readonlyBadge?.text === "Hanya baca" && a.readonlyBadge.right <= vp.w && a.interactive === 0, q([a?.archivedNote, a?.readonlyBadge, a?.interactive]));
      rec(`B budi ${vp.key}: proyek Arsip — kartu status di atas informasi, lebar sama, di dalam viewport`, !!a && a.statusCard.y < a.infoCard.y && a.statusCard.w === a.infoCard.w && a.infoCard.right <= vp.w, q([a?.statusCard, a?.infoCard]));
      const rowsHere = a ? [...new Set(a.statusCells.map((c) => c.y))].length : 0;
      rec(`B budi ${vp.key}: proyek Arsip — keadaan tugas ${vp.key === "768" ? "2x2" : "tertumpuk 4 baris"}`, rowsHere === (vp.key === "768" ? 2 : 4), String(rowsHere));
      await checkOverflow(`budi arsip t-007 ${vp.key}`);
      await checkAxe(`budi arsip t-007 ${vp.key}`);
      await shot(`budi-arsip-t-007-${vp.key}`);
    }
    await setViewport({ width: 1280, height: 900 });
  }
}

// B7. 768 (tablet).
await setViewport({ width: 768, height: 1024 });
{
  await setSession(U.siti);
  rec("B siti 768: t-002 ditemukan", (await open("/tugas/t-002")) === "found");
  const d = await checkDetail("siti", "t-002", "768");
  if (d) {
    rec("B siti 768: kartu status di atas informasi (satu kolom), lebar sama", d.statusCard.y < d.infoCard.y && d.statusCard.w === d.infoCard.w && d.infoCard.right <= 768, q([d.statusCard, d.infoCard]));
    rec("B siti 768: keadaan tugas 2x2 (dua baris, dua kolom)", d.statusCells.length === 4 && [...new Set(d.statusCells.map((c) => c.y))].length === 2 && [...new Set(d.statusCells.map((c) => c.x))].length === 2, q(d.statusCells));
  }
  await checkOverflow("siti t-002 768");
  await checkAxe("siti t-002 768");
  await shot("siti-t-002-768");
}

// B8. Mobile 375 (mobile + sentuhan): Mandor dan Anggota Tim.
await setViewport({ width: 375, height: 800, mobile: true, touch: true });
for (const p of [
  { key: "ahmad", id: U.ahmad, task: "t-005", home: "/tugas" },
  { key: "dewi", id: U.dewi, task: "t-002", home: "/tugas" },
]) {
  await setSession(p.id);
  rec(`B ${p.key} 375: emulasi sentuh aktif`, (await evaluate(`navigator.maxTouchPoints`)) > 0 && (await evaluate(`innerWidth`)) === 375);
  rec(`B ${p.key} 375: ${p.task} ditemukan`, (await open(`/tugas/${p.task}`)) === "found");
  const d = await checkDetail(p.key, p.task, "375");
  if (d) {
    rec(`B ${p.key} 375: satu kolom — status dan progres di atas informasi, tanpa gulir samping`, d.statusCard.y < d.infoCard.y && d.statusCard.x === d.infoCard.x && d.statusCard.w === d.infoCard.w && d.infoCard.right <= 375, q([d.statusCard, d.infoCard]));
    rec(`B ${p.key} 375: keadaan tugas tertumpuk satu kolom (4 baris, x sama)`, d.statusCells.length === 4 && [...new Set(d.statusCells.map((c) => c.y))].length === 4 && [...new Set(d.statusCells.map((c) => c.x))].length === 1, q(d.statusCells));
    rec(`B ${p.key} 375: target sentuh 'Daftar tugas' >= 44px dan bar progres >= 48px`, d.backLink.h >= 44 && d.bar.w >= 48, q([d.backLink, d.bar]));
    rec(`B ${p.key} 375: target sentuh tautan proyek >= 44px (area ketuk diperluas tanpa menambah tinggi baris)`, d.projectLink?.h >= 44, q(d.projectLink));
    const first = await evaluate(`(() => { const f = document.querySelector('[data-slot="task-status"]').getBoundingClientRect(); return { top: Math.round(f.top), bottom: Math.round(f.bottom), vh: innerHeight }; })()`);
    rec(`B ${p.key} 375: kartu Status dan progres mulai dalam layar pertama (tanpa gulir)`, first.top < first.vh, q(first));
  }
  await checkOverflow(`${p.key} ${p.task} 375`);
  await checkAxe(`${p.key} ${p.task} 375`);
  await shot(`${p.key}-${p.task}-375`);
  // Reflow WCAG 1.4.10: 320px (setara zoom 400% di 1280) tanpa gulir horizontal dan tanpa konten terpotong; proyek terpanjang (p-002).
  if (p.key === "ahmad") {
    await setViewport({ width: 320, height: 700, mobile: true, touch: true });
    await sleep(400);
    const r = await read();
    rec("B ahmad 320: reflow — kartu status dan informasi di dalam viewport, tanpa gulir horizontal", !!r && r.statusCard.right <= 320 && r.infoCard.right <= 320 && r.projectLink.right <= 320, q([r?.statusCard, r?.infoCard, r?.projectLink]));
    await checkOverflow("ahmad t-005 320");
    await checkAxe("ahmad t-005 320");
    await shot("ahmad-t-005-320");
    await setViewport({ width: 375, height: 800, mobile: true, touch: true });
  }
}
// Ketuk kartu di daftar → detail tanpa muat ulang; ketuk 'Daftar tugas' → kembali.
{
  await navigate("/tugas");
  await waitFor(() => evaluate(`[...document.querySelectorAll('[data-slot="task-card"]')].some((c) => c.checkVisibility())`), 30000, "kartu tugas");
  await evaluate(`window.__u49Mark = "m4"`);
  await tap('[data-slot="records-mobile"] [data-task-id="t-006"] a').catch(() => null);
  const got = await outcome();
  rec("B dewi 375: ketuk kartu t-006 membuka detail tanpa muat ulang dokumen", got === "found" && (await evaluate(`location.pathname`)) === "/tugas/t-006" && (await evaluate(`window.__u49Mark === "m4"`)));
  await tap('[data-slot="back-link"]').catch(() => null);
  await waitFor(async () => ((await evaluate(`location.pathname`)) === "/tugas" ? true : null), 15000, "ketuk kembali").catch(() => null);
  rec("B dewi 375: ketuk 'Daftar tugas' kembali ke /tugas tanpa muat ulang", (await evaluate(`location.pathname`)) === "/tugas" && (await evaluate(`window.__u49Mark === "m4"`)));
}
// Not-found 375.
{
  await setSession(U.dewi);
  rec("B dewi 375: /tugas/t-001 (bukan miliknya) → not-found", (await open("/tugas/t-001")) === "not-found");
  await checkOverflow("dewi not-found 375");
  await checkAxe("dewi t-001 not-found 375");
  await shot("dewi-t-001-tidak-ditemukan-375");
}

await evaluate(`sessionStorage.clear()`);
finish();
cleanup();
process.exit(results.failures.length ? 1 : 0);
