// Pemeriksaan BUILDER U4-9 Part 3: ganti PENANGGUNG JAWAB tugas di /tugas/[taskId] (keputusan Owner 2026-11-17). Bukan audit independen.
// A (tanpa browser): `reassignTask` (mock-store.ts) diuji langsung terhadap persyaratan bisnis — matriks wewenang (Owner, Admin principal, Admin
//   lain, Mandor atas tugas Anggota Tim vs tugas Mandor, Anggota Tim, Guest), kandidat (hanya Mandor/Anggota Tim anggota proyek yang sama,
//   Mandor hanya Anggota Tim; membership dicabut; role berubah), Arsip, STALE, ERROR, urutan alasan, TANPA KEBOCORAN keberadaan tugas
//   (ID tidak ada = di luar lingkup), atomik, hanya assigneeId/assigneeName yang berubah (status, progres, tanggal, membership, role global,
//   tugas lain tidak), seed tidak dimutasi; plus pemeriksaan sumber.
// B (Chrome via CDP, dev server): alur UI nyata — kontrol hanya untuk yang berwenang dan daftar pilihan dari access.ts, TIDAK simpan otomatis,
//   loading dan kirim ganda, pesan sukses/ditolak lewat role="status", STALE, membership dicabut (saat dibuka dan saat menyimpan), wewenang
//   atau Arsip berubah saat menyimpan, galat tak terduga di store, 375 (mobile + sentuhan) / 768 / 1280, keyboard, axe.
// Nilai harapan ditulis LITERAL (bukan dihitung dari access.ts). Representasi UI mock, BUKAN otorisasi server.
// Jalankan: npm run check:u4-task-assignee [-- <folder-bukti>] [--unit-only]
import "./lib/register-ts.mjs";

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { createBrowser, sleep, waitFor } from "./lib/cdp.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const UNIT_ONLY = args.includes("--unit-only");
const OUT = resolve(args.find((a) => !a.startsWith("--")) ?? join(ROOT, ".u4-task-assignee-check"));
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
const U = { budi: "u-001", siti: "u-002", ahmad: "u-003", dewi: "u-004", eko: "u-005", rina: "u-006", fajar: "u-007" };
const TASKS = ["t-001", "t-002", "t-003", "t-004", "t-005", "t-006"];

// ================= A. Logika mutasi (tanpa browser) =================
const load = (rel) => import(pathToFileURL(join(ROOT, "src", rel)).href);
const mock = await load("data/mock.ts");
const store = await load("lib/mock-store.ts");
const access = await load("lib/access.ts");
const labels = await load("lib/labels.ts");
const user = (id) => mock.MOCK_USERS.find((u) => u.id === id);
const GUEST = { id: "u-guest", name: "Tamu", email: "t@x", role: "GUEST" };
// Fixture uji (HANYA di proses ini): Anggota Tim kedua. Seed hanya punya satu Anggota Tim (Dewi), padahal Mandor hanya boleh memilih
// Anggota Tim; tanpa fixture ini penugasan Mandor yang berhasil tidak dapat diuji. Dibuang lagi di akhir bagian A.
const FAJAR = { id: "u-007", name: "Fajar Nugroho", email: "fajar@proyekin.id", role: "ANGGOTA" };
mock.MOCK_USERS.push(FAJAR);
process.on("exit", () => {
  const index = mock.MOCK_USERS.indexOf(FAJAR);
  if (index >= 0) mock.MOCK_USERS.splice(index, 1); // dipulihkan pada exit apa pun, juga bila bagian A berhenti karena galat
});
const snap = () => store.getMockStoreSnapshot();
const task = (id) => snap().tasks.find((t) => t.id === id);
const eq = (label, actual, expected) => rec(`A ${label}`, same(actual, expected), `diharapkan ${q(expected)}, hasil ${q(actual)}`);
const fresh = () => {
  store.resetMockStore();
  return snap();
};
const withFajar = () => {
  fresh();
  FAJAR.role = "ANGGOTA";
  store.addProjectMember("p-001", FAJAR.id);
  return snap();
};
const assigneeOf = (id) => task(id).assigneeId;
const strip = (t) => Object.fromEntries(Object.entries(t).filter(([key]) => key !== "assigneeId" && key !== "assigneeName")); // semua field selain penanggung jawab
const REASSIGN = (who, id, to, expected) => store.reassignTask(typeof who === "string" ? user(who) : who, id, to, expected);

// A1. Owner dan Admin principal: kandidat hanya Mandor/Anggota Tim anggota proyek yang SAMA.
{
  for (const [who, id, to, name] of [
    [U.budi, "t-003", U.dewi, "Dewi Lestari"], // p-001: Eko (Mandor) → Dewi (Anggota Tim)
    [U.budi, "t-004", U.eko, "Eko Prasetyo"], // p-002: Ahmad → Eko
    [U.siti, "t-002", U.ahmad, "Ahmad Rizal"], // Admin principal p-001: Dewi → Ahmad (Mandor)
    [U.siti, "t-005", U.ahmad, "Ahmad Rizal"], // Admin principal p-002
  ]) {
    const before = fresh();
    const base = JSON.parse(JSON.stringify(before.tasks.find((t) => t.id === id)));
    const r = REASSIGN(who, id, to, base.assigneeId);
    const after = task(id);
    eq(`${who} mengganti penanggung jawab ${id} → ${to}: berhasil, hanya assigneeId dan assigneeName (dari relasi User) yang berubah`, [r.ok, after.assigneeId, after.assigneeName, same(strip(after), strip(base))], [true, to, name, true]);
    eq(`  ${who} ${id}: status, progres, tanggal tidak berubah; tugas lain, anggota, pengguna, proyek tidak tersentuh`, [after.status === base.status, after.progress === base.progress, after.dueDate === base.dueDate && after.startDate === base.startDate, TASKS.filter((x) => x !== id).every((x) => task(x) === before.tasks.find((t) => t.id === x)), snap().members === before.members, snap().users === before.users, snap().projects === before.projects], [true, true, true, true, true, true, true]);
  }
  const before = fresh();
  eq("seed tidak dimutasi setelah reassign: MOCK_TASKS t-003 tetap dipegang u-005", (() => { REASSIGN(U.budi, "t-003", U.dewi, U.eko); return mock.MOCK_TASKS.find((t) => t.id === "t-003").assigneeId; })(), "u-005");
  void before;
}
{
  // Kandidat tidak sah ditolak INVALID_ASSIGNEE dan penanggung jawab lama dipertahankan (data identik).
  const cases = [
    [U.budi, "t-004", U.dewi, "Owner → Anggota Tim yang bukan anggota proyek p-002"],
    [U.budi, "t-003", U.siti, "Owner → Admin Kantor (bukan Mandor/Anggota Tim)"],
    [U.budi, "t-003", U.budi, "Owner → Owner"],
    [U.budi, "t-003", U.rina, "Owner → Admin Kantor lain"],
    [U.budi, "t-003", "u-999", "Owner → pengguna tidak dikenal"],
    [U.budi, "t-003", "", "Owner → pilihan kosong"],
    [U.budi, "t-003", null, "Owner → null"],
    [U.budi, "t-003", 123, "Owner → bukan string"],
    [U.siti, "t-004", U.dewi, "Admin principal → Anggota Tim di luar proyek"],
  ];
  const out = cases.map(([who, id, to]) => {
    const before = fresh();
    const r = REASSIGN(who, id, to, before.tasks.find((t) => t.id === id).assigneeId);
    return same(r, { ok: false, reason: "INVALID_ASSIGNEE" }) && snap() === before;
  });
  eq(`kandidat tidak sah → INVALID_ASSIGNEE dan data tidak berubah (snapshot identik): ${cases.map((c) => c[3]).join("; ")}`, out, cases.map(() => true));
  const b = fresh();
  eq("kandidat sama dengan penanggung jawab sekarang → ERROR (tidak ada yang berubah), data tidak berubah", [REASSIGN(U.budi, "t-003", U.eko, U.eko), snap() === b], [{ ok: false, reason: "ERROR" }, true]);
}

// A2. Admin Kantor lain, Mandor (G1), Anggota Tim, Guest.
{
  const before = fresh();
  eq("Admin Kantor lain (Rina) tidak berwenang: semua tugas seed → NOT_FOUND (di luar lingkup), data tidak berubah", [TASKS.map((id) => REASSIGN(U.rina, id, U.dewi, before.tasks.find((t) => t.id === id).assigneeId).reason), snap() === before], [TASKS.map(() => "NOT_FOUND"), true]);
}
{
  // Mandor: HANYA antara Anggota Tim proyek yang sama, atas tugas yang dipegang Anggota Tim.
  withFajar();
  const ahmad = user(U.ahmad);
  const b0 = snap();
  const base = JSON.parse(JSON.stringify(task("t-002")));
  const ok = REASSIGN(ahmad, "t-002", FAJAR.id, U.dewi);
  eq("Mandor (Ahmad) mengganti tugas Anggota Tim (t-002, Dewi) ke Anggota Tim proyek yang sama (Fajar): berhasil, hanya penanggung jawab berubah", [ok.ok, assigneeOf("t-002"), task("t-002").assigneeName, same(strip(task("t-002")), strip(base))], [true, FAJAR.id, "Fajar Nugroho", true]);
  void b0;
  withFajar();
  const b1 = snap();
  const cases = [
    [ahmad, "t-002", U.eko, "INVALID_ASSIGNEE", "Mandor → Mandor lain (Eko)"],
    [ahmad, "t-002", U.ahmad, "INVALID_ASSIGNEE", "Mandor → dirinya sendiri (Mandor)"],
    [ahmad, "t-002", U.siti, "INVALID_ASSIGNEE", "Mandor → Admin Kantor"],
    [ahmad, "t-002", U.budi, "INVALID_ASSIGNEE", "Mandor → Owner"],
    [ahmad, "t-001", U.dewi, "FORBIDDEN", "Mandor atas tugasnya sendiri yang dipegang Mandor (t-001)"],
    [ahmad, "t-003", U.dewi, "FORBIDDEN", "Mandor atas tugas Mandor lain (t-003, Eko)"],
    [ahmad, "t-004", FAJAR.id, "FORBIDDEN", "Mandor atas tugas Mandor di p-002 (t-004)"],
    [ahmad, "t-005", U.dewi, "FORBIDDEN", "Mandor atas tugas Mandor lain di p-002 (t-005)"],
  ];
  const out = cases.map(([who, id, to, reason]) => {
    const r = REASSIGN(who, id, to, b1.tasks.find((t) => t.id === id).assigneeId);
    return same(r, { ok: false, reason }) && snap() === b1;
  });
  eq(`Mandor G1 fail-closed: ${cases.map((c) => c[4]).join("; ")} ditolak sesuai alasan, data tidak berubah`, out, cases.map(() => true));
  fresh();
  const noAssignee = store.createTask({ projectId: "p-001", title: "Tanpa penanggung jawab", status: "TODO", priority: "LOW", progress: 0 });
  const other = store.createTask({ projectId: "p-003", title: "Proyek lain", status: "TODO", priority: "LOW", assigneeId: U.ahmad, progress: 0 });
  eq("Mandor TIDAK boleh menugaskan tugas tanpa penanggung jawab (G1 fail-closed); tugas di proyek bukan keanggotaannya → NOT_FOUND", [REASSIGN(ahmad, noAssignee.id, U.dewi, undefined).reason, REASSIGN(ahmad, other.id, U.dewi, U.ahmad).reason], ["FORBIDDEN", "NOT_FOUND"]);
  eq("Owner boleh menugaskan tugas tanpa penanggung jawab (expected kosong atau undefined sama-sama cocok)", [REASSIGN(U.budi, noAssignee.id, U.dewi, "").ok, assigneeOf(noAssignee.id)], [true, U.dewi]);
}
{
  const before = fresh();
  const dewi = user(U.dewi);
  eq("Anggota Tim TIDAK boleh mengganti penanggung jawab, bahkan tugas miliknya sendiri (t-002, t-006) → FORBIDDEN, data tidak berubah", [REASSIGN(dewi, "t-002", U.ahmad, U.dewi).reason, REASSIGN(dewi, "t-006", U.eko, U.dewi).reason, snap() === before], ["FORBIDDEN", "FORBIDDEN", true]);
  eq("Anggota Tim pada tugas di luar lingkupnya (t-001, t-004) → NOT_FOUND (bukan FORBIDDEN)", [REASSIGN(dewi, "t-001", U.dewi, U.ahmad).reason, REASSIGN(dewi, "t-004", U.dewi, U.ahmad).reason], ["NOT_FOUND", "NOT_FOUND"]);
  eq("Guest dan aktor tidak valid (null, undefined, palsu) → FORBIDDEN, data tidak berubah", [GUEST, null, undefined, { id: "u-x", name: "P", email: "x@x", role: "OWNER" }].map((a) => REASSIGN(a, "t-003", U.dewi, U.eko).reason), ["FORBIDDEN", "FORBIDDEN", "FORBIDDEN", "FORBIDDEN"]);
  eq("role yang dipalsukan di objek pemanggil tidak dipercaya (Dewi berkedok OWNER tetap tidak berwenang)", [REASSIGN({ ...dewi, role: "OWNER" }, "t-002", U.ahmad, U.dewi).reason, REASSIGN({ ...dewi, role: "OWNER" }, "t-003", U.dewi, U.eko).reason], ["FORBIDDEN", "NOT_FOUND"]);
}

// A3. TANPA KEBOCORAN (keputusan F Owner): ID tidak ada dan tugas di luar lingkup memberi hasil IDENTIK; Guest/aktor tidak valid tidak membedakan.
{
  const probes = [
    [U.dewi, "t-001"],
    [U.dewi, "t-004"],
    [U.rina, "t-002"],
    [U.siti, "t-002"], // setelah p-001 berpindah Admin
  ];
  const out = probes.map(([who, id]) => {
    fresh();
    if (who === U.siti) store.setProjectAdmin("p-001", "u-006");
    const hidden = REASSIGN(who, id, U.ahmad, "u-x");
    const unknown = REASSIGN(who, "t-999", U.ahmad, "u-x");
    const wrongCandidate = REASSIGN(who, id, "u-999", "u-x");
    return same(hidden, unknown) && same(hidden, wrongCandidate) && same(hidden, { ok: false, reason: "NOT_FOUND" });
  });
  eq("tugas di luar lingkup dan ID tidak ada → hasil IDENTIK (NOT_FOUND), juga dengan kandidat/acuan yang salah (tidak mengungkap keberadaan, kandidat, atau penanggung jawab)", out, probes.map(() => true));
  fresh();
  eq("Guest/aktor tidak valid: hasil FORBIDDEN identik untuk tugas yang ada dan yang tidak ada", [GUEST, null, undefined].map((a) => same(REASSIGN(a, "t-001", U.dewi, U.ahmad), REASSIGN(a, "t-999", U.dewi, U.ahmad)) && REASSIGN(a, "t-001", U.dewi, U.ahmad).reason === "FORBIDDEN"), [true, true, true]);
  const b = fresh();
  eq("pelaku yang berhak melihat tetapi tidak berwenang (Ahmad t-003, Dewi t-002) → FORBIDDEN dengan acuan/kandidat apa pun (tanpa STALE/INVALID_ASSIGNEE yang membocorkan data)", [REASSIGN(U.ahmad, "t-003", "u-999", "u-x").reason, REASSIGN(U.ahmad, "t-003", U.dewi, U.ahmad).reason, REASSIGN(U.dewi, "t-002", "u-999", "u-x").reason, snap() === b], ["FORBIDDEN", "FORBIDDEN", "FORBIDDEN", true]);
}

// A4. Arsip, wewenang berubah sebelum mutasi, STALE, kirim ganda.
{
  fresh();
  const t = store.createTask({ projectId: "p-005", title: "Arsip", status: "IN_PROGRESS", priority: "LOW", assigneeId: U.ahmad, progress: 40 });
  const before = snap();
  eq("proyek Arsip (p-005): Owner ditolak ARCHIVED, data tidak berubah", [REASSIGN(U.budi, t.id, U.eko, U.ahmad), snap() === before], [{ ok: false, reason: "ARCHIVED" }, true]);
}
{
  fresh();
  const p1 = snap().projects.find((p) => p.id === "p-001");
  store.updateProject("p-001", { name: p1.name, client: p1.client, description: p1.description, location: p1.location, startDate: p1.startDate, endDate: p1.endDate, status: "ARCHIVED" });
  const before = snap();
  eq("p-001 menjadi Arsip SETELAH tombol tampil: Owner, Siti, Ahmad (Mandor), Dewi (hanya melihat) → ARCHIVED (diperiksa ulang di store); di luar lingkup tetap NOT_FOUND; data tidak berubah", [[U.budi, U.siti].map((w) => REASSIGN(w, "t-002", U.ahmad, U.dewi).reason), REASSIGN(U.ahmad, "t-002", U.eko, U.dewi).reason, REASSIGN(U.dewi, "t-002", U.ahmad, U.dewi).reason, REASSIGN(U.dewi, "t-003", U.ahmad, U.eko).reason, snap() === before], [["ARCHIVED", "ARCHIVED"], "ARCHIVED", "ARCHIVED", "NOT_FOUND", true]);
}
{
  fresh();
  const siti = user(U.siti);
  eq("sebelum dicabut: Siti berwenang mengganti penanggung jawab t-004 (canReassignTask)", access.canReassignTask(siti, task("t-004"), snap()), true);
  store.setProjectAdmin("p-002", null);
  const before = snap();
  eq("Admin principal p-002 dicabut: tugas keluar dari lingkup Siti → NOT_FOUND, data tidak berubah", [REASSIGN(siti, "t-004", U.eko, U.ahmad), snap() === before, assigneeOf("t-004")], [{ ok: false, reason: "NOT_FOUND" }, true, U.ahmad]);
}
{
  const before = fresh();
  eq("penanggung jawab berubah lewat operasi lain: acuan lama → STALE, data tidak berubah", [REASSIGN(U.budi, "t-003", U.dewi, U.ahmad), snap() === before], [{ ok: false, reason: "STALE" }, true]);
  const a = REASSIGN(U.budi, "t-003", U.dewi, U.eko); // A menyimpan lebih dulu
  const mid = snap();
  const b = REASSIGN(U.siti, "t-003", U.ahmad, U.eko); // B masih melihat Eko
  eq("dua pengguna melihat Eko: A menyimpan Dewi (berhasil), B menyimpan Ahmad → STALE; Dewi tidak tertimpa", [a.ok, b, assigneeOf("t-003"), snap() === mid], [true, { ok: false, reason: "STALE" }, U.dewi, true]);
  eq("setelah memakai penanggung jawab terbaru sebagai acuan, B berhasil", [REASSIGN(U.siti, "t-003", U.ahmad, U.dewi).ok, assigneeOf("t-003")], [true, U.ahmad]);
  fresh();
  const first = REASSIGN(U.budi, "t-003", U.dewi, U.eko);
  const m2 = snap();
  eq("kirim ganda (acuan sama): yang pertama berhasil, yang kedua STALE, data tidak berubah lagi", [first.ok, REASSIGN(U.budi, "t-003", U.dewi, U.eko), snap() === m2], [true, { ok: false, reason: "STALE" }, true]);
}

// A5. Membership dicabut, role kandidat berubah, kandidat berpindah sebelum mutasi.
{
  withFajar();
  eq("fixture: Fajar (Anggota Tim) anggota p-001 → Owner boleh menugaskan t-003 kepadanya (sebelum dicabut)", access.getAssigneeCandidates(user(U.budi), snap().projects.find((p) => p.id === "p-001"), snap(), task("t-003")).map((u) => u.id), [U.ahmad, U.dewi, U.eko, FAJAR.id]);
  store.removeProjectMember("p-001", FAJAR.id);
  const before = snap();
  eq("membership Fajar dicabut sebelum menyimpan → INVALID_ASSIGNEE (Owner dan Mandor), penanggung jawab lama dipertahankan, data tidak berubah", [REASSIGN(U.budi, "t-003", FAJAR.id, U.eko).reason, REASSIGN(U.ahmad, "t-002", FAJAR.id, U.dewi).reason, snap() === before, assigneeOf("t-003"), assigneeOf("t-002")], ["INVALID_ASSIGNEE", "INVALID_ASSIGNEE", true, U.eko, U.dewi]);
}
{
  withFajar();
  FAJAR.role = "ADMIN"; // role global kandidat berubah setelah ia terdaftar
  const before = snap();
  eq("role kandidat berubah (bukan lagi Mandor/Anggota Tim) → INVALID_ASSIGNEE, data tidak berubah", [REASSIGN(U.budi, "t-003", FAJAR.id, U.eko).reason, REASSIGN(U.ahmad, "t-002", FAJAR.id, U.dewi).reason, snap() === before], ["INVALID_ASSIGNEE", "INVALID_ASSIGNEE", true]);
  FAJAR.role = "MANDOR"; // menjadi Mandor: sah bagi Owner, tidak bagi Mandor
  eq("kandidat berubah menjadi Mandor: sah bagi Owner, tetapi Mandor tidak boleh memilih Mandor (INVALID_ASSIGNEE)", [REASSIGN(U.ahmad, "t-002", FAJAR.id, U.dewi).reason, REASSIGN(U.budi, "t-003", FAJAR.id, U.eko).ok], ["INVALID_ASSIGNEE", true]);
  FAJAR.role = "ANGGOTA";
}

// A6. Urutan alasan (tanpa kebocoran) dan atomik.
{
  const before = fresh();
  eq("Arsip mendahului STALE/INVALID_ASSIGNEE/FORBIDDEN untuk pelaku yang melihat", (() => {
    const p1 = snap().projects.find((p) => p.id === "p-001");
    store.updateProject("p-001", { name: p1.name, client: p1.client, description: p1.description, location: p1.location, startDate: p1.startDate, endDate: p1.endDate, status: "ARCHIVED" });
    return [REASSIGN(U.budi, "t-003", "u-999", U.ahmad).reason, REASSIGN(U.ahmad, "t-003", "u-999", U.ahmad).reason];
  })(), ["ARCHIVED", "ARCHIVED"]);
  void before;
  fresh();
  eq("STALE mendahului INVALID_ASSIGNEE untuk pelaku berwenang (acuan salah + kandidat tidak sah → STALE)", REASSIGN(U.budi, "t-003", "u-999", U.ahmad).reason, "STALE");
  const b = fresh();
  const r = REASSIGN(U.budi, "t-003", U.dewi, U.eko);
  eq("mutasi atomik: satu perubahan state (tugas baru), membership/pengguna/proyek identik, tugas lain objek yang sama", [r.ok, snap() !== b, snap().tasks !== b.tasks, snap().members === b.members, snap().users === b.users, snap().projects === b.projects, ["t-001", "t-002", "t-004", "t-005", "t-006"].every((id) => task(id) === b.tasks.find((t) => t.id === id))], [true, true, true, true, true, true, true]);
}

// A7. Teks dan pemeriksaan sumber.
{
  eq("pesan sukses menyebut kode dan nama baru dan (simulasi)", labels.getTaskAssigneeSuccessText("TSK-003", "Dewi Lestari"), "Penanggung jawab TSK-003 diganti menjadi Dewi Lestari (simulasi).");
  const reasons = ["FORBIDDEN", "ARCHIVED", "NOT_FOUND", "INVALID_ASSIGNEE", "STALE", "ERROR"];
  const texts = reasons.map((r) => labels.getTaskAssigneeFailureText(r, { currentName: "Dewi Lestari", candidateName: "Fajar Nugroho" }));
  rec("A semua pesan penolakan menyebut 'Tidak ada data yang diubah.', Bahasa Indonesia", texts.every((t) => t.includes("Tidak ada data yang diubah.")), q(texts));
  rec("A pesan NOT_FOUND tidak mengungkap sebab (tidak menyebut 'akses', 'lingkup', 'ditolak', atau kode tugas) dan SAMA untuk ID tidak ada dan di luar akses", !/akses|lingkup|ditolak|TSK-|berhak/i.test(texts[2]) && texts[2] === "Tugas ini tidak tersedia. Tidak ada data yang diubah.", texts[2]);
  rec("A pesan INVALID_ASSIGNEE menyebut kandidat dan alasan umum", texts[3].includes("Fajar Nugroho") && texts[3].includes("keanggotaan proyek atau perannya berubah"), texts[3]);
  const invalidChoice = labels.getTaskAssigneeInvalidChoiceText("Fajar Nugroho");
  rec("A (R1) teks pilihan tidak sah menyebut nama, sebab, 'tidak berlaku', ajakan memilih yang sah atau mengosongkan pilihan, 'Tidak ada data yang diubah.', dan TIDAK menyuruh menekan Simpan atau menyatakan 'belum disimpan'", invalidChoice.includes("Fajar Nugroho") && invalidChoice.includes("keanggotaan proyek atau perannya berubah") && invalidChoice.includes("Pilihan tersebut tidak berlaku") && invalidChoice.includes("Pilih penanggung jawab lain yang sah atau kosongkan pilihan.") && invalidChoice.includes("Tidak ada data yang diubah.") && !/tekan Simpan|belum disimpan/.test(invalidChoice) && labels.getTaskAssigneeInvalidChoiceText().startsWith("Pilihan ini tidak lagi"), invalidChoice);
  // M1 (audit Opus): pesan STALE (setelah simpan ditolak) memakai teks Owner dan nama dinamis; peringatan awal (sebelum simpan) berbeda.
  const NAMES = ["Ahmad Rizal", "Dewi Lestari", "Eko Prasetyo"];
  const staleKeep = NAMES.map((n) => labels.getTaskAssigneeStaleText(n, "kept"));
  const staleSame = NAMES.map((n) => labels.getTaskAssigneeStaleText(n, "same"));
  const staleDiscard = NAMES.map((n) => labels.getTaskAssigneeStaleText(n, "discarded"));
  const drift = NAMES.map((n) => labels.getTaskAssigneeDriftText(n));
  rec("A pesan STALE (pilihan dipertahankan) menyebut penanggung jawab terbaru SECARA DINAMIS untuk tiap nama, 'Pilihan Anda belum disimpan', dan langkah berikutnya (periksa kembali, tekan Simpan)", NAMES.every((n, i) => staleKeep[i].includes(n)) && staleKeep.every((t) => t.includes("Pilihan Anda belum disimpan.") && t.includes("Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.")) && new Set(staleKeep).size === 3, q(staleKeep));
  rec("A pesan STALE mengikuti pola teks Owner persis untuk Dewi Lestari: 'Penanggung jawab tugas telah berubah menjadi Dewi Lestari. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.'", staleKeep[1] === "Penanggung jawab tugas telah berubah menjadi Dewi Lestari. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.", staleKeep[1]);
  rec("A peringatan awal (drift) menyebut penanggung jawab terbaru dinamis dan BERBEDA dari pesan STALE untuk setiap nama dan varian (isi wilayah role=status berubah, jadi diumumkan)", NAMES.every((n, i) => drift[i].includes(n) && ![staleKeep[i], staleSame[i], staleDiscard[i]].includes(drift[i]) && !drift[i].includes("Pilihan Anda belum disimpan")), q(drift));
  rec("A varian 'sama' (pilihan sudah sama dengan penanggung jawab terbaru) menyebut nama dinamis, tidak menyiratkan gagal, dan tidak menyuruh menekan Simpan", NAMES.every((n, i) => staleSame[i].includes(`menjadi ${n}, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.`) && !staleSame[i].includes("tekan Simpan") && !staleSame[i].includes("belum disimpan")), q(staleSame));
  rec("A varian 'tidak berlaku' (pilihan tidak dipertahankan) menyebut nama dinamis, 'Tidak ada data yang diubah.', dan tidak menyuruh menekan Simpan atau menyatakan pilihan 'belum disimpan'", NAMES.every((n, i) => staleDiscard[i].includes(n) && staleDiscard[i].includes("Tidak ada data yang diubah.") && !staleDiscard[i].includes("tekan Simpan") && !staleDiscard[i].includes("Pilihan Anda belum disimpan")), q(staleDiscard));
  rec("A getTaskAssigneeFailureText('STALE') memakai varian 'tidak berlaku' (tetap menyebut 'Tidak ada data yang diubah.', bukan lagi 'pilih dan simpan ulang')", texts[4] === labels.getTaskAssigneeStaleText("Dewi Lestari", "discarded") && !texts[4].includes("pilih dan simpan ulang"), texts[4]);
  const noName = ["kept", "same", "discarded"].map((c) => labels.getTaskAssigneeStaleText(undefined, c));
  rec("A STALE tanpa hak lihat (tanpa nama) memakai kalimat umum untuk semua varian: tidak menyebut nama mana pun (tidak membocorkan nama baru)", noName.every((t) => !NAMES.some((n) => t.includes(n)) && !t.includes("belum ditugaskan")) && noName[0].includes("Pilihan Anda belum disimpan.") && noName[2].includes("Tidak ada data yang diubah.") && !noName[1].includes("Pilih ") && !noName[2].includes("Pilih "), q(noName));
  const invalidDiscard = labels.getTaskAssigneeStaleText("Dewi Lestari", "discarded", "Fajar Nugroho");
  rec("A varian 'tidak berlaku' dengan pilihan yang tidak sah lagi menyebut nama pilihan dan sebabnya (keanggotaan/peran berubah), 'Tidak ada data yang diubah.', dan nama terbaru", invalidDiscard === "Penanggung jawab tugas telah berubah menjadi Dewi Lestari. Fajar Nugroho tidak lagi dapat dipilih karena keanggotaan proyek atau perannya berubah. Tidak ada data yang diubah. Pilih penanggung jawab lain bila Anda masih ingin menggantinya.", invalidDiscard);
  const unassigned = [labels.getTaskAssigneeStaleText(null, "kept"), labels.getTaskAssigneeDriftText(null)];
  rec("A tugas yang kini tanpa penanggung jawab dibahasakan wajar ('dan kini belum ditugaskan'), bukan 'menjadi belum ditugaskan'", unassigned.every((t) => t.includes("dan kini belum ditugaskan") && !t.includes("menjadi belum ditugaskan")), q(unassigned));
  const errNoName = labels.getTaskAssigneeFailureText("ERROR", {});
  rec("A pesan ERROR tanpa nama tidak mengklaim siapa yang 'tetap' bertugas (tanpa 'belum ditugaskan' palsu); dengan nama tetap menyebutnya", !errNoName.includes("tetap") && errNoName.includes("Tidak ada data yang diubah.") && labels.getTaskAssigneeFailureText("ERROR", { currentName: "Eko Prasetyo" }).includes("tetap Eko Prasetyo"), errNoName);
  const read = (rel) => {
    try {
      return readFileSync(join(ROOT, "src", rel), "utf8");
    } catch {
      return "";
    }
  };
  const strip2 = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const field = strip2(read("components/tasks/task-assignee-field.tsx"));
  const storeSrc = read("lib/mock-store.ts");
  const fnStart = storeSrc.indexOf("export function reassignTask");
  const fn = strip2(storeSrc.slice(fnStart));
  const selectFn = field.slice(field.indexOf("function handleSelect"), field.indexOf("async function handleSubmit"));
  rec("A sumber: kandidat dan wewenang hanya dari access.ts (getAssigneeCandidates + canReassignTask); tanpa sumber kandidat kedua (tanpa MOCK_USERS, TASK_ASSIGNEE_ROLES, atau filter role sendiri) dan tanpa .role (selain ROLE_LABELS[user.role] untuk label tampilan) atau literal role", !!field && /getAssigneeCandidates\(/.test(field) && /canReassignTask\(/.test(field) && !/MOCK_USERS|@\/data\/mock|TASK_ASSIGNEE_ROLES|data\.users\.filter|\.role\b|"(OWNER|ADMIN|MANDOR|ANGGOTA|GUEST)"/.test(field.replace(/ROLE_LABELS\[user\.role\]/g, "")));
  rec("A sumber: nama kandidat dari relasi User (getUserName), tidak dari salinan lama Task.assigneeName", /getUserName\(/.test(field) && !/assigneeName/.test(field));
  rec("A sumber (M1): setelah STALE acuan diperbarui (setExpected ke penanggung jawab terbaru), hasil pilihan dibedakan (choice same/discarded/kept; dipertahankan hanya bila masih kandidat sah via candidateIds), data terbaru dibaca hanya lewat readLatest yang dijaga canViewTask, peringatan awal memakai getTaskAssigneeDriftText, dan pesan penolakan STALE bukan lagi teks peringatan", /readLatest\(\)/.test(field) && /canViewTask\(actor, latest, snapshot\)/.test(field) && /setExpected\(info\.assigneeId\)/.test(field) && /StaleChoiceOutcome/.test(field) && /"same"[\s\S]*"discarded"[\s\S]*"kept"/.test(field) && /candidateIds\.includes\(target\)/.test(field) && /getTaskAssigneeDriftText\(/.test(field) && /getTaskAssigneeStaleText\(/.test(field) && !/getTaskAssigneeFailureText\("STALE"/.test(field));
  rec("A sumber (M1): nama penanggung jawab terbaru dari store hanya dipakai untuk STALE dan ERROR lewat readLatest (dijaga canViewTask) — bukan untuk FORBIDDEN/ARCHIVED/NOT_FOUND/INVALID_ASSIGNEE (tanpa nilai baru bagi pelaku yang aksesnya berubah)", /result\.reason === "ERROR" \? \(readLatest\(\)\?\.name \?\? undefined\) : undefined/.test(field) && (field.match(/readLatest\(\)/g) || []).length === 3);
  rec("A sumber (R1/R2): notice pilihan tidak sah MENGGANTI pesan lama tanpa syarat (setFeedback(invalidNotice), bukan mempertahankan galat sebelumnya) dan memakai getTaskAssigneeInvalidChoiceText", /setFeedback\(invalidNotice\)/.test(field) && !/previous\?\.kind === "error" \? previous : invalidNotice/.test(field) && /getTaskAssigneeInvalidChoiceText\(/.test(field));
  rec("A sumber (M1): memilih ulang TIDAK menyamakan acuan (handleSelect tanpa setExpected: tidak ada penimpaan tanpa penolakan STALE) dan pesan STALE lama gugur bila nilai berubah lagi (staleFor) — tanpa simpan otomatis (reassignTask tetap hanya di handleSubmit)", !/setExpected\(/.test(selectFn) && /staleFor/.test(field) && (field.match(/reassignTask\(/g) || []).length === 1);
  rec("A sumber (M1): 'belum ditugaskan' (null) diturunkan dari !assigneeId, bukan dari hasil pencarian nama (relasi User yang hilang = tidak diketahui, tanpa klaim palsu)", /id \? getUserName\(users, id\) : null/.test(field) && !/getUserName\([^)]*\) \?\? null/.test(field));
  rec("A sumber: Select hanya mengubah pilihan lokal lewat handleSelect (tanpa simpan otomatis); reassignTask dipanggil tepat sekali, di handleSubmit, di dalam try/finally", /onChange=\{handleSelect\}/.test(field) && /setSelected\(/.test(selectFn) && !/reassignTask\(/.test(selectFn) && (field.match(/reassignTask\(/g) || []).length === 1 && field.indexOf("reassignTask(") > field.indexOf("async function handleSubmit") && /try \{[\s\S]*reassignTask\([\s\S]*\} catch[\s\S]*\} finally/.test(field));
  rec("A sumber: tombol simpan eksplisit (type=submit) di <form onSubmit>, pencegahan kirim ganda (busyRef + loading), role=\"status\"", /<form[^>]*\sonSubmit=\{handleSubmit\}/.test(field) && /type="submit"/.test(field) && /busyRef\.current/.test(field) && /loading=\{saving\}/.test(field) && /role="status"/.test(field));
  rec("A sumber: memakai Select, Label, Button existing (tanpa <select>/<button> mentah), label dari labels.ts, tanpa warna mentah, tanpa input progres/status", /<Select\b/.test(field) && /<Button\b/.test(field) && /<Label\b/.test(field) && !/<select|<button|<input/.test(field) && /TASK_ASSIGNEE_EDIT_TEXT/.test(field) && !/#[0-9a-fA-F]{3,8}\b|\b(?:bg|text|border)-(?:red|green|blue|orange|amber|gray|slate|zinc|white|black)(?:-\d{2,3})?\b/.test(field) && !/progress|status:/.test(field));
  rec("A sumber: store.reassignTask memakai gerbang bersama + canReassignTask + getAssigneeCandidates (access.ts), tanpa .role dan tanpa penyimpanan permanen atau jaringan", /resolveTaskActor\(/.test(fn) && /findVisibleTask\(/.test(fn) && /canReassignTask\(/.test(fn) && /getAssigneeCandidates\(/.test(fn) && !/\.role\b/.test(strip2(storeSrc)) && !/localStorage|sessionStorage|indexedDB|fetch\(/.test(strip2(storeSrc)));
  rec("A sumber: store.reassignTask hanya menulis assigneeId dan assigneeName ({ ...task, assigneeId, assigneeName }), satu commit, tanpa menyentuh status/progres/tanggal/membership/pengguna", /\{ \.\.\.task, assigneeId: assignee\.id, assigneeName: assignee\.name \}/.test(fn) && (fn.match(/commit\(/g) || []).length === 1 && !/status|progress|dueDate|startDate|members|users:/.test(fn.replace(/getAssigneeCandidates|resolveTaskActor|findVisibleTask|state\.users/g, "")));
  const diff = spawnSync("git", ["diff", "-U0", BASE_COMMIT, "--", "src/lib/mock-store.ts"], { cwd: ROOT, encoding: "utf8" }).stdout;
  const removed = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
  const allowedRemoved = (l) => /^-\s*(countMemberTasks,|getProjectDeleteBlockers,|isEligibleAdminPrincipal,|isEligibleProjectMember,|isProjectReadOnly,|\} from "@\/lib\/access";|import \{|import type \{ Project, ProjectMember, Task, User \} from "@\/types";)\s*$/.test(l);
  rec("A fungsi store lama (proyek, anggota, Admin principal, tugas, createTask) tidak diubah: baris yang dihapus dari mock-store.ts sejak commit dasar hanya bagian import", removed.every(allowedRemoved), q(removed.filter((l) => !allowedRemoved(l))));
  const protectedDiff = spawnSync("git", ["diff", "--quiet", BASE_COMMIT, "--", "src/lib/access.ts", "src/types/index.ts", "src/data/mock.ts"], { cwd: ROOT });
  rec(`A access.ts, model Task (types/index.ts), dan seed (mock.ts) tidak diubah sejak ${BASE_COMMIT} (diff kosong)`, protectedDiff.status === 0, `exit ${protectedDiff.status}`);
  const hooks = read("lib/dev-test-hooks.ts");
  rec("A hook uji development (yang sudah ada) hanya ditambah reassignTask dan tetap dijaga NODE_ENV development", /reassignTask/.test(hooks) && /NODE_ENV !== "development"/.test(hooks));
  const newRoutes = [
    spawnSync("git", ["ls-files", "--others", "--exclude-standard", "--", "src/app"], { cwd: ROOT, encoding: "utf8" }).stdout.trim(),
    spawnSync("git", ["diff", "--diff-filter=A", "--name-only", BASE_COMMIT, "--", "src/app"], { cwd: ROOT, encoding: "utf8" }).stdout.trim(),
  ].filter(Boolean).join(" ");
  rec(`A tidak ada route baru sejak ${BASE_COMMIT} (tanpa route debug publik)`, newRoutes === "", newRoutes);
  rec("A tidak ada role/persona di luar lima role resmi ('Tukang', 'Project Manager') di komponen dan label baru", !/Tukang|Project Manager/i.test(field + read("lib/labels.ts").slice(read("lib/labels.ts").indexOf("U4-9 Part 3: ganti penanggung jawab"))));
}
mock.MOCK_USERS.splice(mock.MOCK_USERS.indexOf(FAJAR), 1); // buang fixture uji dari data seed proses ini
store.resetMockStore();

if (UNIT_ONLY) {
  finish();
  process.exit(results.failures.length ? 1 : 0);
}

// ================= B. Browser =================
const APP_PORT = 3571;
const BASE = `http://localhost:${APP_PORT}`;
const SESSION_KEY = "proyekin-demo-session";
const dev = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(APP_PORT)], { cwd: ROOT, stdio: "ignore" });
const browser = await createBrowser({ cdpPort: 9721 });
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
await send("Page.navigate", { url: `${BASE}/tugas/t-003` });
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
    user: (document.querySelector('[data-slot="sidebar-desktop"]')?.innerText ?? "").replace(/\\s+/g, " ").slice(-50),
    main: (document.querySelector("main")?.innerText ?? "").replace(/\\s+/g, " ").slice(0, 160),
  };
})()`;
const open = async (path, expected = "found") => {
  await navigate(path);
  const got = await outcome();
  // Hasil tak terduga dicatat sebagai kegagalan LENGKAP dengan isi halaman (bukan galat samar di langkah berikutnya).
  if (got !== expected) rec(`B halaman ${path} dibuka sebagai '${expected}'`, false, `hasil '${got}' — ${q(await evaluate(DIAG).catch(() => null))}`);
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
  const ed = root.querySelector('[data-slot="task-assignee-editor"]');
  const sel = ed?.querySelector("select");
  const btn = root.querySelector('[data-action="save-task-assignee"]');
  const fb = root.querySelector('[data-slot="task-assignee-feedback"]');
  const bar = root.querySelector('[role="progressbar"]');
  return {
    id: root.getAttribute("data-id"),
    hasEditor: !!ed,
    assignee: row("task-info", "Penanggung jawab")?.innerText.trim() ?? null,
    select: sel ? { value: sel.value, options: [...sel.options].map((o) => o.textContent.trim()), optionValues: [...sel.options].map((o) => o.value), disabled: sel.disabled, label: document.querySelector('label[for="' + sel.id + '"]')?.textContent.trim() ?? null, describedBy: !!sel.getAttribute("aria-describedby"), font: parseFloat(getComputedStyle(sel).fontSize), ...rect(sel) } : null,
    button: btn ? { text: btn.innerText.replace(/\\s+/g, " ").trim(), disabled: btn.hasAttribute("data-disabled") || btn.disabled, busy: btn.getAttribute("aria-busy"), type: btn.getAttribute("type"), ...rect(btn) } : null,
    feedback: fb ? { role: fb.getAttribute("role"), text: fb.innerText.replace(/\\s+/g, " ").trim(), kind: fb.querySelector("[data-feedback]")?.getAttribute("data-feedback") ?? null } : null,
    viewOnly: root.querySelector('[data-slot="task-assignee-viewonly"]')?.textContent.trim() ?? null,
    noCandidates: root.querySelector('[data-slot="task-assignee-nocandidates"]')?.textContent.trim() ?? null,
    status: row("task-status", "Status")?.innerText.trim() ?? null,
    statusEditor: !!root.querySelector('[data-slot="task-status-editor"] select'),
    progress: bar?.getAttribute("aria-valuenow") ?? null,
    archivedNote: root.querySelector('[data-slot="archived-note"]')?.innerText.replace(/\\s+/g, " ").trim() ?? null,
    controls: [...root.querySelectorAll("button, input, select, textarea, [role=slider]")].filter(vis).length,
    activeAction: document.activeElement?.getAttribute?.("data-action") ?? null,
    activeSlot: document.activeElement?.getAttribute?.("data-slot") ?? null,
    activeTag: document.activeElement?.tagName ?? null,
    editorRect: rect(ed),
    infoRect: rect(root.querySelector('[data-slot="task-info"]')),
  };
})()`;
const read = () => evaluate(ED);
const hookReady = () => waitFor(() => evaluate(`typeof window.__PROYEKIN_TEST__?.reassignTask === "function"`), 30000, "hook uji development").catch(() => false);
const storeTask = (id) => evaluate(`(() => { const t = window.__PROYEKIN_TEST__.snapshot().tasks.find((x) => x.id === ${q(id)}); return t ? JSON.parse(JSON.stringify(t)) : null; })()`);
const waitEditor = async () => {
  const ok = await waitFor(() => evaluate(`!!document.querySelector('[data-slot="task-assignee-editor"] select') && !!document.querySelector('[data-action="save-task-assignee"]')`), 15000, "kontrol ganti penanggung jawab").catch(() => false);
  if (!ok) throw new Error(`kontrol ganti penanggung jawab tidak muncul di ${await evaluate("location.pathname")} (tanda dokumen: ${await evaluate("window.__docMark ?? 'hilang'")})`);
};
const setSelect = async (value) => {
  await waitEditor();
  return evaluate(`(() => { const s = document.querySelector('[data-slot="task-assignee-editor"] select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${q(value)}); s.dispatchEvent(new Event("change", { bubbles: true })); return s.value; })()`);
};
const clickSave = async () => {
  await waitEditor();
  return evaluate(`(() => { document.querySelector('[data-action="save-task-assignee"]').click(); return true; })()`);
};
const waitFeedback = (includes) => waitFor(async () => { const d = await read(); return d?.feedback?.text?.includes(includes) ? d : null; }, 8000, `pesan '${includes}'`).catch(() => null);
// Fixture browser: Anggota Tim kedua (Fajar) ditambahkan di dokumen ini lewat hook yang sudah ada (data pengguna seed dimutasi hanya di memori tab).
const INVALID_CHOICE_TEXT = "Fajar Nugroho tidak lagi dapat dipilih sebagai penanggung jawab karena keanggotaan proyek atau perannya berubah. Pilihan tersebut tidak berlaku. Pilih penanggung jawab lain yang sah atau kosongkan pilihan. Tidak ada data yang diubah.";
const ADD_FAJAR = `(() => { const h = window.__PROYEKIN_TEST__; h.snapshot().users.push({ id: "u-007", name: "Fajar Nugroho", email: "fajar@proyekin.id", role: "ANGGOTA" }); return !!h.addProjectMember("p-001", "u-007"); })()`;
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
const OPT_P1 = ["Pilih penanggung jawab", "Ahmad Rizal (Mandor)", "Dewi Lestari (Anggota Tim)", "Eko Prasetyo (Mandor)"];

// B1. Owner 1280: kontrol, daftar kandidat, tidak simpan otomatis, loading, sukses, data lain tidak berubah.
await setViewport({ width: 1280, height: 900 });
await setSession(U.budi);
rec("B budi 1280: /tugas/t-003 ditemukan", (await open("/tugas/t-003")) === "found");
rec("B hook uji development yang sudah ada menyediakan reassignTask (hanya development)", await hookReady());
{
  let d = await read();
  results.measurements["budi t-003 awal"] = d;
  rec("B budi: kontrol ganti penanggung jawab tampil — label 'Penanggung jawab baru', pilihan HANYA Mandor/Anggota Tim anggota p-001, pilihan awal = penanggung jawab sekarang (Eko), nama saat ini tampil di kartu", !!d?.select && d.select.label === "Penanggung jawab baru" && same(d.select.options, OPT_P1) && d.select.value === "u-005" && d.assignee === "Eko Prasetyo", q([d?.select, d?.assignee]));
  rec("B budi: pilihan kandidat tidak memuat Owner, Admin Kantor, atau anggota proyek lain (Siti, Budi, Rina)", d?.select?.options.every((o) => !/Budi|Siti|Rina/.test(o)), q(d?.select?.options));
  rec("B budi: tombol 'Simpan penanggung jawab' (type submit) nonaktif selagi tidak ada perubahan; petunjuk tampil; wilayah role=status kosong; status dan progres tidak disentuh", d?.button?.text === "Simpan penanggung jawab" && d.button.disabled && d.button.type === "submit" && d.select.describedBy && d.feedback?.role === "status" && d.feedback.text === "" && d.status === "Belum Dimulai" && d.progress === "0", q([d?.button, d?.feedback, d?.status, d?.progress]));
  await shot("budi-t-003-awal-1280");

  await setSelect("u-004");
  await sleep(300);
  d = await read();
  const stored = await storeTask("t-003");
  rec("B budi: memilih Dewi TIDAK menyimpan otomatis (kartu tetap Eko Prasetyo, store tetap u-005, tanpa pesan), tombol aktif", d?.assignee === "Eko Prasetyo" && stored?.assigneeId === "u-005" && d.feedback.text === "" && d.select.value === "u-004" && !d.button.disabled, q([d?.assignee, stored?.assigneeId, d?.button?.disabled]));

  await clickSave();
  await sleep(90);
  d = await read();
  rec("B budi: saat menyimpan — tombol sibuk ('Menyimpan penanggung jawab', aria-busy) dan pilihan nonaktif; penanggung jawab belum berubah", d?.button?.busy === "true" && d.button.text.startsWith("Menyimpan penanggung jawab") && d.select.disabled && d.assignee === "Eko Prasetyo", q([d?.button, d?.select?.disabled, d?.assignee]));
  d = await waitFeedback("diganti menjadi Dewi Lestari");
  results.measurements["budi t-003 sukses"] = d;
  const stored2 = await storeTask("t-003");
  rec("B budi: sukses — 'Penanggung jawab TSK-003 diganti menjadi Dewi Lestari (simulasi).' (role=status), kartu menampilkan Dewi Lestari, store u-004 dengan nama dari relasi User", d?.feedback?.text === "Penanggung jawab TSK-003 diganti menjadi Dewi Lestari (simulasi)." && d.feedback.kind === "success" && d.assignee === "Dewi Lestari" && stored2?.assigneeId === "u-004" && stored2.assigneeName === "Dewi Lestari", q([d?.feedback, d?.assignee, stored2]));
  rec("B budi: status Belum Dimulai, progres 0%, tanggal, dan judul tugas TIDAK berubah (hanya penanggung jawab)", d?.status === "Belum Dimulai" && d.progress === "0" && stored2?.status === "TODO" && stored2.progress === 0 && stored2.dueDate === "2026-03-05" && stored2.startDate === "2026-03-02" && stored2.title === "Pembersihan material sisa pembongkaran", q(stored2));
  rec("B budi: setelah sukses pilihan = Dewi, tombol kembali nonaktif, form dapat dipakai lagi (tidak terkunci)", d?.select?.value === "u-004" && d.button.disabled && !d.select.disabled && !d.button.busy, q([d?.select, d?.button]));
  await checkOverflow("budi t-003 sukses 1280");
  await checkAxe("budi t-003 sukses 1280");
  await shot("budi-t-003-sukses-1280");
  await setSelect("u-003");
  await sleep(150);
  d = await read();
  rec("B budi: memilih ulang menghapus pesan SUKSES sebelumnya; kartu tetap Dewi Lestari sampai disimpan", d?.feedback?.text === "" && d.assignee === "Dewi Lestari" && !d.button.disabled, q([d?.feedback, d?.assignee]));
}

// B2. Kirim ganda.
{
  rec("B budi: /tugas/t-005 (p-002) ditemukan (kirim ganda)", (await open("/tugas/t-005")) === "found");
  await hookReady();
  const d0 = await read();
  rec("B budi: p-002 hanya memuat anggotanya (Ahmad, Eko) — Dewi (anggota p-001 saja) TIDAK ada di pilihan", same(d0?.select?.options, ["Pilih penanggung jawab", "Ahmad Rizal (Mandor)", "Eko Prasetyo (Mandor)"]), q(d0?.select?.options));
  rec("B budi: memilih Ahmad pada t-005", (await setSelect("u-003")) === "u-003");
  await sleep(200);
  rec("B budi: dokumen t-005 tidak dimuat ulang di tengah langkah", await docMarkIs("/tugas/t-005"));
  await evaluate(`(() => { const b = document.querySelector('[data-action="save-task-assignee"]'); b.click(); b.click(); setTimeout(() => b.click(), 40); return true; })()`);
  const d = await waitFeedback("diganti menjadi Ahmad Rizal");
  await sleep(900); // jika kirim ganda lolos, penyimpanan kedua (acuan lama) menjadi STALE dan menimpa pesan sukses
  const after = await read();
  const stored = await storeTask("t-005");
  rec("B budi: kirim ganda (3 klik cepat) — hanya satu penyimpanan: pesan akhir tetap sukses (bukan STALE), penanggung jawab Ahmad Rizal", !!d && after?.feedback?.kind === "success" && after.feedback.text === "Penanggung jawab TSK-005 diganti menjadi Ahmad Rizal (simulasi)." && stored?.assigneeId === "u-003", q([after?.feedback, stored?.assigneeId]));
}

// M1 (audit Opus): alat uji untuk wilayah status. LIVE_LOG mencatat urutan teks wilayah role="status" (pengganti pengumuman pembaca layar:
// isi wilayah live yang BERUBAH itulah yang diumumkan); regionInfo memeriksa role, ikon (bukan hanya warna), dan teks.
// saveThen: klik Simpan lalu jalankan perubahan "pengguna lain" pada tick yang SAMA, sebelum jeda simpan (300ms) selesai (tanpa bergantung waktu).
const LIVE_LOG_ON = `(() => {
  const el = document.querySelector('[data-slot="task-assignee-feedback"]');
  window.__live = [];
  const push = () => { const t = el.innerText.replace(/\\s+/g, " ").trim(); if (t && window.__live[window.__live.length - 1] !== t) window.__live.push(t); };
  push();
  window.__liveObs?.disconnect();
  window.__liveObs = new MutationObserver(push);
  window.__liveObs.observe(el, { childList: true, subtree: true, characterData: true });
  return true;
})()`;
const liveLog = () => evaluate(`window.__live ?? []`);
const focusSave = () => evaluate(`document.querySelector('[data-action="save-task-assignee"]').focus()`);
const saveThen = (js) => evaluate(`(() => { document.querySelector('[data-action="save-task-assignee"]').click(); ${js}; return true; })()`);
const regionInfo = () => evaluate(`(() => {
  const el = document.querySelector('[data-slot="task-assignee-feedback"]');
  const p = el?.querySelector("[data-feedback]");
  const svg = p?.querySelector("svg");
  return { role: el?.getAttribute("role"), ariaLive: el?.getAttribute("aria-live"), count: document.querySelectorAll('[data-slot="task-assignee-feedback"]').length, hasIcon: !!svg, iconHidden: svg?.getAttribute("aria-hidden") ?? null, kind: p?.getAttribute("data-feedback") ?? null };
})()`);
const WARN_DEWI = "Penanggung jawab tugas diubah di tempat lain menjadi Dewi Lestari sejak halaman dibuka. Periksa penanggung jawab terbaru sebelum menyimpan.";
const STALE_DEWI = "Penanggung jawab tugas telah berubah menjadi Dewi Lestari. Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.";

// B3. STALE: penanggung jawab berubah lewat operasi lain saat form terbuka — peringatan awal; form mengikuti yang terbaru bila belum ada pilihan;
// pilihan baru TIDAK menyamakan acuan, jadi simpan pertama ditolak (STALE) tanpa mengubah data; pesan berbeda, pilihan dipertahankan, simpan kedua berhasil.
{
  await open("/tugas/t-003");
  await hookReady();
  rec("B budi: t-003 kembali ke seed (Eko Prasetyo) di dokumen baru", (await read())?.assignee === "Eko Prasetyo");
  await waitEditor();
  await evaluate(LIVE_LOG_ON);
  await evaluate(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-005")`);
  let d = await waitFeedback("diubah di tempat lain menjadi Dewi Lestari");
  rec("B budi: penanggung jawab berubah di luar form → kartu Dewi Lestari dan PERINGATAN AWAL tampil di wilayah status (teks 'diubah di tempat lain'); tanpa pilihan pengguna, form mengikuti penanggung jawab terbaru (pilihan Dewi, tombol nonaktif)", d?.assignee === "Dewi Lestari" && d.feedback.kind === "error" && d.feedback.text === WARN_DEWI && d.select.value === "u-004" && d.button.disabled === true, q([d?.assignee, d?.feedback, d?.select?.value, d?.button?.disabled]));
  await checkAxe("budi t-003 peringatan awal 1280");
  await setSelect("u-003");
  await sleep(250);
  d = await read();
  const storedA = await storeTask("t-003");
  rec("B budi: memilih Ahmad SETELAH melihat peringatan TIDAK menyamakan acuan dan TIDAK menyimpan otomatis: peringatan awal tetap tampil, store tetap Dewi, tombol Simpan aktif", d?.feedback?.text === WARN_DEWI && storedA?.assigneeId === "u-004" && d.select.value === "u-003" && d.button.disabled === false, q([d?.feedback, storedA?.assigneeId, d?.select?.value, d?.button?.disabled]));
  await focusSave();
  await evaluate(`document.querySelector('[data-action="save-task-assignee"]').click()`);
  d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  const log = await liveLog();
  const region = await regionInfo();
  rec("B M1 percobaan pertama: simpan Ahmad ditolak STALE tanpa mutasi — store tetap Dewi (u-004, tidak tertimpa), status dan progres tidak berubah", stored?.assigneeId === "u-004" && stored.assigneeName === "Dewi Lestari" && stored.status === "TODO" && stored.progress === 0, q(stored));
  rec("B M1: UI memperoleh penanggung jawab aktual terbaru (kartu Dewi Lestari), pilihan pengguna (Ahmad) DIPERTAHANKAN untuk ditinjau dan tombol Simpan aktif — tidak ada simpan otomatis", d?.assignee === "Dewi Lestari" && d.select.value === "u-003" && d.button.disabled === false, q([d?.assignee, d?.select?.value, d?.button?.disabled]));
  rec("B M1: pesan STALE memakai teks Owner dengan nama dinamis dan menyatakan pilihan belum disimpan", d?.feedback?.kind === "error" && d.feedback.role === "status" && d.feedback.text === STALE_DEWI, q(d?.feedback));
  rec("B M1 aksesibilitas: wilayah role=status tunggal tetap ada, teksnya BERUBAH dari peringatan awal ke pesan STALE (dua teks berbeda berurutan) sehingga diumumkan; tidak hanya warna (ikon dekoratif aria-hidden + teks)", region.role === "status" && region.count === 1 && region.ariaLive !== "off" && region.hasIcon && region.iconHidden === "true" && region.kind === "error" && log.length >= 2 && log[0] === WARN_DEWI && log[log.length - 1] === STALE_DEWI && new Set(log).size === log.length, q([region, log]));
  rec("B M1 aksesibilitas: fokus tidak hilang — tetap di tombol 'Simpan penanggung jawab' (tidak jatuh ke <body>)", d?.activeAction === "save-task-assignee", q([d?.activeAction, d?.activeTag]));
  await checkAxe("budi t-003 stale ditolak 1280");
  await shot("budi-t-003-stale-1280");
  await clickSave();
  d = await waitFeedback("diganti menjadi Ahmad Rizal");
  const stored2 = await storeTask("t-003");
  rec("B M1: setelah meninjau, Simpan berikutnya BERHASIL (acuan sudah diperbarui; tidak ditolak lagi): Ahmad, store u-003, status dan progres tidak berubah", d?.feedback?.kind === "success" && stored2?.assigneeId === "u-003" && stored2.assigneeName === "Ahmad Rizal" && stored2.status === "TODO" && stored2.progress === 0, q([d?.feedback, stored2]));
}

// B3c. M1: penanggung jawab berubah di TENGAH penyimpanan (tanpa peringatan sebelumnya) → ditolak STALE tanpa mengubah data; pilihan dipertahankan;
// simpan berikutnya berhasil; perubahan baru lagi → STALE terdeteksi lagi.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await evaluate(LIVE_LOG_ON);
  rec("B budi: memilih Ahmad (u-003)", (await setSelect("u-003")) === "u-003");
  await sleep(200);
  await focusSave();
  await saveThen(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-005")`);
  let d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  const log = await liveLog();
  rec("B M1 perubahan di tengah simpan: ditolak STALE tanpa mutasi (store tetap Dewi, bukan Ahmad), pilihan Ahmad dipertahankan, pesan Owner dengan nama dinamis, fokus tetap di tombol", stored?.assigneeId === "u-004" && d?.select?.value === "u-003" && d.feedback.text === STALE_DEWI && d.activeAction === "save-task-assignee", q([stored?.assigneeId, d?.select?.value, d?.feedback?.text, d?.activeAction]));
  rec("B M1 aksesibilitas: urutan wilayah status [peringatan awal, pesan STALE] tanpa teks ganda (perubahan isi diumumkan)", log.length >= 2 && log[0] === WARN_DEWI && log[log.length - 1] === STALE_DEWI && new Set(log).size === log.length, q(log));
  await clickSave();
  d = await waitFeedback("diganti menjadi Ahmad Rizal");
  rec("B M1: simpan berikutnya berhasil (Ahmad)", d?.feedback?.kind === "success" && (await storeTask("t-003"))?.assigneeId === "u-003");
  await setSelect("u-005");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-003")`);
  d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored3 = await storeTask("t-003");
  rec("B M1: bila penanggung jawab berubah LAGI (Ahmad → Dewi), STALE terdeteksi kembali: store tetap Dewi (tidak tertimpa), pilihan Eko dipertahankan, pesan memakai nilai terbaru", d?.feedback?.kind === "error" && d.feedback.text === STALE_DEWI && stored3?.assigneeId === "u-004" && d.select.value === "u-005", q([d?.feedback, d?.select?.value, stored3?.assigneeId]));
  await clickSave();
  d = await waitFeedback("diganti menjadi Eko Prasetyo");
  rec("B M1: setelah ditinjau lagi, simpan berhasil (Eko) — perlindungan konkurensi berjalan di setiap putaran", d?.feedback?.kind === "success" && (await storeTask("t-003"))?.assigneeId === "u-005");
}

// B3d. M1: STALE bersamaan dengan keanggotaan pilihan dicabut — pilihan TIDAK dipertahankan (tidak sah lagi), kandidat tetap harus valid.
{
  await open("/tugas/t-003");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar muncul").catch(() => null);
  await waitEditor();
  rec("B budi: memilih Fajar (u-007, anggota p-001)", (await setSelect("u-007")) === "u-007");
  await sleep(200);
  await saveThen(`(() => { const h = window.__PROYEKIN_TEST__; h.reassignTask(${OWNER}, "t-003", "u-004", "u-005"); h.removeProjectMember("p-001", "u-007"); })()`);
  let d = await waitFeedback("Tidak ada data yang diubah. Pilih penanggung jawab");
  const stored = await storeTask("t-003");
  rec("B M1: STALE + keanggotaan Fajar dicabut → ditolak tanpa mutasi (store tetap Dewi), Fajar TIDAK ada di pilihan dan pilihan tidak dipertahankan (kembali ke Dewi, tombol nonaktif)", stored?.assigneeId === "u-004" && !d?.select?.options.some((o) => /Fajar/.test(o)) && d?.select?.value === "u-004" && d.button.disabled === true, q([stored?.assigneeId, d?.select, d?.button?.disabled]));
  rec("B M1: pesan varian 'tidak berlaku' memakai nama terbaru Dewi Lestari, menyebut Fajar Nugroho tidak lagi dapat dipilih beserta sebabnya, 'Tidak ada data yang diubah.', tanpa 'tekan Simpan' dan tanpa menyatakan pilihan 'belum disimpan'", d?.feedback?.kind === "error" && d.feedback.text === "Penanggung jawab tugas telah berubah menjadi Dewi Lestari. Fajar Nugroho tidak lagi dapat dipilih karena keanggotaan proyek atau perannya berubah. Tidak ada data yang diubah. Pilih penanggung jawab lain bila Anda masih ingin menggantinya.", q(d?.feedback));
  const direct = await evaluate(`JSON.parse(JSON.stringify(window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-007", "u-004")))`);
  const stored2 = await storeTask("t-003");
  rec("B M1 kandidat tetap divalidasi di store: menyimpan Fajar (keanggotaan dicabut) langsung ke store ditolak INVALID_ASSIGNEE dan penanggung jawab lama (Dewi) tidak berubah", direct?.ok === false && direct.reason === "INVALID_ASSIGNEE" && stored2?.assigneeId === "u-004", q([direct, stored2?.assigneeId]));
}

// B3d2. M1: hasil akhir sudah sama dengan pilihan pengguna (pengguna lain menetapkan orang yang sama) → pesan 'sama', tanpa penyimpanan ganda.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("u-003");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-003", "u-005")`);
  const d = await waitFeedback("sama dengan pilihan Anda");
  const stored = await storeTask("t-003");
  rec("B M1: pengguna lain sudah menetapkan Ahmad (sama dengan pilihan) → pesan 'Penanggung jawab tugas telah berubah menjadi Ahmad Rizal, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.'; tombol nonaktif; store Ahmad tanpa penyimpanan ganda", d?.feedback?.text === "Penanggung jawab tugas telah berubah menjadi Ahmad Rizal, sama dengan pilihan Anda. Tidak ada yang perlu disimpan." && d.select.value === "u-003" && d.button.disabled === true && stored?.assigneeId === "u-003", q([d?.feedback?.text, d?.select?.value, d?.button?.disabled, stored?.assigneeId]));
}

// B3e. M1: proyek menjadi Arsip bersamaan dengan STALE — Arsip tetap read-only (mendahului STALE), tidak ada mutasi.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("u-003");
  await sleep(200);
  await saveThen(`(() => { const h = window.__PROYEKIN_TEST__; h.reassignTask(${OWNER}, "t-003", "u-004", "u-005"); const p = h.snapshot().projects.find((x) => x.id === "p-001"); h.updateProject("p-001", { name: p.name, client: p.client, description: p.description, location: p.location, startDate: p.startDate, endDate: p.endDate, status: "ARCHIVED" }); })()`);
  const d = await waitFeedback("sudah berstatus Arsip");
  const stored = await storeTask("t-003");
  rec("B M1 Arsip: STALE + proyek menjadi Arsip → ditolak dengan pesan Arsip (bukan pesan STALE), penanggung jawab TIDAK diubah olehnya (tetap Dewi hasil pengguna lain, bukan Ahmad), kontrol hilang", d?.feedback?.text === "Proyek tugas ini sudah berstatus Arsip dan hanya dapat dibaca. Tidak ada data yang diubah." && stored?.assigneeId === "u-004" && d.select === null, q([d?.feedback, stored?.assigneeId, d?.select]));
}

// B3h. M1: pilihan nyata yang dibuat SEBELUM perubahan eksternal tetap tampil di bawah peringatan (tidak tertimpa penyelarasan); simpannya ditolak STALE lebih dulu.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("u-003");
  await sleep(200);
  await evaluate(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-005")`);
  let d = await waitFeedback("diubah di tempat lain menjadi Dewi Lestari");
  const storedA = await storeTask("t-003");
  rec("B M1: pilihan Ahmad yang dibuat SEBELUM perubahan tetap tampil di bawah peringatan (tidak tertimpa), tombol Simpan aktif, store tetap Dewi", d?.select?.value === "u-003" && d.button.disabled === false && d.feedback.text === WARN_DEWI && storedA?.assigneeId === "u-004", q([d?.select?.value, d?.button?.disabled, d?.feedback?.text, storedA?.assigneeId]));
  await clickSave();
  d = await waitFeedback("Pilihan Anda belum disimpan");
  const stored = await storeTask("t-003");
  rec("B M1: simpan ditolak STALE lebih dulu tanpa mutasi (store tetap Dewi), pilihan Ahmad dipertahankan, pesan Owner dengan nama terbaru", stored?.assigneeId === "u-004" && d?.select?.value === "u-003" && d.feedback.text === STALE_DEWI, q([stored?.assigneeId, d?.select?.value, d?.feedback?.text]));
}

// B3g. M1: pesan STALE lama GUGUR bila penanggung jawab berubah lagi sesudahnya (tidak menyesatkan); peringatan awal dengan nama terbaru tampil.
{
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("u-003");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-005")`);
  let d = await waitFeedback("Pilihan Anda belum disimpan");
  rec("B M1: pesan STALE (Dewi Lestari) tampil lebih dulu", d?.feedback?.text === STALE_DEWI, q(d?.feedback));
  await evaluate(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-005", "u-004")`);
  d = await waitFeedback("diubah di tempat lain menjadi Eko Prasetyo");
  rec("B M1: penanggung jawab berubah lagi (Eko) → pesan STALE lama gugur (tidak menyebut Dewi lagi), wilayah status kini memuat peringatan awal dengan nama terbaru", d?.feedback?.kind === "error" && !d.feedback.text.includes("Pilihan Anda belum disimpan") && !d.feedback.text.includes("Dewi Lestari") && d.assignee === "Eko Prasetyo", q([d?.feedback, d?.assignee]));
}

// B3b. Pesan sukses lama tidak boleh menutupi perubahan dari operasi lain.
{
  await open("/tugas/t-003");
  await hookReady();
  await setSelect("u-004");
  await sleep(200);
  await clickSave();
  let d = await waitFeedback("diganti menjadi Dewi Lestari");
  rec("B budi: sukses menyimpan Dewi pada t-003 (dokumen baru)", d?.feedback?.kind === "success", q(d?.feedback));
  await evaluate(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-003", "u-004")`);
  d = await waitFeedback("diubah di tempat lain menjadi Ahmad Rizal");
  rec("B budi: setelah sukses, penanggung jawab diganti di tempat lain → peringatan STALE MENGGANTIKAN pesan sukses lama (tidak bertahan), kartu menampilkan Ahmad Rizal", d?.feedback?.kind === "error" && d.feedback.text.startsWith("Penanggung jawab tugas diubah di tempat lain menjadi Ahmad Rizal") && d.assignee === "Ahmad Rizal", q([d?.feedback, d?.assignee]));
}

// B3f. M1: otorisasi tetap diperiksa ulang dan tidak ada nilai baru bocor ke pelaku yang aksesnya hilang saat penanggung jawab berubah di tengah simpan.
{
  await setSession(U.siti);
  await open("/tugas/t-003");
  await hookReady();
  await waitEditor();
  await setSelect("u-003");
  await sleep(200);
  // Pada tick yang sama dengan klik Simpan: penanggung jawab diganti DAN Siti dicabut sebagai Admin principal p-001.
  await saveThen(`(() => { const h = window.__PROYEKIN_TEST__; h.reassignTask(${OWNER}, "t-003", "u-004", "u-005"); h.setProjectAdmin("p-001", null); })()`);
  const got = await waitFor(() => evaluate(`[...document.querySelectorAll('[data-detail="not-found"]')].some((e) => e.checkVisibility()) ? "not-found" : null`), 10000, "not-found setelah akses hilang").catch(() => "timeout");
  await sleep(700);
  const stored = await storeTask("t-003");
  const body = await evaluate(`document.body.innerText`);
  rec("B M1 otorisasi: Siti kehilangan akses SAAT menyimpan di tengah perubahan penanggung jawab → halaman not-found dan penanggung jawab TIDAK diubah olehnya (store tetap Dewi hasil pengguna lain, bukan Ahmad)", got === "not-found" && stored?.assigneeId === "u-004", q([got, stored?.assigneeId]));
  rec("B M1 tanpa kebocoran: halaman tidak menampilkan nama penanggung jawab baru, pesan STALE, atau judul tugas kepada Siti", !/Dewi Lestari|Eko Prasetyo|Pilihan Anda belum disimpan|telah berubah|diubah di tempat lain|Pembersihan material/.test(body), q(body.slice(0, 300)));
}

// B4. Siti (Admin principal): daftar kandidat per proyek dan sukses.
{
  await setSession(U.siti);
  await open("/tugas/t-004");
  await hookReady();
  let d = await read();
  rec("B siti 1280: Admin principal p-002 melihat kontrol pada t-004 (Ahmad), pilihan hanya anggota p-002", !!d?.select && d.assignee === "Ahmad Rizal" && same(d.select.options, ["Pilih penanggung jawab", "Ahmad Rizal (Mandor)", "Eko Prasetyo (Mandor)"]) && d.select.value === "u-003", q([d?.assignee, d?.select]));
  await setSelect("u-005");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diganti menjadi Eko Prasetyo");
  rec("B siti: menyimpan t-004 → Eko Prasetyo (sukses, status Dalam Progres dan progres 35% tetap)", d?.feedback?.text === "Penanggung jawab TSK-004 diganti menjadi Eko Prasetyo (simulasi)." && d.assignee === "Eko Prasetyo" && d.status === "Dalam Progres" && d.progress === "35", q([d?.feedback, d?.assignee, d?.status, d?.progress]));
}

// B5. Ahmad (Mandor): hanya Anggota Tim; fixture Anggota Tim kedua; tugas Mandor hanya dilihat.
{
  await setSession(U.ahmad);
  await open("/tugas/t-002");
  await hookReady();
  let d = await read();
  rec("B ahmad (Mandor): tugas Anggota Tim (t-002, Dewi) → kontrol tampil; pilihan HANYA Anggota Tim proyek (tanpa Mandor lain: Eko dan dirinya tidak ada)", !!d?.select && same(d.select.options, ["Pilih penanggung jawab", "Dewi Lestari (Anggota Tim)"]) && d.select.value === "u-004" && d.button.disabled, q([d?.select?.options, d?.select?.value, d?.button?.disabled]));
  await evaluate(ADD_FAJAR);
  d = await waitFor(async () => { const r = await read(); return r?.select?.options.length === 3 ? r : null; }, 8000, "kandidat bertambah").catch(() => null);
  rec("B ahmad: Anggota Tim baru ditambahkan ke tim proyek → pilihan diperbarui langsung (sumber kandidat = relasi keanggotaan terbaru)", same(d?.select?.options, ["Pilih penanggung jawab", "Dewi Lestari (Anggota Tim)", "Fajar Nugroho (Anggota Tim)"]), q(d?.select?.options));
  await setSelect("u-007");
  await sleep(200);
  await clickSave();
  d = await waitFeedback("diganti menjadi Fajar Nugroho");
  const stored = await storeTask("t-002");
  rec("B ahmad: Mandor menugaskan Anggota Tim (Fajar) → sukses; status Dalam Progres, progres 60% tetap; hanya penanggung jawab berubah (u-007)", d?.feedback?.text === "Penanggung jawab TSK-002 diganti menjadi Fajar Nugroho (simulasi)." && d.assignee === "Fajar Nugroho" && d.status === "Dalam Progres" && d.progress === "60" && stored?.assigneeId === "u-007" && stored.status === "IN_PROGRESS", q([d?.feedback, d?.assignee, stored]));
  await open("/tugas/t-001");
  d = await read();
  rec("B ahmad: tugas miliknya yang dipegang Mandor (t-001) → TIDAK ada kontrol ganti penanggung jawab; kalimat 'Anda tidak dapat mengganti penanggung jawab tugas ini.' tampil; kontrol status tetap ada", d?.hasEditor === true && d.select === null && d.button === null && d.viewOnly === "Anda tidak dapat mengganti penanggung jawab tugas ini." && d.statusEditor === true && d.assignee === "Ahmad Rizal", q([d?.hasEditor, d?.select, d?.viewOnly, d?.statusEditor]));
  await open("/tugas/t-003");
  d = await read();
  rec("B ahmad: tugas Mandor lain (t-003, Eko) hanya dapat DILIHAT: nama Eko Prasetyo tampil, tanpa kontrol ganti, kalimat penjelasan tampil", d?.select === null && d.button === null && d.viewOnly === "Anda tidak dapat mengganti penanggung jawab tugas ini." && d.assignee === "Eko Prasetyo" && d.statusEditor === false, q([d?.select, d?.viewOnly, d?.assignee, d?.statusEditor]));
  await checkAxe("ahmad t-003 read-only 1280");
  await shot("ahmad-t-003-readonly-1280");
}

// B6. Anggota Tim: tidak boleh, meski tugasnya sendiri.
{
  await setSession(U.dewi);
  await open("/tugas/t-002");
  const d = await read();
  rec("B dewi (Anggota Tim): tugas miliknya sendiri (t-002) → TIDAK ada kontrol ganti penanggung jawab (nama Dewi Lestari read-only + kalimat penjelasan); kontrol status tetap ada", d?.select === null && d.button === null && d.viewOnly === "Anda tidak dapat mengganti penanggung jawab tugas ini." && d.assignee === "Dewi Lestari" && d.statusEditor === true, q([d?.select, d?.viewOnly, d?.assignee, d?.statusEditor]));
  rec("B dewi: tugas pengguna lain (t-001) tidak dapat dibuka (not-found)", (await open("/tugas/t-001", "not-found")) === "not-found");
}

// B7. Proyek Arsip: tanpa kontrol, tanpa kalimat read-only, mutasi langsung ditolak.
{
  await setSession(U.budi);
  await navigate("/tugas");
  const ok = await hookReady();
  if (ok) {
    const id = await evaluate(`window.__PROYEKIN_TEST__.createTask({ projectId: "p-005", title: "Arsip uji penanggung jawab", status: "IN_PROGRESS", priority: "LOW", assigneeId: "u-003", progress: 40 }).id`);
    await waitFor(() => evaluate(`!!document.querySelector('tr[data-task-id="${id}"] a')`), 15000, "baris runtime").catch(() => null);
    await evaluate(`document.querySelector('tr[data-task-id="${id}"] a').click()`);
    rec("B budi: tugas runtime di proyek Arsip terbuka", (await outcome()) === "found");
    const d = await read();
    rec("B budi: proyek Arsip — tanpa kontrol ganti penanggung jawab dan tanpa kalimat read-only (catatan Arsip yang menjelaskan); nama Ahmad Rizal tetap tampil", d?.hasEditor === false && d.viewOnly === null && d.archivedNote === "Proyek berstatus Arsip bersifat hanya baca." && d.assignee === "Ahmad Rizal" && d.controls === 0, q([d?.hasEditor, d?.viewOnly, d?.archivedNote, d?.assignee, d?.controls]));
    const r = await evaluate(`JSON.parse(JSON.stringify(window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "${id}", "u-005", "u-003")))`);
    const stored = await storeTask(id);
    rec("B budi: mutasi langsung ke store pada proyek Arsip ditolak (ARCHIVED) dan penanggung jawab tetap Ahmad (bukan hanya tombol disembunyikan)", r?.ok === false && r.reason === "ARCHIVED" && stored?.assigneeId === "u-003", q([r, stored?.assigneeId]));
  }
}

// B8. Keanggotaan dicabut: saat dibuka (pilihan basi) dan SAAT menyimpan.
{
  await setSession(U.budi);
  await open("/tugas/t-003");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar muncul").catch(() => null);
  rec("B budi: memilih Fajar (anggota p-001)", (await setSelect("u-007")) === "u-007");
  await evaluate(`window.__PROYEKIN_TEST__.removeProjectMember("p-001", "u-007")`);
  let d = await waitFeedback("tidak lagi dapat dipilih");
  await evaluate(`window.__PROYEKIN_TEST__.addProjectMember("p-001", "u-007")`);
  const revived = await waitFor(async () => { const r = await read(); return r?.select?.options.length === 5 ? r : null; }, 8000, "Fajar ditambahkan lagi").catch(() => null);
  rec("B budi: Fajar ditambahkan lagi ke tim → muncul kembali di pilihan, tetapi pilihan lama TIDAK hidup kembali (tetap Eko, tombol nonaktif)", !!revived && revived.select.options.some((o) => /Fajar/.test(o)) && revived.select.value === "u-005" && revived.button.disabled === true, q([revived?.select?.value, revived?.button?.disabled]));
  rec("B budi: keanggotaan Fajar dicabut saat form terbuka → Fajar hilang dari pilihan, pilihan kembali ke penanggung jawab sekarang (Eko), peringatan menyebut nama dan alasan, tombol nonaktif", !d?.select?.options.some((o) => /Fajar/.test(o)) && d?.select?.value === "u-005" && d.feedback.text === INVALID_CHOICE_TEXT && d.button.disabled, q([d?.select, d?.feedback, d?.button?.disabled]));
}
{
  await open("/tugas/t-003");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar muncul").catch(() => null);
  await setSelect("u-007");
  await sleep(200);
  await clickSave();
  await evaluate(`window.__PROYEKIN_TEST__.removeProjectMember("p-001", "u-007")`);
  const d = await waitFeedback("tidak lagi dapat dipilih");
  const stored = await storeTask("t-003");
  rec("B budi: keanggotaan dicabut TEPAT saat menyimpan → ditolak (INVALID_ASSIGNEE), penanggung jawab lama (Eko) dipertahankan di store dan di kartu, pilihan kembali ke penanggung jawab sekarang", stored?.assigneeId === "u-005" && d?.assignee === "Eko Prasetyo" && d.select.value === "u-005" && d.feedback.kind === "error", q([stored?.assigneeId, d?.assignee, d?.select?.value, d?.feedback]));
}

// B8b. R1/R2: pesan lama (STALE "tekan Simpan" / galat simpan INVALID_ASSIGNEE) tidak boleh menutupi pesan "pilihan tidak sah" terbaru.
{
  await open("/tugas/t-003");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar muncul").catch(() => null);
  await waitEditor();
  await setSelect("u-007");
  await sleep(200);
  await saveThen(`window.__PROYEKIN_TEST__.reassignTask(${OWNER}, "t-003", "u-004", "u-005")`);
  const kept = await waitFeedback("Pilihan Anda belum disimpan");
  rec("B R1 prasyarat: STALE dengan pilihan Fajar dipertahankan menampilkan 'tekan Simpan' dan Simpan aktif", kept?.select?.value === "u-007" && kept.feedback.text.includes("tekan Simpan") && kept.button.disabled === false, q([kept?.select?.value, kept?.feedback?.text, kept?.button?.disabled]));
  await evaluate(`window.__PROYEKIN_TEST__.removeProjectMember("p-001", "u-007")`);
  const d = await waitFeedback("kosongkan pilihan");
  const stored = await storeTask("t-003");
  rec("B R1: keanggotaan pilihan dicabut SETELAH STALE 'dipertahankan' → pesan diganti: pilihan tidak berlaku, pilih yang sah atau kosongkan; TIDAK menyiratkan Simpan menyelesaikan; Simpan tetap nonaktif; store tidak berubah (Dewi)", d?.feedback?.text === INVALID_CHOICE_TEXT && !d.feedback.text.includes("tekan Simpan") && !d.feedback.text.includes("belum disimpan") && d.button.disabled === true && d.select.value === "u-004" && !d.select.options.some((o) => /Fajar/.test(o)) && stored?.assigneeId === "u-004", q([d?.feedback, d?.button?.disabled, d?.select?.value, stored?.assigneeId]));
}
{
  await open("/tugas/t-003");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar muncul").catch(() => null);
  await setSelect("u-007");
  await sleep(200);
  await clickSave();
  await evaluate(`window.__PROYEKIN_TEST__.removeProjectMember("p-001", "u-007")`);
  const older = await waitFeedback("tidak lagi dapat dipilih");
  rec("B R2 prasyarat: galat simpan INVALID_ASSIGNEE lebih lama tampil (bukan teks 'kosongkan pilihan')", older?.feedback?.kind === "error" && !older.feedback.text.includes("kosongkan pilihan"), q(older?.feedback));
  await evaluate(`window.__PROYEKIN_TEST__.addProjectMember("p-001", "u-007")`);
  await waitFor(async () => ((await read())?.select?.options.length === 5 ? true : null), 8000, "Fajar ditambahkan lagi").catch(() => null);
  await setSelect("u-007");
  await sleep(200);
  await evaluate(`window.__PROYEKIN_TEST__.removeProjectMember("p-001", "u-007")`);
  const d = await waitFeedback("kosongkan pilihan");
  const stored = await storeTask("t-003");
  rec("B R2: galat INVALID_ASSIGNEE yang lebih lama TIDAK menutupi peringatan terbaru (pilihan baru dicabut lagi) → teks terbaru tampil, Simpan nonaktif, penanggung jawab tidak berubah (Eko)", d?.feedback?.text === INVALID_CHOICE_TEXT && d.button.disabled === true && d.select.value === "u-005" && stored?.assigneeId === "u-005", q([d?.feedback, d?.button?.disabled, d?.select?.value, stored?.assigneeId]));
}

// B9. Wewenang hilang saat menyimpan; Arsip saat menyimpan; galat tak terduga.
{
  await setSession(U.siti);
  await open("/tugas/t-004");
  await hookReady();
  await setSelect("u-005");
  await sleep(200);
  await clickSave();
  await evaluate(`window.__PROYEKIN_TEST__.setProjectAdmin("p-002", null)`);
  const got = await waitFor(() => evaluate(`[...document.querySelectorAll('[data-detail="not-found"]')].some((e) => e.checkVisibility()) ? "not-found" : null`), 10000, "not-found setelah wewenang dicabut").catch(() => "timeout");
  await sleep(700);
  const stored = await storeTask("t-004");
  rec("B siti: Admin principal p-002 dicabut tepat saat menyimpan → halaman beralih ke not-found dan penanggung jawab t-004 TIDAK berubah (tetap Ahmad)", got === "not-found" && stored?.assigneeId === "u-003", q([got, stored?.assigneeId]));
}
{
  await setSession(U.budi);
  await open("/tugas/t-003");
  await hookReady();
  await setSelect("u-004");
  await sleep(200);
  await clickSave();
  await evaluate(`(() => { const h = window.__PROYEKIN_TEST__; const p = h.snapshot().projects.find((x) => x.id === "p-001"); return !!h.updateProject("p-001", { name: p.name, client: p.client, description: p.description, location: p.location, startDate: p.startDate, endDate: p.endDate, status: "ARCHIVED" }); })()`);
  const d = await waitFeedback("sudah berstatus Arsip");
  const stored = await storeTask("t-003");
  rec("B budi: proyek menjadi Arsip tepat saat menyimpan → ditolak dengan pesan Arsip; penanggung jawab t-003 TIDAK berubah (tetap Eko); kontrol hilang dan fokus dipindah ke pesan", d?.feedback?.text === "Proyek tugas ini sudah berstatus Arsip dan hanya dapat dibaca. Tidak ada data yang diubah." && stored?.assigneeId === "u-005" && d.select === null && d.activeSlot === "task-assignee-feedback", q([d?.feedback, stored?.assigneeId, d?.select, d?.activeSlot]));
}
{
  await setSession(U.budi);
  rec("B budi: /tugas/t-003 ditemukan (galat tak terduga)", (await open("/tugas/t-003")) === "found");
  await hookReady();
  await setSelect("u-004");
  await sleep(200);
  await clickSave();
  await sleep(70);
  await evaluate(INJECT_STORE_ERROR);
  let d = await waitFeedback("belum tersimpan");
  await evaluate(`window.__restoreFind?.()`);
  const stored = await storeTask("t-003");
  rec("B galat tak terduga: pesan 'Penanggung jawab belum tersimpan dan tetap Eko Prasetyo. Coba lagi. Tidak ada data yang diubah.' (role=status); penanggung jawab lama dipertahankan; status dan progres tidak berubah", d?.feedback?.role === "status" && d.feedback.kind === "error" && d.feedback.text === "Penanggung jawab belum tersimpan dan tetap Eko Prasetyo. Coba lagi. Tidak ada data yang diubah." && stored?.assigneeId === "u-005" && stored.status === "TODO" && stored.progress === 0 && d.assignee === "Eko Prasetyo", q([d?.feedback, stored, d?.assignee]));
  rec("B galat tak terduga: loading SELALU dilepas — tombol tidak sibuk, tidak macet nonaktif, pilihan tidak terkunci", d?.button?.busy === null && d.button.disabled === false && d.button.text === "Simpan penanggung jawab" && d.select.disabled === false && d.select.value === "u-004", q([d?.button, d?.select]));
  await clickSave();
  d = await waitFeedback("diganti menjadi Dewi Lestari");
  const stored2 = await storeTask("t-003");
  rec("B galat tak terduga: setelah galat, simpan berikutnya berhasil (tidak macet): Dewi Lestari, store u-004", d?.feedback?.kind === "success" && d.assignee === "Dewi Lestari" && stored2?.assigneeId === "u-004", q([d?.feedback, d?.assignee, stored2?.assigneeId]));
}

// B10. Keyboard: ArrowDown pada select, Tab ke tombol, Enter menyimpan; fokus tetap di tombol.
{
  await setSession(U.budi);
  await open("/tugas/t-005");
  await hookReady();
  await evaluate(`document.querySelector('[data-slot="task-assignee-editor"] select').focus()`);
  await pressKey("ArrowUp");
  await sleep(250);
  let d = await read();
  rec("B keyboard: ArrowUp pada select memilih kandidat sebelumnya (Ahmad) tanpa menyimpan", d?.select?.value === "u-003" && d.assignee === "Eko Prasetyo" && d.activeTag === "SELECT", q([d?.select?.value, d?.assignee, d?.activeTag]));
  await pressKey("Tab");
  d = await read();
  rec("B keyboard: Tab memindahkan fokus ke tombol 'Simpan penanggung jawab'", d?.activeAction === "save-task-assignee", q(d?.activeAction));
  await pressKey("Enter");
  d = await waitFeedback("diganti menjadi Ahmad Rizal");
  rec("B keyboard: Enter pada tombol menyimpan; pesan sukses tampil; fokus TETAP di tombol (tidak jatuh ke <body>)", d?.assignee === "Ahmad Rizal" && d.activeAction === "save-task-assignee", q([d?.assignee, d?.activeAction, d?.activeTag]));
}

// B10b. Formulir dikirim saat pilihan sedang fokus: fokus dipindah ke tombol (tidak jatuh ke <body>) dan tetap di sana setelah selesai.
{
  await open("/tugas/t-005");
  await hookReady();
  await evaluate(`document.querySelector('[data-slot="task-assignee-editor"] select').focus()`);
  await pressKey("ArrowUp");
  await sleep(250);
  await evaluate(`document.querySelector('[data-slot="task-assignee-editor"] form').requestSubmit()`);
  await sleep(90);
  let d = await read();
  rec("B keyboard: formulir dikirim saat pilihan fokus → fokus pindah ke tombol (sibuk), tidak jatuh ke <body>", d?.activeAction === "save-task-assignee" && d.button.busy === "true", q([d?.activeAction, d?.activeTag, d?.button?.busy]));
  d = await waitFeedback("diganti menjadi Ahmad Rizal");
  rec("B keyboard: setelah selesai, fokus tetap di tombol 'Simpan penanggung jawab'", d?.assignee === "Ahmad Rizal" && d.activeAction === "save-task-assignee", q([d?.assignee, d?.activeAction]));
}

// B11. Responsif + aksesibilitas: 768, 375 (mobile + sentuhan).
await setViewport({ width: 768, height: 1024 });
{
  await setSession(U.siti);
  await open("/tugas/t-004");
  const d = await read();
  rec("B siti 768: kontrol tampil di dalam kartu Informasi, tanpa overflow", !!d?.select && d.button.right <= 768 && d.select.right <= 768 && d.editorRect.right <= 768, q([d?.select, d?.button]));
  await checkOverflow("siti t-004 768");
  await checkAxe("siti t-004 768");
  await shot("siti-t-004-768");
}
await setViewport({ width: 375, height: 800, mobile: true, touch: true });
{
  await setSession(U.ahmad);
  rec("B ahmad 375: emulasi sentuh aktif", (await evaluate(`navigator.maxTouchPoints`)) > 0 && (await evaluate(`innerWidth`)) === 375);
  await open("/tugas/t-006");
  await hookReady();
  await evaluate(ADD_FAJAR);
  await waitFor(async () => ((await read())?.select?.options.length === 3 ? true : null), 8000, "Fajar muncul").catch(() => null);
  let d = await read();
  results.measurements["ahmad t-006 375"] = d;
  rec("B ahmad 375: pilihan dan tombol tertumpuk (tombol di bawah pilihan), tinggi >= 44px, font pilihan >= 16px, di dalam viewport", !!d?.select && d.select.h >= 44 && d.button.h >= 44 && d.select.font >= 16 && d.button.y > d.select.y && d.select.right <= 375 && d.button.right <= 375, q([d?.select, d?.button]));
  await checkOverflow("ahmad t-006 375");
  await checkAxe("ahmad t-006 375");
  await shot("ahmad-t-006-375");
  await setSelect("u-007");
  await sleep(200);
  await tap('[data-action="save-task-assignee"]');
  d = await waitFeedback("diganti menjadi Fajar Nugroho");
  rec("B ahmad 375: ketuk 'Simpan penanggung jawab' menyimpan (sukses 'Penanggung jawab TSK-006 diganti menjadi Fajar Nugroho (simulasi).'), status dan progres tetap", d?.feedback?.text === "Penanggung jawab TSK-006 diganti menjadi Fajar Nugroho (simulasi)." && d.status === "Belum Dimulai" && d.progress === "0", q([d?.feedback, d?.status, d?.progress]));
  await checkAxe("ahmad t-006 sukses 375");
  await shot("ahmad-t-006-sukses-375");
}
{
  await setSession(U.ahmad);
  await open("/tugas/t-005");
  const d = await read();
  rec("B ahmad 375: tugas Mandor lain (t-005) read-only — kalimat penjelasan tampil, tanpa kontrol ganti", d?.viewOnly === "Anda tidak dapat mengganti penanggung jawab tugas ini." && d.select === null && d.button === null, q([d?.viewOnly, d?.select]));
  await checkOverflow("ahmad t-005 read-only 375");
  await checkAxe("ahmad t-005 read-only 375");
  await shot("ahmad-t-005-readonly-375");
}

await evaluate(`sessionStorage.clear()`);
finish();
cleanup();
process.exit(results.failures.length ? 1 : 0);
