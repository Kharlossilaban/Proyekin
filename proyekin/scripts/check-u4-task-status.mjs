// Pemeriksaan BUILDER U4-9 Part 2: ubah STATUS tugas di /tugas/[taskId] (keputusan Owner 2026-11-17). Bukan audit independen.
// A (tanpa browser): `changeTaskStatus` (mock-store.ts) diuji langsung terhadap persyaratan bisnis — matriks wewenang role × tugas
//   (Owner, Admin principal, Admin lain, Mandor sendiri / Anggota Tim / Mandor lain / tanpa penanggung jawab, Anggota Tim, Guest,
//   aktor kosong), Arsip, tugas tidak ada, wewenang berubah sebelum mutasi, STALE, ERROR, urutan alasan, hanya field `status` yang
//   berubah (progres dan penanggung jawab tidak), data tidak berubah saat ditolak, seed tidak dimutasi; plus pemeriksaan sumber.
// B (Chrome via CDP, dev server): alur UI nyata — kontrol hanya untuk yang berwenang, TIDAK simpan otomatis saat memilih, loading dan
//   pencegahan kirim ganda, pesan sukses/ditolak lewat role="status", progres tidak berubah, STALE, wewenang/Arsip berubah saat
//   menyimpan, 375 (mobile + sentuhan) / 768 / 1280, keyboard, axe.
// Nilai harapan ditulis LITERAL (bukan dihitung dari access.ts). Representasi UI mock, BUKAN otorisasi server.
// Jalankan: npm run check:u4-task-status [-- <folder-bukti>] [--unit-only]
import "./lib/register-ts.mjs";

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { createBrowser, sleep, waitFor } from "./lib/cdp.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const UNIT_ONLY = args.includes("--unit-only");
const OUT = resolve(args.find((a) => !a.startsWith("--")) ?? join(ROOT, ".u4-task-status-check"));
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

// Commit dasar U4-9 (HEAD sebelum Part 1): pemeriksaan "tidak diubah" dipatok ke sini agar tetap bermakna setelah commit.
const BASE_COMMIT = "d8c51e3";
const U = { budi: "u-001", siti: "u-002", ahmad: "u-003", dewi: "u-004", eko: "u-005", rina: "u-006" };
const TASKS = ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"];

// ================= A. Logika mutasi (tanpa browser) =================
const load = (rel) => import(pathToFileURL(join(ROOT, "src", rel)).href);
const mock = await load("data/mock.ts");
const store = await load("lib/mock-store.ts");
const access = await load("lib/access.ts");
const labels = await load("lib/labels.ts");
const user = (id) => mock.MOCK_USERS.find((u) => u.id === id);
const GUEST = { id: "u-guest", name: "Tamu", email: "t@x", role: "GUEST" };
const snap = () => store.getMockStoreSnapshot();
const task = (id) => snap().tasks.find((t) => t.id === id);
const eq = (label, actual, expected) => rec(`A ${label}`, same(actual, expected), `diharapkan ${q(expected)}, hasil ${q(actual)}`);
const fresh = () => {
  store.resetMockStore();
  return snap();
};
const seedStatus = (id) => mock.MOCK_TASKS.find((t) => t.id === id).status;
const otherStatus = (s) => (s === "DONE" ? "TODO" : "DONE");
const strip = (t) => Object.fromEntries(Object.entries(t).filter(([key]) => key !== "status")); // semua field selain status

// A1. Matriks wewenang: persona × 6 tugas seed (literal). Ya = SUCCESS dan hanya status berubah; tidak = FORBIDDEN dan data tidak berubah.
{
  const CAN = {
    budi: TASKS, // Owner: semua tugas dalam lingkupnya
    siti: TASKS, // Admin principal p-001 dan p-002
    rina: [], // Admin Kantor lain: bukan principal proyek mana pun
    ahmad: ["t-001", "t-002", "t-004", "t-006"], // sendiri (t-001, t-004) + tugas Anggota Tim proyek yang sama (Dewi: t-002, t-006); BUKAN Eko (t-003, t-005)
    eko: ["t-002", "t-003", "t-005", "t-006"], // sendiri (t-003, t-005) + Anggota Tim (t-002, t-006); BUKAN Ahmad (t-001, t-004)
    dewi: ["t-002", "t-006"], // hanya tugas miliknya
  };
  // Lingkup LIHAT per persona (literal). Keputusan F Owner: tugas di luar lingkup = NOT_FOUND (sama dengan ID tidak ada); terlihat tetapi
  // tidak berwenang = FORBIDDEN.
  const VIEW = { budi: TASKS, siti: TASKS, rina: [], ahmad: TASKS, eko: TASKS, dewi: ["t-002", "t-006"] };
  for (const [who, can] of Object.entries(CAN)) {
    const results1 = [];
    for (const id of TASKS) {
      const before = fresh();
      const next = otherStatus(seedStatus(id));
      const r = store.changeTaskStatus(user(U[who]), id, next, seedStatus(id));
      const expectedOk = can.includes(id);
      let good = r.ok === expectedOk;
      if (expectedOk) good = good && r.ok && r.task.status === next && task(id).status === next && same(strip(task(id)), strip(before.tasks.find((t) => t.id === id)));
      else good = good && !r.ok && r.reason === (VIEW[who].includes(id) ? "FORBIDDEN" : "NOT_FOUND") && snap() === before;
      results1.push([id, good]);
    }
    rec(`A ${who}: boleh mengubah ${q(can)}; terlihat-tetapi-tidak-berwenang FORBIDDEN, di luar lingkup NOT_FOUND, tanpa mengubah data`, results1.every(([, g]) => g), q(results1.filter(([, g]) => !g)));
  }
  const gb = fresh();
  eq("Guest ditolak (FORBIDDEN) pada semua tugas, data tidak berubah", TASKS.map((id) => store.changeTaskStatus(GUEST, id, otherStatus(seedStatus(id)), seedStatus(id)).reason ?? "OK"), TASKS.map(() => "FORBIDDEN"));
  rec("A Guest tidak mengubah data (snapshot identik)", snap() === gb);
  const nb = fresh();
  eq("aktor kosong (null/undefined) ditolak (FORBIDDEN)", [store.changeTaskStatus(null, "t-002", "DONE", "IN_PROGRESS").reason, store.changeTaskStatus(undefined, "t-002", "DONE", "IN_PROGRESS").reason], ["FORBIDDEN", "FORBIDDEN"]);
  rec("A aktor kosong tidak mengubah data (snapshot identik)", snap() === nb);
}

// A2. Mandor G1 fail-closed: tugas tanpa penanggung jawab tidak boleh; tugas proyek lain (bukan anggota) tidak boleh.
{
  fresh();
  const noAssignee = store.createTask({ projectId: "p-001", title: "Tanpa penanggung jawab", status: "TODO", priority: "LOW", progress: 0 });
  const other = store.createTask({ projectId: "p-003", title: "Proyek lain", status: "TODO", priority: "LOW", assigneeId: "u-003", progress: 0 });
  const before = snap();
  eq("Mandor (Ahmad) ditolak pada tugas runtime TANPA penanggung jawab (G1)", store.changeTaskStatus(user(U.ahmad), noAssignee.id, "DONE", "TODO"), { ok: false, reason: "FORBIDDEN" });
  eq("Mandor (Ahmad) pada tugas di proyek bukan keanggotaannya (p-003): di luar lingkup → NOT_FOUND (sama dengan ID tidak ada)", store.changeTaskStatus(user(U.ahmad), other.id, "DONE", "TODO"), { ok: false, reason: "NOT_FOUND" });
  eq("Owner boleh mengubah tugas tanpa penanggung jawab", store.changeTaskStatus(user(U.budi), noAssignee.id, "DONE", "TODO").ok, true);
  eq("Admin Siti pada tugas di p-003 (tanpa Admin principal): di luar lingkup → NOT_FOUND", store.changeTaskStatus(user(U.siti), other.id, "DONE", "TODO"), { ok: false, reason: "NOT_FOUND" });
  void before;
}

// A3. Status berubah benar, ketiga status boleh dipilih (tanpa aturan transisi), hanya field status yang berubah.
{
  fresh();
  const o = user(U.budi);
  const seq = [["TODO", "IN_PROGRESS"], ["IN_PROGRESS", "DONE"], ["DONE", "TODO"], ["TODO", "DONE"], ["DONE", "IN_PROGRESS"], ["IN_PROGRESS", "TODO"]];
  const out = [];
  for (const [from, to] of seq) {
    const r = store.changeTaskStatus(o, "t-003", to, from);
    out.push(r.ok && r.task.status === to && task("t-003").status === to);
  }
  eq("semua transisi antar tiga status diizinkan (tanpa aturan transisi): 6 perpindahan berhasil", out, seq.map(() => true));
  const labelsOk = ["TODO", "IN_PROGRESS", "DONE"].map((s) => labels.TASK_STATUS_LABELS[s]);
  eq("label status dari labels.ts", labelsOk, ["Belum Dimulai", "Dalam Progres", "Selesai"]);
}
{
  const before = fresh();
  const o = user(U.budi);
  const base = JSON.parse(JSON.stringify(before.tasks.find((t) => t.id === "t-002"))); // IN_PROGRESS, progres 60, Dewi
  const r = store.changeTaskStatus(o, "t-002", "DONE", "IN_PROGRESS");
  eq("t-002 IN_PROGRESS→DONE: progres TETAP 60 (DONE tidak otomatis 100%)", [r.ok && r.task.status, task("t-002").progress], ["DONE", 60]);
  const r2 = store.changeTaskStatus(o, "t-001", "TODO", "DONE");
  eq("t-001 DONE→TODO: progres TETAP 100 (TODO tidak otomatis 0%)", [r2.ok && r2.task.status, task("t-001").progress], ["TODO", 100]);
  const r3 = store.changeTaskStatus(o, "t-003", "DONE", "TODO");
  eq("t-003 TODO→DONE: progres TETAP 0", [r3.ok && r3.task.status, task("t-003").progress], ["DONE", 0]);
  eq("penanggung jawab (assigneeId dan assigneeName) tidak berubah", [task("t-002").assigneeId, task("t-002").assigneeName], [base.assigneeId, base.assigneeName]);
  eq("semua field selain status identik (t-002)", strip(task("t-002")), strip(base));
  eq("tugas lain tidak tersentuh (objek yang sama): t-004, t-005, t-006", ["t-004", "t-005", "t-006"].map((id) => task(id) === before.tasks.find((t) => t.id === id)), [true, true, true]);
  eq("proyek, anggota, dan pengguna tidak tersentuh", [snap().projects === before.projects, snap().members === before.members, snap().users === before.users], [true, true, true]);
  eq("seed tidak dimutasi: MOCK_TASKS t-002/t-001/t-003 tetap IN_PROGRESS/DONE/TODO", ["t-002", "t-001", "t-003"].map(seedStatus), ["IN_PROGRESS", "DONE", "TODO"]);
  eq("array tugas baru dibuat (bukan dimutasi di tempat)", [snap().tasks !== before.tasks, before.tasks.find((t) => t.id === "t-002").status], [true, "IN_PROGRESS"]);
}

// A4. Tugas tidak ditemukan, Arsip, wewenang berubah sebelum mutasi.
{
  const before = fresh();
  eq("tugas tidak ada → NOT_FOUND, data tidak berubah", [store.changeTaskStatus(user(U.budi), "t-999", "DONE", "TODO"), snap() === before], [{ ok: false, reason: "NOT_FOUND" }, true]);
}
{
  fresh();
  const t = store.createTask({ projectId: "p-005", title: "Arsip", status: "IN_PROGRESS", priority: "LOW", progress: 40 });
  const before = snap();
  eq("proyek Arsip (p-005): Owner ditolak ARCHIVED, data tidak berubah", [store.changeTaskStatus(user(U.budi), t.id, "DONE", "IN_PROGRESS"), snap() === before], [{ ok: false, reason: "ARCHIVED" }, true]);
}
{
  // Arsip terjadi SETELAH pelaku berwenang melihat tombol: pemeriksaan ulang di store menolak.
  const before0 = fresh();
  const wasAllowed = [U.budi, U.siti, U.ahmad, U.dewi].map((id) => access.canChangeTaskStatus(user(id), before0.tasks.find((t) => t.id === "t-002"), before0));
  eq("sebelum Arsip: Owner, Siti, Ahmad, dewi berwenang atas t-002", wasAllowed, [true, true, true, true]);
  const p1 = snap().projects.find((p) => p.id === "p-001");
  store.updateProject("p-001", { name: p1.name, client: p1.client, description: p1.description, location: p1.location, startDate: p1.startDate, endDate: p1.endDate, status: "ARCHIVED" });
  const before = snap();
  eq("setelah p-001 menjadi Arsip: keempat pelaku ditolak ARCHIVED (diperiksa ulang di store), data tidak berubah", [[U.budi, U.siti, U.ahmad, U.dewi].map((id) => store.changeTaskStatus(user(id), "t-002", "DONE", "IN_PROGRESS").reason), snap() === before], [["ARCHIVED", "ARCHIVED", "ARCHIVED", "ARCHIVED"], true]);
}
{
  // Wewenang Admin berubah sebelum mutasi (Admin principal dicabut/diganti).
  fresh();
  const siti = user(U.siti);
  eq("sebelum dicabut: Siti boleh mengubah t-004", access.canChangeTaskStatus(siti, task("t-004"), snap()), true);
  store.setProjectAdmin("p-002", null);
  const before = snap();
  eq("Admin principal p-002 dicabut: tugas keluar dari lingkup Siti → NOT_FOUND (bukan membedakan keberadaan), data tidak berubah", [store.changeTaskStatus(siti, "t-004", "DONE", "IN_PROGRESS"), snap() === before, task("t-004").status], [{ ok: false, reason: "NOT_FOUND" }, true, "IN_PROGRESS"]);
  store.setProjectAdmin("p-002", "u-006");
  eq("p-002 diganti ke Rina: Siti ditolak (NOT_FOUND), Rina boleh", [store.changeTaskStatus(siti, "t-004", "DONE", "IN_PROGRESS").reason, store.changeTaskStatus(user(U.rina), "t-004", "DONE", "IN_PROGRESS").ok], ["NOT_FOUND", true]);
}

// A5. STALE: status berubah sejak dilihat — data lama TIDAK ditimpa diam-diam. Kirim ganda dengan acuan sama ditolak.
{
  const before = fresh();
  const a = user(U.budi);
  const b = user(U.siti);
  const ra = store.changeTaskStatus(a, "t-003", "IN_PROGRESS", "TODO");
  const mid = snap();
  const rb = store.changeTaskStatus(b, "t-003", "DONE", "TODO"); // B masih melihat TODO
  eq("dua pengguna melihat TODO: A menyimpan IN_PROGRESS (berhasil), B menyimpan DONE → STALE", [ra.ok, rb], [true, { ok: false, reason: "STALE" }]);
  eq("STALE tidak menimpa: status tetap IN_PROGRESS dan snapshot tidak berubah", [task("t-003").status, snap() === mid], ["IN_PROGRESS", true]);
  const rc = store.changeTaskStatus(b, "t-003", "DONE", "IN_PROGRESS"); // setelah memuat status terbaru
  eq("setelah memakai status terbaru sebagai acuan, B berhasil", [rc.ok, task("t-003").status], [true, "DONE"]);
  void before;
}
{
  fresh();
  const o = user(U.budi);
  const first = store.changeTaskStatus(o, "t-003", "DONE", "TODO");
  const mid = snap();
  const second = store.changeTaskStatus(o, "t-003", "DONE", "TODO"); // kirim ganda dengan acuan yang sama
  eq("kirim ganda (acuan sama): yang pertama berhasil, yang kedua STALE, data tidak berubah lagi", [first.ok, second, snap() === mid], [true, { ok: false, reason: "STALE" }, true]);
}

// A6. ERROR dan urutan alasan.
{
  const before = fresh();
  const o = user(U.budi);
  eq("status tujuan bukan enum → ERROR, data tidak berubah", [store.changeTaskStatus(o, "t-003", "XYZ", "TODO"), snap() === before], [{ ok: false, reason: "ERROR" }, true]);
  eq("status acuan bukan enum → ERROR, data tidak berubah", [store.changeTaskStatus(o, "t-003", "DONE", "XYZ"), snap() === before], [{ ok: false, reason: "ERROR" }, true]);
  eq("tidak ada yang berubah (tujuan = status sekarang) → ERROR, data tidak berubah", [store.changeTaskStatus(o, "t-003", "TODO", "TODO"), snap() === before], [{ ok: false, reason: "ERROR" }, true]);
  eq("urutan alasan: pelaku di luar lingkup (Dewi, t-001) dengan acuan salah → NOT_FOUND (bukan STALE, tidak membocorkan status)", store.changeTaskStatus(user(U.dewi), "t-001", "TODO", "TODO").reason, "NOT_FOUND");
  eq("urutan alasan: Arsip lebih dulu daripada STALE", (() => { store.createTask({ projectId: "p-005", title: "A", status: "TODO", priority: "LOW", progress: 0 }); return store.changeTaskStatus(o, "t-007", "DONE", "IN_PROGRESS").reason; })(), "ARCHIVED");
}

// A6b. Urutan alasan untuk pelaku yang BISA MELIHAT tetapi TIDAK berwenang, aktor palsu/role basi, dan Arsip yang mendahului.
{
  const before = fresh();
  const ahmad = user(U.ahmad);
  // t-003 milik Mandor lain (Eko): Ahmad boleh melihat, tidak boleh mengubah (G1).
  eq("pelaku bisa melihat tetapi tidak berwenang (Ahmad, t-003) + acuan salah → FORBIDDEN (bukan STALE, status tidak bocor)", store.changeTaskStatus(ahmad, "t-003", "DONE", "IN_PROGRESS").reason, "FORBIDDEN");
  eq("pelaku yang sama + status tujuan tidak valid → FORBIDDEN (bukan ERROR)", store.changeTaskStatus(ahmad, "t-003", "XYZ", "TODO").reason, "FORBIDDEN");
  eq("pelaku yang sama + tujuan sama dengan status sekarang → FORBIDDEN (bukan ERROR)", store.changeTaskStatus(ahmad, "t-003", "TODO", "TODO").reason, "FORBIDDEN");
  eq("urutan alasan tidak mengubah data (snapshot identik)", snap() === before, true);
  const forged = { id: "u-x", name: "Palsu", email: "x@x", role: "OWNER" };
  eq("aktor palsu (id tidak ada di store, role OWNER) → FORBIDDEN, pada tugas ada maupun tidak ada", [store.changeTaskStatus(forged, "t-003", "DONE", "TODO").reason, store.changeTaskStatus(forged, "t-999", "DONE", "TODO").reason], ["FORBIDDEN", "FORBIDDEN"]);
  eq("Guest tanpa akun di store → FORBIDDEN juga pada ID yang tidak ada (tidak membedakan keberadaan)", store.changeTaskStatus(GUEST, "t-999", "DONE", "TODO").reason, "FORBIDDEN");
  const dewiAsOwner = { ...user(U.dewi), role: "OWNER" };
  eq("role yang dipalsukan di objek pemanggil tidak dipercaya: Dewi berkedok OWNER di luar lingkup pada t-001 (NOT_FOUND) tetapi tetap berwenang atas t-002 miliknya", [store.changeTaskStatus(dewiAsOwner, "t-001", "TODO", "DONE").reason, store.changeTaskStatus(dewiAsOwner, "t-002", "DONE", "IN_PROGRESS").ok], ["NOT_FOUND", true]);
}
{
  // Keputusan F Owner (tanpa kebocoran): ID tidak ada dan tugas di luar lingkup menghasilkan hasil YANG SAMA bagi pelaku yang sama.
  const probes = [
    [U.dewi, "t-001", "TODO", "DONE"],
    [U.dewi, "t-004", "DONE", "IN_PROGRESS"],
    [U.rina, "t-002", "TODO", "IN_PROGRESS"],
    [U.siti, "t-002", "TODO", "IN_PROGRESS"],
  ];
  const out = probes.map(([who, id, next, expected]) => {
    fresh();
    if (who === U.siti) store.setProjectAdmin("p-001", "u-006"); // t-002 keluar dari lingkup Siti
    const hidden = store.changeTaskStatus(user(who), id, next, expected);
    const unknown = store.changeTaskStatus(user(who), "t-999", next, expected);
    return same(hidden, unknown) && same(hidden, { ok: false, reason: "NOT_FOUND" });
  });
  eq("tugas di luar lingkup dan ID tidak ada menghasilkan hasil IDENTIK (NOT_FOUND) untuk Dewi, Rina, dan Siti (tidak mengungkap keberadaan)", out, probes.map(() => true));
  fresh();
  eq("Guest/aktor tidak valid: hasil FORBIDDEN identik untuk tugas yang ada dan yang tidak ada", [store.changeTaskStatus(GUEST, "t-001", "DONE", "TODO"), store.changeTaskStatus(GUEST, "t-999", "DONE", "TODO"), store.changeTaskStatus(null, "t-001", "DONE", "TODO"), store.changeTaskStatus(null, "t-999", "DONE", "TODO")], [{ ok: false, reason: "FORBIDDEN" }, { ok: false, reason: "FORBIDDEN" }, { ok: false, reason: "FORBIDDEN" }, { ok: false, reason: "FORBIDDEN" }]);
}
{
  fresh();
  const p1 = snap().projects.find((p) => p.id === "p-001");
  store.updateProject("p-001", { name: p1.name, client: p1.client, description: p1.description, location: p1.location, startDate: p1.startDate, endDate: p1.endDate, status: "ARCHIVED" });
  const before = snap();
  eq("Arsip mendahului ERROR (tujuan tidak valid) untuk Owner, dan mendahului FORBIDDEN untuk pelaku yang hanya bisa melihat (Ahmad, t-003)", [store.changeTaskStatus(user(U.budi), "t-003", "XYZ", "TODO").reason, store.changeTaskStatus(user(U.ahmad), "t-003", "DONE", "TODO").reason, snap() === before], ["ARCHIVED", "ARCHIVED", true]);
}

// A7. Teks (labels.ts) dan pemeriksaan sumber.
{
  eq("pesan sukses menyebut kode, status baru, dan (simulasi)", labels.getTaskStatusSuccessText("TSK-003", "DONE"), "Status TSK-003 diubah menjadi Selesai (simulasi).");
  const texts = ["FORBIDDEN", "ARCHIVED", "NOT_FOUND", "STALE", "ERROR"].map((r) => labels.getTaskStatusFailureText(r, "IN_PROGRESS"));
  rec("A semua pesan penolakan (termasuk STALE) menyebut 'Tidak ada data yang diubah' atau akibat data, Bahasa Indonesia, tanpa jargon", texts.every((t) => t.includes("Tidak ada data yang diubah.")), q(texts));
  // M1 (audit Opus): pesan STALE (setelah simpan ditolak) memakai teks Owner dan nilai dinamis; peringatan awal (sebelum simpan) berbeda.
  const STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
  const LBL = labels.TASK_STATUS_LABELS;
  const staleKeep = STATUSES.map((s) => labels.getTaskStatusStaleText(s, "kept"));
  const staleSame = STATUSES.map((s) => labels.getTaskStatusStaleText(s, "same"));
  const staleDiscard = STATUSES.map((s) => labels.getTaskStatusStaleText(s, "discarded"));
  const drift = STATUSES.map((s) => labels.getTaskStatusDriftText(s));
  rec("A pesan STALE (pilihan dipertahankan) menyebut status terbaru SECARA DINAMIS untuk tiap status, 'Pilihan Anda belum disimpan', dan langkah berikutnya (periksa kembali, tekan Simpan)", STATUSES.every((s, i) => staleKeep[i].includes(LBL[s])) && staleKeep.every((t) => t.includes("Pilihan Anda belum disimpan.") && t.includes("Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.")) && new Set(staleKeep).size === 3, q(staleKeep));
  rec("A pesan STALE memakai contoh teks Owner persis untuk Selesai: 'Status tugas telah berubah menjadi Selesai. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.'", staleKeep[2] === "Status tugas telah berubah menjadi Selesai. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.", staleKeep[2]);
  rec("A peringatan awal (drift) menyebut status terbaru dinamis dan BERBEDA dari pesan STALE untuk setiap status dan varian (isi wilayah role=status berubah, jadi diumumkan)", STATUSES.every((s, i) => drift[i].includes(LBL[s]) && ![staleKeep[i], staleSame[i], staleDiscard[i]].includes(drift[i]) && !drift[i].includes("Pilihan Anda belum disimpan")), q(drift));
  rec("A varian 'sama' (pilihan sudah sama dengan status terbaru) menyebut nilai dinamis, tidak menyiratkan gagal, dan tidak menyuruh menekan Simpan", STATUSES.every((s, i) => staleSame[i].includes(`menjadi ${LBL[s]}, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.`) && !staleSame[i].includes("tekan Simpan") && !staleSame[i].includes("belum disimpan")), q(staleSame));
  rec("A varian 'tidak berlaku' (pilihan tidak dipertahankan) menyebut nilai dinamis, 'Tidak ada data yang diubah.', dan tidak menyuruh menekan Simpan atau menyatakan pilihan 'belum disimpan'", STATUSES.every((s, i) => staleDiscard[i].includes(LBL[s]) && staleDiscard[i].includes("Tidak ada data yang diubah.") && !staleDiscard[i].includes("tekan Simpan") && !staleDiscard[i].includes("Pilihan Anda belum disimpan")), q(staleDiscard));
  rec("A getTaskStatusFailureText('STALE') memakai varian 'tidak berlaku' (tetap menyebut 'Tidak ada data yang diubah.', bukan lagi 'pilih dan simpan ulang')", texts[3] === labels.getTaskStatusStaleText("IN_PROGRESS", "discarded") && !texts[3].includes("pilih dan simpan ulang"), texts[3]);
  const noValue = ["kept", "same", "discarded"].map((c) => labels.getTaskStatusStaleText(undefined, c));
  rec("A STALE tanpa hak lihat (tanpa nilai) memakai kalimat umum untuk semua varian: tidak menyebut satu pun nama status (tidak membocorkan nilai baru)", noValue.every((t) => !STATUSES.some((s) => t.includes(LBL[s]))) && noValue[0].includes("Pilihan Anda belum disimpan.") && noValue[2].includes("Tidak ada data yang diubah.") && !noValue[1].includes("Pilih ") && !noValue[2].includes("Pilih "), q(noValue));
  const read = (rel) => {
    try {
      return readFileSync(join(ROOT, "src", rel), "utf8");
    } catch {
      return "";
    }
  };
  const strip2 = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const field = strip2(read("components/tasks/task-status-field.tsx"));
  const storeSrc = read("lib/mock-store.ts");
  const fnStart = storeSrc.indexOf("export function changeTaskStatus");
  const fnEnd = storeSrc.indexOf("// ---------- U4-9 Part 3");
  const fn = strip2(storeSrc.slice(fnStart, fnEnd));
  const gate = strip2(storeSrc.slice(storeSrc.indexOf("function resolveTaskActor"), fnStart));
  rec("A sumber: kontrol memakai canChangeTaskStatus (access.ts) dan changeTaskStatus (store); tanpa salinan aturan role", !!field && /canChangeTaskStatus/.test(field) && /changeTaskStatus\(/.test(field) && !/"(OWNER|ADMIN|MANDOR|ANGGOTA|GUEST)"|\.role\b/.test(field));
  const selectFn = field.slice(field.indexOf("function handleSelect"), field.indexOf("async function handleSubmit"));
  rec("A sumber: Select hanya mengubah pilihan lokal lewat handleSelect (tanpa simpan otomatis); changeTaskStatus dipanggil tepat sekali, di handleSubmit", /onChange=\{handleSelect\}/.test(field) && /setSelected\(/.test(selectFn) && !/changeTaskStatus\(/.test(selectFn) && (field.match(/changeTaskStatus\(/g) || []).length === 1 && field.indexOf("changeTaskStatus(") > field.indexOf("async function handleSubmit"));
  rec("A sumber: tombol simpan eksplisit (type=submit) di dalam <form onSubmit>, pencegahan kirim ganda (busyRef + loading)", /<form[^>]*\sonSubmit=\{handleSubmit\}/.test(field) && /type="submit"/.test(field) && /busyRef\.current/.test(field) && /loading=\{saving\}/.test(field));
  rec("A sumber: memakai Select, Label, Button existing (tanpa <select>/<button> mentah) dan role=\"status\"", /<Select\b/.test(field) && /<Button\b/.test(field) && /<Label\b/.test(field) && !/<select|<button/.test(field) && /role="status"/.test(field));
  rec("A sumber: progres tidak diedit — tanpa input/slider/field progres di kontrol, dan tanpa penulisan progres di store", !/type="range"|Slider|name="progres|progress/i.test(field) && !/progress/i.test(fn));
  rec("A sumber: label dari labels.ts (tanpa teks status/pesan literal di komponen)", !/"(Belum Dimulai|Dalam Progres|Selesai)"/.test(field) && /TASK_STATUS_LABELS/.test(field) && /TASK_STATUS_EDIT_TEXT/.test(field));
  rec("A sumber (M1): setelah STALE acuan diperbarui (setExpected ke status terbaru), hasil pilihan dibedakan (choice kept/same/discarded), status terbaru dibaca hanya lewat canViewTask, peringatan awal memakai getTaskStatusDriftText, dan pesan penolakan STALE bukan lagi teks peringatan", /readLatestStatus\(\)/.test(field) && /canViewTask\(actor, latest, snapshot\)/.test(field) && /setExpected\(latest\)/.test(field) && /StaleChoiceOutcome/.test(field) && /"same" : "kept"/.test(field) && /getTaskStatusDriftText\(/.test(field) && /getTaskStatusStaleText\(/.test(field) && !/getTaskStatusFailureText\("STALE"/.test(field));
  rec("A sumber (M1): store hanya dibaca untuk status terbaru lewat readLatestStatus (satu pembacaan, dijaga canViewTask) dan hanya untuk STALE dan ERROR — bukan untuk FORBIDDEN/ARCHIVED/NOT_FOUND (tanpa nilai baru bagi pelaku yang aksesnya berubah)", (field.match(/getMockStoreSnapshot\(/g) || []).length === 1 && /result\.reason === "ERROR" \? readLatestStatus\(\) : undefined/.test(field));
  rec("A sumber (M1): memilih ulang TIDAK menyamakan acuan (handleSelect tanpa setExpected: tidak ada penimpaan tanpa penolakan STALE), pilihan yang belum dipilih pengguna diselaraskan pasif (penanda touched eksplisit, bukan kesamaan nilai), dan pesan STALE lama gugur bila nilai berubah lagi (staleFor) — tanpa simpan otomatis (changeTaskStatus tetap hanya di handleSubmit)", !/setExpected\(/.test(selectFn) && /const \[touched, setTouched\] = React\.useState\(false\)/.test(field) && /setTouched\(true\)/.test(selectFn) && /const aligned = drifted && !touched/.test(field) && /aligned \? task\.status : selected/.test(field) && /staleFor/.test(field) && (field.match(/changeTaskStatus\(/g) || []).length === 1);
  rec("A sumber: tanpa warna mentah di komponen", !/#[0-9a-fA-F]{3,8}\b|\b(?:bg|text|border)-(?:red|green|blue|orange|amber|gray|slate|zinc|white|black)(?:-\d{2,3})?\b/.test(field));
  rec("A sumber: store.changeTaskStatus memakai gerbang bersama (resolveTaskActor/findVisibleTask → canAccessSection + canViewTask) dan canChangeTaskStatus (access.ts), tanpa .role dan tanpa penyimpanan permanen atau jaringan", /resolveTaskActor\(/.test(fn) && /findVisibleTask\(/.test(fn) && /canViewTask/.test(gate) && /canAccessSection/.test(gate) && /canChangeTaskStatus/.test(fn) && !/\.role\b/.test(strip2(storeSrc)) && !/localStorage|sessionStorage|indexedDB|fetch\(/.test(strip2(storeSrc)));
  rec("A sumber: store.changeTaskStatus hanya menulis field status ({ ...task, status: nextStatus }) dan tidak menyentuh store lain", /\{ \.\.\.task, status: nextStatus \}/.test(fn) && !/assignee|dueDate|startDate|priority|title|description|code/.test(fn.replace(/getTaskStatus\w*/g, "")));
  const diff = spawnSync("git", ["diff", "-U0", BASE_COMMIT, "--", "src/lib/mock-store.ts"], { cwd: ROOT, encoding: "utf8" }).stdout;
  const removed = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
  const allowedRemoved = (l) => /^-\s*(countMemberTasks,|getProjectDeleteBlockers,|isEligibleAdminPrincipal,|isEligibleProjectMember,|isProjectReadOnly,|\} from "@\/lib\/access";|import \{|import type \{ Project, ProjectMember, Task, User \} from "@\/types";)\s*$/.test(l);
  rec("A fungsi store lain tidak diubah: baris yang dihapus dari mock-store.ts hanya bagian import (selebihnya hanya penambahan)", removed.every(allowedRemoved), q(removed.filter((l) => !allowedRemoved(l))));
  const protectedDiff = spawnSync("git", ["diff", "--quiet", BASE_COMMIT, "--", "src/lib/access.ts", "src/types/index.ts", "src/data/mock.ts"], { cwd: ROOT });
  rec(`A access.ts, model Task (types/index.ts), dan seed (mock.ts) tidak diubah sejak ${BASE_COMMIT} (diff kosong)`, protectedDiff.status === 0, `exit ${protectedDiff.status}`);
  const hooks = read("lib/dev-test-hooks.ts");
  rec("A hook uji development (yang sudah ada) hanya ditambah changeTaskStatus, tetap dijaga NODE_ENV development", /changeTaskStatus/.test(hooks) && /NODE_ENV !== "development"/.test(hooks));
  const newRoutes = [
    spawnSync("git", ["ls-files", "--others", "--exclude-standard", "--", "src/app"], { cwd: ROOT, encoding: "utf8" }).stdout.trim(),
    spawnSync("git", ["diff", "--diff-filter=A", "--name-only", BASE_COMMIT, "--", "src/app"], { cwd: ROOT, encoding: "utf8" }).stdout.trim(),
  ].filter(Boolean).join(" ");
  rec(`A tidak ada route baru sejak ${BASE_COMMIT} (tanpa route debug publik)`, newRoutes === "", newRoutes);
  rec("A tidak ada role/persona di luar lima role resmi ('Tukang', 'Project Manager') di komponen, label baru, dan skrip ini", !/Tukang|Project Manager/i.test(field + read("lib/labels.ts").slice(read("lib/labels.ts").indexOf("U4-9 Part 2: ubah status tugas"))));
}

if (UNIT_ONLY) {
  finish();
  process.exit(results.failures.length ? 1 : 0);
}

// ================= B. Browser =================
const APP_PORT = 3570;
const BASE = `http://localhost:${APP_PORT}`;
const SESSION_KEY = "proyekin-demo-session";
const dev = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(APP_PORT)], { cwd: ROOT, stdio: "ignore" });
const browser = await createBrowser({ cdpPort: 9720 });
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

async function navigate(path) {
  // Penanda di dokumen LAMA: hilang hanya bila dokumen baru benar-benar menggantikannya.
  await evaluate(`window.__navMark = 1`).catch(() => null);
  await send("Page.navigate", { url: `${BASE}${path}` });
  await waitFor(() => evaluate(`window.__navMark === undefined && location.href.startsWith(${q(BASE)}) && document.readyState === "complete"`), 90000, `muat ${path}`);
  await evaluate(`document.fonts.ready.then(() => true)`);
}
async function setSession(userId) {
  await navigate("/masuk");
  await evaluate(`sessionStorage.clear(); sessionStorage.setItem(${q(SESSION_KEY)}, JSON.stringify({ userId: ${q(userId)}, loginAt: new Date().toISOString() }));`);
}
const outcome = () =>
  waitFor(
    () =>
      evaluate(`(() => {
        if (location.pathname === "/akses-ditolak") return "denied";
        const vis = (sel) => [...document.querySelectorAll(sel)].some((e) => e.checkVisibility());
        if (vis('[data-detail="not-found"]')) return "not-found";
        if (vis('[data-detail="found"]')) return "found";
        return null;
      })()`),
    25000,
    "hasil detail",
  ).catch(() => "timeout");
const DIAG = `(() => {
  const vis = (e) => !!e && e.checkVisibility();
  return {
    path: location.pathname,
    h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim()),
    guard: document.querySelector('[data-slot="access-guard"]')?.getAttribute("data-guard-status") ?? null,
    session: sessionStorage.getItem(${q(SESSION_KEY)}),
    user: (document.querySelector('[data-slot="sidebar-desktop"]')?.innerText ?? "").replace(/\s+/g, " ").slice(-50),
    main: (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 160),
  };
})()`;
const open = async (path, expected = "found") => {
  await navigate(path);
  const got = await outcome();
  // Hasil tak terduga dicatat sebagai kegagalan LENGKAP dengan isi halaman (bukan dibiarkan menjadi galat samar di langkah berikutnya).
  if (got !== expected) rec(`B halaman ${path} dibuka sebagai '${expected}'`, false, `hasil '${got}' — ${q(await evaluate(DIAG).catch(() => null))}`);
  // Tanda pada dokumen ini: bila hilang di tengah langkah, dokumen dimuat ulang (mis. dev server) dan status/pilihan lokal ikut hilang.
  await evaluate(`window.__docMark = ${q(path)}`).catch(() => null);
  return got;
};
const docMarkIs = (path) => evaluate(`window.__docMark === ${q(path)}`).catch(() => false);

const ED = `(() => {
  const vis = (e) => !!e && e.checkVisibility();
  const root = [...document.querySelectorAll('[data-detail="found"]')].find(vis);
  if (!root) return null;
  const rect = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) }; };
  const row = (card, name) => [...root.querySelectorAll('[data-slot="' + card + '"] dl > div')].find((r) => r.querySelector("dt")?.textContent.trim() === name)?.querySelector("dd");
  const sel = root.querySelector('[data-slot="task-status-editor"] select');
  const btn = root.querySelector('[data-action="save-task-status"]');
  const fb = root.querySelector('[data-slot="task-status-feedback"]');
  const bar = root.querySelector('[role="progressbar"]');
  return {
    id: root.getAttribute("data-id"),
    hasEditor: !!root.querySelector('[data-slot="task-status-editor"]'),
    select: sel ? { value: sel.value, options: [...sel.options].map((o) => o.textContent.trim()), disabled: sel.disabled, label: document.querySelector('label[for="' + sel.id + '"]')?.textContent.trim() ?? null, describedBy: !!sel.getAttribute("aria-describedby"), font: parseFloat(getComputedStyle(sel).fontSize), ...rect(sel) } : null,
    button: btn ? { text: btn.innerText.replace(/\\s+/g, " ").trim(), disabled: btn.hasAttribute("data-disabled") || btn.disabled, busy: btn.getAttribute("aria-busy"), type: btn.getAttribute("type"), ...rect(btn) } : null,
    feedback: fb ? { role: fb.getAttribute("role"), text: fb.innerText.replace(/\\s+/g, " ").trim(), kind: fb.querySelector("[data-feedback]")?.getAttribute("data-feedback") ?? null } : null,
    hint: root.querySelector('[data-slot="field-hint"]')?.textContent.trim() ?? null,
    viewOnly: root.querySelector('[data-slot="task-status-viewonly"]')?.textContent.trim() ?? null,
    status: row("task-status", "Status")?.innerText.trim() ?? null,
    progress: bar?.getAttribute("aria-valuenow") ?? null,
    progressLabel: bar?.getAttribute("aria-label") ?? null,
    assignee: row("task-info", "Penanggung jawab")?.innerText.trim() ?? null,
    controls: [...root.querySelectorAll("button, input, select, textarea, [role=slider]")].filter(vis).map((e) => e.tagName.toLowerCase() + (e.type && e.tagName === "INPUT" ? ":" + e.type : "")),
    progressInputs: root.querySelectorAll('input[type="range"], [role="slider"], [data-slot="task-progress"] input, [data-slot="task-progress"] select').length,
    archivedNote: root.querySelector('[data-slot="archived-note"]')?.innerText.replace(/\\s+/g, " ").trim() ?? null,
    activeAction: document.activeElement?.getAttribute?.("data-action") ?? null,
    activeSlot: document.activeElement?.getAttribute?.("data-slot") ?? null,
    activeTag: document.activeElement?.tagName ?? null,
  };
})()`;
const read = () => evaluate(ED);
const hookReady = () => waitFor(() => evaluate(`typeof window.__PROYEKIN_TEST__?.changeTaskStatus === "function"`), 30000, "hook uji development").catch(() => false);
const storeTask = (id) => evaluate(`(() => { const t = window.__PROYEKIN_TEST__.snapshot().tasks.find((x) => x.id === ${q(id)}); return t ? JSON.parse(JSON.stringify(t)) : null; })()`);
const waitEditor = async () => {
  const ok = await waitFor(() => evaluate(`!!document.querySelector('[data-slot="task-status-editor"] select') && !!document.querySelector('[data-action="save-task-status"]')`), 15000, "kontrol ubah status").catch(() => false);
  if (!ok) throw new Error(`kontrol ubah status tidak muncul di ${await evaluate("location.pathname")} (tanda dokumen: ${await evaluate("window.__docMark ?? 'hilang'")})`);
};
const setSelect = async (value) => {
  await waitEditor();
  return evaluate(`(() => { const s = document.querySelector('[data-slot="task-status-editor"] select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${q(value)}); s.dispatchEvent(new Event("change", { bubbles: true })); return s.value; })()`);
};
const clickSave = async () => {
  await waitEditor();
  return evaluate(`(() => { document.querySelector('[data-action="save-task-status"]').click(); return true; })()`);
};
const waitFeedback = (includes) => waitFor(async () => { const d = await read(); return d?.feedback?.text?.includes(includes) ? d : null; }, 8000, `pesan '${includes}'`).catch(() => null);
const OWNER = q(user(U.budi));
// Galat tak terduga di store (tanpa mengubah kode produksi): pembacaan array tugas MILIK STORE yang berikutnya melempar sekali lalu pemasangan
// dilepas sendiri. Dipasang ~70ms setelah klik, jauh sebelum jeda simulasi (300ms) selesai, sehingga panggilan pertama adalah mutasi di store.
const INJECT_STORE_ERROR = `(() => {
  const original = Array.prototype.find;
  window.__restoreFind = () => { Array.prototype.find = original; };
  Array.prototype.find = function (...args) {
    if (this === window.__PROYEKIN_TEST__.snapshot().tasks) {
      Array.prototype.find = original;
      throw new Error("galat uji tak terduga di store");
    }
    return original.apply(this, args);
  };
  return true;
})()`;

// B1. Owner 1280: kontrol, tidak simpan otomatis, loading, sukses, progres tidak berubah.
await setViewport({ width: 1280, height: 900 });
await setSession(U.budi);
rec("B budi 1280: /tugas/t-003 ditemukan", (await open("/tugas/t-003")) === "found");
const hook = await hookReady();
rec("B hook uji development yang sudah ada menyediakan changeTaskStatus (hanya development)", hook);
{
  let d = await read();
  results.measurements["budi t-003 awal"] = d;
  rec("B budi: kontrol ubah status tampil (label 'Ubah status', pilihan Belum Dimulai/Dalam Progres/Selesai, nilai awal = status sekarang)", !!d?.select && d.select.label === "Ubah status" && same(d.select.options, ["Belum Dimulai", "Dalam Progres", "Selesai"]) && d.select.value === "TODO" && d.status === "Belum Dimulai", q([d?.select, d?.status]));
  rec("B budi: tombol 'Simpan status' (type submit) nonaktif selagi tidak ada perubahan; petunjuk 'baru disimpan setelah Simpan status' tampil", d?.button?.text === "Simpan status" && d.button.disabled && d.button.type === "submit" && d.hint === "Perubahan baru disimpan setelah Anda memilih Simpan status.", q([d?.button, d?.hint]));
  rec("B budi: wilayah feedback role=status ada (kosong) sebelum aksi", d?.feedback?.role === "status" && d.feedback.text === "", q(d?.feedback));
  rec("B budi: progres hanya tampil (0% berlabel data demo), tanpa input/slider di kartu", d?.progress === "0" && d.progressLabel === "Progres TSK-003 (data demo)" && d.progressInputs === 0, q([d?.progress, d?.progressLabel, d?.progressInputs]));
  await shot("budi-t-003-awal-1280");

  await setSelect("DONE");
  await sleep(300);
  d = await read();
  const stored = await storeTask("t-003");
  rec("B budi: memilih 'Selesai' TIDAK menyimpan otomatis (badge tetap Belum Dimulai, store tetap TODO, tanpa pesan), tombol aktif", d?.status === "Belum Dimulai" && stored?.status === "TODO" && d.feedback.text === "" && d.select.value === "DONE" && !d.button.disabled, q([d?.status, stored?.status, d?.button?.disabled]));

  await clickSave();
  await sleep(90);
  d = await read();
  rec("B budi: saat menyimpan — tombol sibuk ('Menyimpan status', aria-busy) dan pilihan nonaktif; status belum berubah", d?.button?.busy === "true" && d.button.text.startsWith("Menyimpan status") && d.select.disabled && d.status === "Belum Dimulai", q([d?.button, d?.select?.disabled, d?.status]));
  d = await waitFeedback("diubah menjadi Selesai");
  results.measurements["budi t-003 sukses"] = d;
  const stored2 = await storeTask("t-003");
  rec("B budi: sukses — pesan role=status 'Status TSK-003 diubah menjadi Selesai (simulasi).', badge Selesai, store DONE", d?.feedback?.text === "Status TSK-003 diubah menjadi Selesai (simulasi)." && d.feedback.kind === "success" && d.status === "Selesai" && stored2?.status === "DONE", q([d?.feedback, d?.status, stored2?.status]));
  rec("B budi: progres TETAP 0% setelah DONE (tidak otomatis 100%); penanggung jawab tetap Eko Prasetyo; hanya status yang berubah di store", d?.progress === "0" && d.assignee === "Eko Prasetyo" && stored2?.progress === 0 && stored2.assigneeId === "u-005", q([d?.progress, d?.assignee, stored2]));
  rec("B budi: setelah sukses pilihan = status baru, tombol kembali nonaktif, form dapat dipakai lagi (tidak terkunci)", d?.select?.value === "DONE" && d.button.disabled && !d.select.disabled && !d.button.busy, q([d?.select, d?.button]));
  await checkOverflow("budi t-003 sukses 1280");
  await checkAxe("budi t-003 sukses 1280");
  await shot("budi-t-003-sukses-1280");
  await setSelect("TODO");
  await sleep(150);
  d = await read();
  rec("B budi: memilih ulang menghapus pesan SUKSES sebelumnya (tidak menyesatkan); status tetap Selesai sampai disimpan", d?.feedback?.text === "" && d.status === "Selesai" && d.select.value === "TODO" && !d.button.disabled, q([d?.feedback, d?.status, d?.select?.value]));

  // DONE tidak otomatis 100% dan TODO tidak otomatis 0%: t-001 (DONE, 100%) → TODO tetap 100%.
  rec("B budi: /tugas/t-001 (Selesai, 100%) ditemukan", (await open("/tugas/t-001")) === "found");
  await hookReady();
  await setSelect("TODO");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diubah menjadi Belum Dimulai");
  const t1 = await storeTask("t-001");
  rec("B budi: t-001 Selesai→Belum Dimulai: progres TETAP 100% (TODO tidak otomatis 0%)", d?.status === "Belum Dimulai" && d.progress === "100" && t1?.status === "TODO" && t1.progress === 100, q([d?.status, d?.progress, t1]));
}

// B2. Kirim ganda: dua klik berturut-turut hanya menghasilkan satu penyimpanan.
{
  rec("B budi: /tugas/t-005 ditemukan (kirim ganda)", (await open("/tugas/t-005")) === "found");
  await hookReady();
  rec("B budi: memilih 'Dalam Progres' pada t-005", (await setSelect("IN_PROGRESS")) === "IN_PROGRESS");
  await sleep(200);
  rec("B budi: dokumen t-005 tidak dimuat ulang di tengah langkah", await docMarkIs("/tugas/t-005"));
  await waitEditor();
  await evaluate(`(() => { const b = document.querySelector('[data-action="save-task-status"]'); b.click(); b.click(); setTimeout(() => b.click(), 40); return true; })()`);
  let d = await waitFeedback("diubah menjadi Dalam Progres");
  await sleep(900); // jika kirim ganda lolos, penyimpanan kedua (acuan lama) akan menjadi STALE dan menimpa pesan sukses
  const after = await read();
  const stored = await storeTask("t-005");
  rec("B budi: kirim ganda (3 klik cepat) — hanya satu penyimpanan: pesan akhir tetap sukses (bukan STALE), status Dalam Progres", !!d && after?.feedback?.kind === "success" && after.feedback.text === "Status TSK-005 diubah menjadi Dalam Progres (simulasi)." && stored?.status === "IN_PROGRESS", q([after?.feedback, stored?.status]));
}

// M1 (audit Opus): alat uji untuk wilayah status. LIVE_LOG mencatat urutan teks wilayah role="status" (pengganti pengumuman pembaca layar:
// isi wilayah live yang BERUBAH itulah yang diumumkan); regionInfo memeriksa role, ikon (bukan hanya warna), dan teks.
// saveThen: klik Simpan lalu jalankan perubahan "pengguna lain" pada tick yang SAMA, sebelum jeda simpan (300ms) selesai (tanpa bergantung waktu).
const LIVE_LOG_ON = `(() => {
  const el = document.querySelector('[data-slot="task-status-feedback"]');
  window.__live = [];
  const push = () => { const t = el.innerText.replace(/\\s+/g, " ").trim(); if (t && window.__live[window.__live.length - 1] !== t) window.__live.push(t); };
  push();
  window.__liveObs?.disconnect();
  window.__liveObs = new MutationObserver(push);
  window.__liveObs.observe(el, { childList: true, subtree: true, characterData: true });
  return true;
})()`;
const liveLog = () => evaluate(`window.__live ?? []`);
const focusSave = () => evaluate(`document.querySelector('[data-action="save-task-status"]').focus()`);
const saveThen = (js) => evaluate(`(() => { document.querySelector('[data-action="save-task-status"]').click(); ${js}; return true; })()`);
const regionInfo = () => evaluate(`(() => {
  const el = document.querySelector('[data-slot="task-status-feedback"]');
  const p = el?.querySelector("[data-feedback]");
  const svg = p?.querySelector("svg");
  return { role: el?.getAttribute("role"), ariaLive: el?.getAttribute("aria-live"), count: document.querySelectorAll('[data-slot="task-status-feedback"]').length, hasIcon: !!svg, iconHidden: svg?.getAttribute("aria-hidden") ?? null, kind: p?.getAttribute("data-feedback") ?? null };
})()`);
const WARN_IP = "Status tugas diubah di tempat lain menjadi Dalam Progres sejak halaman dibuka. Periksa status terbaru sebelum menyimpan.";
const STALE_IP = "Status tugas telah berubah menjadi Dalam Progres. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.";

// B3. STALE: status berubah di store saat form terbuka — peringatan awal; pilihan yang tidak disentuh diselaraskan pasif; pilihan baru
// TIDAK menyamakan acuan, jadi simpan pertama ditolak (STALE) tanpa mengubah data, lalu pesan berbeda, pilihan dipertahankan, simpan kedua berhasil.
{
  await open("/tugas/t-003"); // dokumen baru: store kembali ke seed (TODO)
  await hookReady();
  rec("B budi: t-003 kembali ke seed (Belum Dimulai) di dokumen baru", (await read())?.status === "Belum Dimulai");
  await waitEditor();
  await evaluate(LIVE_LOG_ON);
  await evaluate(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "IN_PROGRESS", "TODO")`);
  let d = await waitFeedback("diubah di tempat lain menjadi Dalam Progres");
  rec("B budi: status berubah di luar form → badge Dalam Progres dan PERINGATAN AWAL tampil di wilayah status (teks 'diubah di tempat lain')", d?.status === "Dalam Progres" && d.feedback.kind === "error" && d.feedback.text === WARN_IP, q([d?.status, d?.feedback]));
  rec("B budi: pilihan lama yang belum disentuh diselaraskan pasif ke status terbaru (pilihan menampilkan Dalam Progres) dan tombol Simpan nonaktif — tidak ada Simpan yang mengembalikan perubahan pengguna lain, tanpa putaran penolakan sia-sia", d?.select?.value === "IN_PROGRESS" && d.button.disabled === true, q([d?.select?.value, d?.button?.disabled]));
  await checkAxe("budi t-003 peringatan awal 1280");
  await setSelect("DONE");
  await sleep(250);
  d = await read();
  const storedA = await storeTask("t-003");
  rec("B budi: memilih Selesai SETELAH melihat peringatan TIDAK menyamakan acuan dan TIDAK menyimpan otomatis: peringatan awal tetap tampil, store tetap Dalam Progres, tombol Simpan aktif", d?.feedback?.text === WARN_IP && storedA?.status === "IN_PROGRESS" && d.select.value === "DONE" && d.button.disabled === false, q([d?.feedback, storedA?.status, d?.select?.value, d?.button?.disabled]));
  await focusSave();
  await evaluate(`document.querySelector('[data-action="save-task-status"]').click()`);
  d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  const log = await liveLog();
  const region = await regionInfo();
  rec("B M1 percobaan pertama: simpan Selesai ditolak STALE tanpa mutasi — store tetap Dalam Progres (bukan Selesai), progres 0%, penanggung jawab tetap Eko", stored?.status === "IN_PROGRESS" && stored.progress === 0 && stored.assigneeId === "u-005", q(stored));
  rec("B M1: UI memperoleh status aktual terbaru (badge Dalam Progres), pilihan pengguna (Selesai) DIPERTAHANKAN untuk ditinjau, tombol Simpan aktif — tidak ada simpan otomatis", d?.status === "Dalam Progres" && d.select.value === "DONE" && d.button.disabled === false && stored?.status === "IN_PROGRESS", q([d?.status, d?.select?.value, d?.button?.disabled]));
  rec("B M1: pesan STALE memakai teks Owner dengan nilai dinamis dan menyatakan pilihan belum disimpan", d?.feedback?.kind === "error" && d.feedback.role === "status" && d.feedback.text === STALE_IP, q(d?.feedback));
  rec("B M1 aksesibilitas: wilayah role=status tunggal tetap ada, teksnya BERUBAH dari peringatan awal ke pesan STALE (dua teks berbeda berurutan) sehingga diumumkan; tidak hanya warna (ikon dekoratif aria-hidden + teks)", region.role === "status" && region.count === 1 && region.ariaLive !== "off" && region.hasIcon && region.iconHidden === "true" && region.kind === "error" && log.length >= 2 && log[0] === WARN_IP && log[log.length - 1] === STALE_IP && new Set(log).size === log.length, q([region, log]));
  rec("B M1 aksesibilitas: fokus tidak hilang — tetap di tombol 'Simpan status' (tidak jatuh ke <body>)", d?.activeAction === "save-task-status", q([d?.activeAction, d?.activeTag]));
  await checkAxe("budi t-003 stale ditolak 1280");
  await shot("budi-t-003-stale-1280");
  await clickSave();
  d = await waitFeedback("diubah menjadi Selesai");
  const stored2 = await storeTask("t-003");
  rec("B M1: setelah meninjau, Simpan berikutnya BERHASIL (acuan sudah diperbarui; tidak ditolak lagi): Selesai, store Selesai, progres tetap 0%", d?.feedback?.kind === "success" && stored2?.status === "DONE" && stored2.progress === 0, q([d?.feedback, stored2?.status, stored2?.progress]));
}

// B3c. M1: status berubah di TENGAH penyimpanan (tanpa peringatan sebelumnya) → ditolak STALE tanpa mengubah data; acuan diperbarui, pilihan
// dipertahankan, pesan berbeda dan diumumkan; simpan berikutnya berhasil; perubahan baru lagi → STALE terdeteksi lagi.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await evaluate(LIVE_LOG_ON);
  await setSelect("DONE");
  await sleep(200);
  await focusSave();
  await saveThen(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "IN_PROGRESS", "TODO")`);
  let d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  const log = await liveLog();
  rec("B M1 perubahan di tengah simpan: ditolak STALE tanpa mutasi (store tetap Dalam Progres, bukan Selesai), pilihan Selesai dipertahankan, pesan Owner dengan nilai dinamis, fokus tetap di tombol", stored?.status === "IN_PROGRESS" && d?.select?.value === "DONE" && d.feedback.text === STALE_IP && d.activeAction === "save-task-status", q([stored?.status, d?.select?.value, d?.feedback?.text, d?.activeAction]));
  rec("B M1 aksesibilitas: urutan wilayah status [peringatan awal, pesan STALE] tanpa teks ganda (perubahan isi diumumkan)", log.length >= 2 && log[0] === WARN_IP && log[log.length - 1] === STALE_IP && new Set(log).size === log.length, q(log));
  await clickSave();
  d = await waitFeedback("diubah menjadi Selesai");
  rec("B M1: simpan berikutnya berhasil (Selesai)", d?.feedback?.kind === "success" && (await storeTask("t-003"))?.status === "DONE");
  await setSelect("IN_PROGRESS");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "TODO", "DONE")`);
  d = await waitFeedback("telah berubah menjadi Belum Dimulai");
  const stored3 = await storeTask("t-003");
  rec("B M1: bila status berubah LAGI (Selesai → Belum Dimulai) STALE terdeteksi kembali: store tetap Belum Dimulai (tidak tertimpa), pilihan Dalam Progres dipertahankan, pesan memakai nilai terbaru", d?.feedback?.kind === "error" && d.feedback.text === "Status tugas telah berubah menjadi Belum Dimulai. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan." && stored3?.status === "TODO" && d.select.value === "IN_PROGRESS", q([d?.feedback, d?.select?.value, stored3?.status]));
  await clickSave();
  d = await waitFeedback("diubah menjadi Dalam Progres");
  rec("B M1: setelah ditinjau lagi, simpan berhasil (Dalam Progres) — perlindungan konkurensi berjalan di setiap putaran", d?.feedback?.kind === "success" && (await storeTask("t-003"))?.status === "IN_PROGRESS");
}

// B3d. M1: hasil akhir sudah sama dengan pilihan pengguna (pengguna lain menyimpan nilai yang sama) → pesan 'sama', tanpa penyimpanan ganda.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("DONE");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "DONE", "TODO")`);
  const d = await waitFeedback("sama dengan pilihan Anda");
  const stored = await storeTask("t-003");
  rec("B M1: pengguna lain sudah menyimpan Selesai (sama dengan pilihan) → pesan 'Status tugas telah berubah menjadi Selesai, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.'; tombol nonaktif; store Selesai tanpa penyimpanan ganda", d?.feedback?.text === "Status tugas telah berubah menjadi Selesai, sama dengan pilihan Anda. Tidak ada yang perlu disimpan." && d.select.value === "DONE" && d.button.disabled === true && stored?.status === "DONE", q([d?.feedback?.text, d?.select?.value, d?.button?.disabled, stored?.status]));
}

// B3h. M1: pengguna yang SENGAJA memilih nilai lama untuk mengembalikan perubahan pengguna lain tidak dipaksa kembali ke status terbaru;
// simpannya tetap ditolak STALE lebih dulu (ditinjau), baru berhasil pada simpan berikutnya.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await evaluate(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "IN_PROGRESS", "TODO")`);
  let d = await waitFeedback("diubah di tempat lain menjadi Dalam Progres");
  rec("B M1: sebelum memilih apa pun, pilihan diselaraskan pasif ke Dalam Progres dan tombol Simpan nonaktif", d?.select?.value === "IN_PROGRESS" && d.button.disabled === true, q([d?.select?.value, d?.button?.disabled]));
  await setSelect("TODO");
  await sleep(250);
  d = await read();
  const storedA = await storeTask("t-003");
  rec("B M1: pengguna SENGAJA memilih nilai lama (Belum Dimulai) → pilihan tidak dipaksa kembali ke status terbaru (tetap Belum Dimulai), tombol Simpan aktif, belum ada penyimpanan (store tetap Dalam Progres)", d?.select?.value === "TODO" && d.button.disabled === false && storedA?.status === "IN_PROGRESS", q([d?.select?.value, d?.button?.disabled, storedA?.status]));
  await clickSave();
  d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  rec("B M1: simpan pengembalian ke nilai lama ditolak STALE lebih dulu tanpa mutasi (store tetap Dalam Progres), pilihan Belum Dimulai dipertahankan untuk ditinjau, pesan memakai nilai terbaru", stored?.status === "IN_PROGRESS" && d?.select?.value === "TODO" && d.feedback.text === STALE_IP, q([stored?.status, d?.select?.value, d?.feedback?.text]));
  await clickSave();
  d = await waitFeedback("diubah menjadi Belum Dimulai");
  rec("B M1: setelah ditinjau, pengembalian ke Belum Dimulai tersimpan (acuan sudah diperbarui)", d?.feedback?.kind === "success" && (await storeTask("t-003"))?.status === "TODO", q(d?.feedback));
}

// B3g. M1: pesan STALE lama GUGUR bila status berubah lagi sesudahnya (tidak menyesatkan); peringatan awal dengan nilai terbaru tampil.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("DONE");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "IN_PROGRESS", "TODO")`);
  let d = await waitFeedback("Pilihan Anda belum disimpan");
  rec("B M1: pesan STALE (Dalam Progres) tampil lebih dulu", d?.feedback?.text === STALE_IP, q(d?.feedback));
  await evaluate(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-003", "TODO", "IN_PROGRESS")`);
  d = await waitFeedback("diubah di tempat lain menjadi Belum Dimulai");
  rec("B M1: status berubah lagi (Belum Dimulai) → pesan STALE lama gugur (tidak menyebut Dalam Progres lagi), wilayah status kini memuat peringatan awal dengan nilai terbaru", d?.feedback?.kind === "error" && !d.feedback.text.includes("Pilihan Anda belum disimpan") && !d.feedback.text.includes("Dalam Progres") && d.status === "Belum Dimulai", q([d?.feedback, d?.status]));
}

// B3b. Pesan sukses lama tidak boleh menutupi perubahan dari operasi lain.
{
  await open("/tugas/t-005");
  await hookReady();
  await setSelect("IN_PROGRESS");
  await sleep(200);
  await clickSave();
  let d = await waitFeedback("diubah menjadi Dalam Progres");
  rec("B budi: sukses menyimpan Dalam Progres pada t-005 (dokumen baru)", d?.feedback?.kind === "success", q(d?.feedback));
  await evaluate(`window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "t-005", "DONE", "IN_PROGRESS")`);
  d = await waitFeedback("diubah di tempat lain menjadi Selesai");
  rec("B budi: setelah sukses, status diubah di tempat lain → peringatan STALE MENGGANTIKAN pesan sukses lama (tidak bertahan), badge Selesai", d?.feedback?.kind === "error" && d.feedback.text.startsWith("Status tugas diubah di tempat lain menjadi Selesai") && d.status === "Selesai", q([d?.feedback, d?.status]));
}

// B3e. M1: otorisasi tetap diperiksa ulang dan tidak ada nilai baru bocor ke pelaku yang aksesnya hilang saat status berubah di tengah simpan.
{
  await setSession(U.dewi);
  await open("/tugas/t-006");
  await hookReady();
  await waitEditor();
  await setSelect("DONE");
  await sleep(200);
  // Pada tick yang sama dengan klik Simpan: status berubah DAN tugas dialihkan ke Mandor (Dewi kehilangan akses).
  await saveThen(`(() => { const h = window.__PROYEKIN_TEST__; h.changeTaskStatus(${OWNER}, "t-006", "IN_PROGRESS", "TODO"); h.reassignTask(${OWNER}, "t-006", "u-003", "u-004"); })()`);
  const got = await waitFor(() => evaluate(`[...document.querySelectorAll('[data-detail="not-found"]')].some((e) => e.checkVisibility()) ? "not-found" : null`), 10000, "not-found setelah akses hilang").catch(() => "timeout");
  await sleep(700);
  const stored = await storeTask("t-006");
  const body = await evaluate(`document.body.innerText`);
  rec("B M1 otorisasi: Dewi kehilangan akses SAAT menyimpan di tengah perubahan status → halaman not-found dan status TIDAK diubah olehnya (store tetap Dalam Progres hasil pengguna lain, bukan Selesai)", got === "not-found" && stored?.status === "IN_PROGRESS" && stored.assigneeId === "u-003", q([got, stored?.status, stored?.assigneeId]));
  rec("B M1 tanpa kebocoran: halaman tidak menampilkan status terbaru, pesan STALE, nama penanggung jawab baru, atau judul tugas kepada Dewi", !/Dalam Progres|Pilihan Anda belum disimpan|telah berubah|diubah di tempat lain|Ahmad Rizal|Pemasangan keramik/.test(body), q(body.slice(0, 300)));
}

// B4. Siti (Admin principal), Ahmad (Mandor), Dewi (Anggota Tim).
{
  await setSession(U.siti);
  await open("/tugas/t-004");
  await hookReady();
  let d = await read();
  rec("B siti 1280: Admin principal p-002 melihat kontrol pada t-004", !!d?.select && d.status === "Dalam Progres" && d.select.value === "IN_PROGRESS", q([d?.select?.value, d?.status]));
  await setSelect("DONE");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diubah menjadi Selesai");
  rec("B siti: menyimpan t-004 → Selesai (sukses, progres tetap 35%)", d?.feedback?.text === "Status TSK-004 diubah menjadi Selesai (simulasi)." && d.progress === "35", q([d?.feedback, d?.progress]));
}
{
  await setSession(U.ahmad);
  await open("/tugas/t-001");
  await hookReady();
  let d = await read();
  rec("B ahmad (Mandor): tugas miliknya t-001 → kontrol tampil", !!d?.select && d.controls.join() === "select,button", q(d?.controls));
  await open("/tugas/t-002");
  d = await read();
  rec("B ahmad: tugas Anggota Tim (t-002, Dewi) di proyek yang sama → kontrol tampil", !!d?.select && d.assignee === "Dewi Lestari", q([d?.select?.value, d?.assignee]));
  await setSelect("DONE");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diubah menjadi Selesai");
  rec("B ahmad: menyimpan t-002 (milik Anggota Tim) → Selesai, progres tetap 60%, penanggung jawab tetap Dewi Lestari", d?.feedback?.text === "Status TSK-002 diubah menjadi Selesai (simulasi)." && d.progress === "60" && d.assignee === "Dewi Lestari", q([d?.feedback, d?.progress, d?.assignee]));
  await open("/tugas/t-003");
  d = await read();
  results.measurements["ahmad t-003 read-only"] = d;
  rec("B ahmad: tugas Mandor lain (t-003, Eko) hanya dapat DILIHAT — tanpa select dan tombol simpan", !!d && d.select === null && d.button === null, q([d?.select, d?.button]));
  rec("B ahmad: t-003 menampilkan 'Anda hanya dapat melihat status tugas ini.' dan tidak ada kontrol apa pun (button/select/input)", d?.viewOnly === "Anda hanya dapat melihat status tugas ini." && d.status === "Belum Dimulai" && d.controls.length === 0 && d.assignee === "Eko Prasetyo", q([d?.viewOnly, d?.status, d?.controls]));
  await checkAxe("ahmad t-003 read-only 1280");
  await shot("ahmad-t-003-readonly-1280");
}
{
  await setSession(U.dewi);
  await open("/tugas/t-002");
  await hookReady();
  let d = await read();
  rec("B dewi (Anggota Tim): tugas miliknya t-002 → kontrol tampil", !!d?.select && d.controls.join() === "select,button", q(d?.controls));
  await setSelect("TODO");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diubah menjadi Belum Dimulai");
  rec("B dewi: menyimpan t-002 → Belum Dimulai (sukses, progres tetap 60%)", d?.feedback?.text === "Status TSK-002 diubah menjadi Belum Dimulai (simulasi)." && d.progress === "60", q([d?.feedback, d?.progress]));
  rec("B dewi: tugas pengguna lain (t-001) tidak dapat dibuka (not-found), jadi tidak ada kontrol untuknya", (await open("/tugas/t-001", "not-found")) === "not-found");
}

// B5. Proyek Arsip: tidak ada kontrol, tidak ada kalimat 'hanya melihat' (penjelasan Arsip sudah ada), mutasi ditolak.
{
  await setSession(U.budi);
  await navigate("/tugas"); // halaman daftar (bukan detail)
  const ok = await hookReady();
  if (ok) {
    const id = await evaluate(`window.__PROYEKIN_TEST__.createTask({ projectId: "p-005", title: "Arsip uji status", status: "IN_PROGRESS", priority: "LOW", progress: 40 }).id`);
    await waitFor(() => evaluate(`!!document.querySelector('tr[data-task-id="${id}"] a')`), 15000, "baris runtime").catch(() => null);
    await evaluate(`document.querySelector('tr[data-task-id="${id}"] a').click()`);
    rec("B budi: tugas runtime di proyek Arsip terbuka", (await outcome()) === "found");
    const d = await read();
    rec("B budi: proyek Arsip — tanpa kontrol ubah (read-only), catatan Arsip tampil, status Dalam Progres tampil", d?.hasEditor === false && d.controls.length === 0 && d.archivedNote === "Proyek berstatus Arsip bersifat hanya baca." && d.status === "Dalam Progres", q([d?.hasEditor, d?.controls, d?.archivedNote]));
    const r = await evaluate(`JSON.parse(JSON.stringify(window.__PROYEKIN_TEST__.changeTaskStatus(${OWNER}, "${id}", "DONE", "IN_PROGRESS")))`);
    const stored = await storeTask(id);
    rec("B budi: mutasi langsung ke store pada proyek Arsip ditolak (ARCHIVED) dan status tetap Dalam Progres (bukan hanya tombol disembunyikan)", r?.ok === false && r.reason === "ARCHIVED" && stored?.status === "IN_PROGRESS", q([r, stored?.status]));
  }
}

// B6. Wewenang/Arsip berubah SAAT menyimpan (dalam jeda simulasi): ditolak, data tidak berubah.
{
  await setSession(U.siti);
  await open("/tugas/t-004");
  await hookReady();
  await setSelect("DONE");
  await sleep(200);
  await clickSave();
  await evaluate(`window.__PROYEKIN_TEST__.setProjectAdmin("p-002", null)`);
  const got = await waitFor(() => evaluate(`[...document.querySelectorAll('[data-detail="not-found"]')].some((e) => e.checkVisibility()) ? "not-found" : null`), 10000, "not-found setelah wewenang dicabut").catch(() => "timeout");
  await sleep(700);
  const stored = await storeTask("t-004");
  rec("B siti: Admin principal p-002 dicabut tepat saat menyimpan → halaman beralih ke not-found (akses hilang) dan status t-004 TIDAK berubah (tetap Dalam Progres)", got === "not-found" && stored?.status === "IN_PROGRESS", q([got, stored?.status]));
}
{
  await setSession(U.budi);
  await open("/tugas/t-003");
  await hookReady();
  await setSelect("DONE");
  await sleep(200);
  await clickSave();
  await evaluate(`(() => { const h = window.__PROYEKIN_TEST__; const p = h.snapshot().projects.find((x) => x.id === "p-001"); return !!h.updateProject("p-001", { name: p.name, client: p.client, description: p.description, location: p.location, startDate: p.startDate, endDate: p.endDate, status: "ARCHIVED" }); })()`);
  const d = await waitFeedback("sudah berstatus Arsip");
  const stored = await storeTask("t-003");
  rec("B budi: proyek menjadi Arsip tepat saat menyimpan → ditolak dengan pesan Arsip, status t-003 TIDAK berubah (tetap Belum Dimulai)", d?.feedback?.kind === "error" && d.feedback.text === "Proyek tugas ini sudah berstatus Arsip dan hanya dapat dibaca. Tidak ada data yang diubah." && stored?.status === "TODO", q([d?.feedback, stored?.status]));
  rec("B budi: setelah Arsip kontrol hilang (read-only) dan catatan Arsip tampil; pesan penolakan tetap terbaca", d?.select === null && d.controls.length === 0 && !!d.archivedNote, q([d?.controls, d?.archivedNote]));
  rec("B budi: formulir dilepas setelah ditolak → fokus dipindah ke wilayah pesan (tidak jatuh ke <body>)", d?.activeSlot === "task-status-feedback", q([d?.activeSlot, d?.activeTag]));
}

// B7. Keyboard: ArrowDown pada select, Tab ke tombol, Enter menyimpan; fokus tetap di tombol.
{
  await setSession(U.budi);
  await open("/tugas/t-005");
  await hookReady();
  await evaluate(`document.querySelector('[data-slot="task-status-editor"] select').focus()`);
  await pressKey("ArrowDown");
  await sleep(250);
  let d = await read();
  rec("B keyboard: ArrowDown pada select memilih status berikutnya (Dalam Progres) tanpa menyimpan", d?.select?.value === "IN_PROGRESS" && d.status === "Belum Dimulai" && d.activeTag === "SELECT", q([d?.select?.value, d?.status, d?.activeTag]));
  await pressKey("Tab");
  d = await read();
  rec("B keyboard: Tab memindahkan fokus ke tombol 'Simpan status'", d?.activeAction === "save-task-status", q(d?.activeAction));
  await pressKey("Enter");
  d = await waitFeedback("diubah menjadi Dalam Progres");
  rec("B keyboard: Enter pada tombol menyimpan; pesan sukses tampil; fokus TETAP di tombol (tidak jatuh ke <body>)", d?.status === "Dalam Progres" && d.activeAction === "save-task-status", q([d?.status, d?.activeAction, d?.activeTag]));
}

// B7b. Formulir dikirim saat pilihan sedang fokus: fokus dipindah ke tombol (tidak jatuh ke <body>) dan tetap di sana setelah selesai.
{
  await open("/tugas/t-005");
  await hookReady();
  await evaluate(`document.querySelector('[data-slot="task-status-editor"] select').focus()`);
  await pressKey("ArrowDown");
  await sleep(250);
  await evaluate(`document.querySelector('[data-slot="task-status-editor"] form').requestSubmit()`);
  await sleep(90);
  let d = await read();
  rec("B keyboard: formulir dikirim saat pilihan fokus → fokus pindah ke tombol (sibuk), tidak jatuh ke <body>", d?.activeAction === "save-task-status" && d.button.busy === "true", q([d?.activeAction, d?.activeTag, d?.button?.busy]));
  d = await waitFeedback("diubah menjadi Dalam Progres");
  rec("B keyboard: setelah selesai, fokus tetap di tombol 'Simpan status'", d?.status === "Dalam Progres" && d.activeAction === "save-task-status", q([d?.status, d?.activeAction]));
}

// B8. Responsif + aksesibilitas: 768, 375 (mobile + sentuhan).
await setViewport({ width: 768, height: 1024 });
{
  await setSession(U.ahmad);
  await open("/tugas/t-002");
  const d = await read();
  rec("B ahmad 768: kontrol tampil di dalam kartu, tanpa overflow", !!d?.select && d.button.right <= 768 && d.select.right <= 768, q([d?.select, d?.button]));
  await checkOverflow("ahmad t-002 768");
  await checkAxe("ahmad t-002 768");
  await shot("ahmad-t-002-768");
}
await setViewport({ width: 375, height: 800, mobile: true, touch: true });
{
  await setSession(U.dewi);
  rec("B dewi 375: emulasi sentuh aktif", (await evaluate(`navigator.maxTouchPoints`)) > 0 && (await evaluate(`innerWidth`)) === 375);
  await open("/tugas/t-006");
  await hookReady();
  let d = await read();
  results.measurements["dewi t-006 375"] = d;
  rec("B dewi 375: pilihan dan tombol tertumpuk (tombol di bawah pilihan), tinggi >= 44px, font pilihan >= 16px, di dalam viewport", !!d?.select && d.select.h >= 44 && d.button.h >= 44 && d.select.font >= 16 && d.button.y > d.select.y && d.select.right <= 375 && d.button.right <= 375, q([d?.select, d?.button]));
  await checkOverflow("dewi t-006 375");
  await checkAxe("dewi t-006 375");
  await shot("dewi-t-006-375");
  await setSelect("DONE");
  await sleep(200);
  await tap('[data-action="save-task-status"]');
  d = await waitFeedback("diubah menjadi Selesai");
  rec("B dewi 375: ketuk 'Simpan status' menyimpan (sukses 'Status TSK-006 diubah menjadi Selesai (simulasi).'), progres tetap 0%", d?.feedback?.text === "Status TSK-006 diubah menjadi Selesai (simulasi)." && d.progress === "0", q([d?.feedback, d?.progress]));
  await checkAxe("dewi t-006 sukses 375");
  await shot("dewi-t-006-sukses-375");
}
{
  // Read-only di mobile (Mandor melihat tugas Mandor lain).
  await setSession(U.ahmad);
  await open("/tugas/t-005");
  const d = await read();
  rec("B ahmad 375: tugas Mandor lain (t-005) read-only — kalimat penjelasan tampil, tanpa kontrol", d?.viewOnly === "Anda hanya dapat melihat status tugas ini." && d.controls.length === 0, q([d?.viewOnly, d?.controls]));
  await checkOverflow("ahmad t-005 read-only 375");
  await checkAxe("ahmad t-005 read-only 375");
  await shot("ahmad-t-005-readonly-375");
}

// B9. Galat tak terduga dari store (celah uji Part 2: try/finally): loading dilepas, tombol tidak macet, status tidak berubah, pesan galat tampil.
{
  await setSession(U.budi);
  rec("B budi: /tugas/t-003 ditemukan (galat tak terduga)", (await open("/tugas/t-003")) === "found");
  await hookReady();
  await setSelect("DONE");
  await sleep(200);
  await clickSave();
  await sleep(70);
  await evaluate(INJECT_STORE_ERROR);
  let d = await waitFeedback("belum tersimpan");
  await evaluate(`window.__restoreFind?.()`);
  const stored = await storeTask("t-003");
  rec("B galat tak terduga: pesan galat tampil (role=status) — 'Status belum tersimpan dan tetap Belum Dimulai. Coba lagi. Tidak ada data yang diubah.'", d?.feedback?.role === "status" && d.feedback.kind === "error" && d.feedback.text === "Status belum tersimpan dan tetap Belum Dimulai. Coba lagi. Tidak ada data yang diubah.", q(d?.feedback));
  rec("B galat tak terduga: status sebelumnya tidak berubah (store tetap TODO, badge Belum Dimulai)", stored?.status === "TODO" && d?.status === "Belum Dimulai", q([stored?.status, d?.status]));
  rec("B galat tak terduga: loading SELALU dilepas — tombol tidak sibuk (tanpa aria-busy), tidak macet nonaktif (pilihan Selesai ≠ Belum Dimulai), pilihan tidak terkunci", d?.button?.busy === null && d.button.disabled === false && d.button.text === "Simpan status" && d.select.disabled === false && d.select.value === "DONE", q([d?.button, d?.select]));
  await clickSave();
  d = await waitFeedback("diubah menjadi Selesai");
  const stored2 = await storeTask("t-003");
  rec("B galat tak terduga: setelah galat, simpan berikutnya berhasil (tidak macet): Selesai, store DONE", d?.feedback?.kind === "success" && d.status === "Selesai" && stored2?.status === "DONE", q([d?.feedback, d?.status, stored2?.status]));
}

await evaluate(`sessionStorage.clear()`);
finish();
cleanup();
process.exit(results.failures.length ? 1 : 0);
