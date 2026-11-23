// Label dan varian Badge terpusat. Satu sumber untuk role, status proyek, status tugas, prioritas, status
// laporan/dokumen, status tenggat, dan alasan penolakan akses UI. Jangan menulis ulang peta ini di komponen.

import type { DeadlineState } from "@/lib/demo-date";
import type { DenyReason, ProjectDeleteBlockerReason } from "@/lib/access";
import type { DashboardScope } from "@/lib/dashboard-summary";
import type { TaskReassignFailure, TaskStatusFailure } from "@/lib/mock-store";
import type { ProjectStatus, Role, TaskPriority, TaskStatus } from "@/types";

/** Sama dengan varian `Badge`. */
export type BadgeTone = "brand" | "neutral" | "info" | "success" | "warning" | "danger";

/** Label lima role resmi (bukan pilihan form; lihat `roles.ts` untuk daftar pilihan). */
export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin Kantor",
  MANDOR: "Mandor",
  ANGGOTA: "Anggota Tim",
  GUEST: "Guest",
};

export const ROLE_TONES: Record<Role, BadgeTone> = {
  OWNER: "brand",
  ADMIN: "info",
  MANDOR: "success",
  ANGGOTA: "neutral",
  GUEST: "neutral",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  DRAFT: "Draf",
  ON_PROGRESS: "Berjalan",
  PAUSED: "Tertunda",
  COMPLETED: "Selesai",
  ARCHIVED: "Arsip",
};

export const PROJECT_STATUS_TONES: Record<ProjectStatus, BadgeTone> = {
  DRAFT: "neutral",
  ON_PROGRESS: "success",
  PAUSED: "warning",
  COMPLETED: "neutral",
  ARCHIVED: "neutral",
};

/** Status yang boleh DIPILIH di form proyek (J7). Arsip tidak dapat dipilih (kelas C). */
export const PROJECT_STATUS_OPTIONS: readonly ProjectStatus[] = ["DRAFT", "ON_PROGRESS", "PAUSED", "COMPLETED"];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "Belum Dimulai",
  IN_PROGRESS: "Dalam Progres",
  DONE: "Selesai",
};

export const TASK_STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  TODO: "neutral",
  IN_PROGRESS: "warning",
  DONE: "success",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  HIGH: "Tinggi",
  MEDIUM: "Sedang",
  LOW: "Rendah",
};

export const TASK_PRIORITY_TONES: Record<TaskPriority, BadgeTone> = {
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "neutral",
};

export const DEADLINE_STATE_LABELS: Record<DeadlineState, string> = {
  NONE: "Tanpa tenggat",
  DONE: "Selesai",
  OVERDUE: "Terlambat",
  DUE_TODAY: "Jatuh tempo hari ini",
  UPCOMING: "Mendatang",
};

export const DEADLINE_STATE_TONES: Record<DeadlineState, BadgeTone> = {
  NONE: "neutral",
  DONE: "success",
  OVERDUE: "danger",
  DUE_TODAY: "warning",
  UPCOMING: "neutral",
};

// Dipindahkan dari `utils.ts` (peta lama itu dipakai oleh fungsi yang salah, lihat catatan di bawah). Dipakai U5.
export const REPORT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Terkirim",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  PUBLIK: "Publik",
  PRIVAT: "Privat",
  ARKIP: "Arsip",
};

/** Alasan UI menolak sebuah aksi (lihat `access.ts`). Representasi UI, bukan kontrol keamanan. */
export const DENY_REASON_LABELS: Record<DenyReason, string> = {
  ROLE: "Peran Anda tidak memiliki hak untuk aksi ini.",
  ARCHIVED: "Proyek berstatus Arsip bersifat hanya baca.",
  HAS_TASKS: "Masih memegang tugas. Alihkan tugasnya terlebih dahulu.",
  HAS_MEMBERSHIPS: "Masih menjadi anggota proyek. Keluarkan dari proyek terlebih dahulu.",
  IS_ADMIN_PRINCIPAL: "Masih menjadi Admin Kantor principal proyek. Ganti Admin principal terlebih dahulu.",
  PROTECTED_ACCOUNT: "Akun Owner tidak dapat diubah atau dihapus pada tahap ini.",
  // U4-7. Teks lengkap yang menyebut nama ada di `getTeamActionFailureText`.
  NOT_MEMBER: "Pengguna ini sudah tidak terdaftar di proyek.",
  ALREADY_MEMBER: "Pengguna ini sudah terdaftar di proyek.",
  USER_NOT_FOUND: "Data pengguna ini tidak ditemukan.",
  INVALID_CANDIDATE: "Pilihan ini tidak memenuhi syarat.",
  NO_ADMIN: "Proyek ini tidak memiliki Admin penanggung jawab.",
  ADMIN_CHANGED: "Admin penanggung jawab proyek sudah berubah.",
  SAME_ADMIN: "Pengguna ini sudah menjadi Admin penanggung jawab proyek.",
};

// ---------- U4-7: copy tim proyek ----------
// Istilah pengguna: "Admin penanggung jawab" (bukan istilah internal "Admin principal"). Setiap pesan galat menyebut akibatnya
// pada data; pesan sukses menyebut "(simulasi)" karena perubahan hanya di memori tab (J9).

const NO_CHANGE = "Tidak ada data yang diubah.";

/** Pesan galat bila sebab penolakan tidak dikenali (mis. store menolak tanpa alasan yang diketahui). */
export const TEAM_GENERIC_ERROR = "Perubahan belum tersimpan. Coba lagi.";

/** Pesan validasi pilihan kosong di dialog tim. */
export const TEAM_VALIDATION_TEXT = {
  member: "Pilih satu Mandor atau Anggota Tim.",
  admin: "Pilih satu Admin Kantor.",
} as const;

export type TeamSuccessKind = "member-added" | "member-removed" | "admin-assigned" | "admin-replaced" | "admin-revoked";

/** Pesan sukses aksi tim. `previousName` hanya untuk penggantian Admin. */
export function getTeamSuccessText(kind: TeamSuccessKind, ctx: { name: string; previousName?: string }): string {
  switch (kind) {
    case "member-added":
      return `${ctx.name} ditambahkan ke tim proyek (simulasi).`;
    case "member-removed":
      return `${ctx.name} dikeluarkan dari tim proyek (simulasi).`;
    case "admin-assigned":
      return `${ctx.name} ditetapkan sebagai Admin penanggung jawab (simulasi).`;
    case "admin-replaced":
      return `Admin penanggung jawab diganti dari ${ctx.previousName ?? "Admin sebelumnya"} ke ${ctx.name} (simulasi).`;
    case "admin-revoked":
      return `${ctx.name} tidak lagi menjadi Admin penanggung jawab (simulasi).`;
  }
}

/** Anggota tidak dapat dikeluarkan karena masih tercatat di tugas (semua status, termasuk Selesai). Jumlah dari data aktual. */
export function getMemberRemoveBlockedText(name: string, tasks: { total: number; done: number }): string {
  const doneNote =
    tasks.done === 0
      ? ""
      : tasks.done === tasks.total
        ? tasks.total === 1
          ? " (tugas tersebut sudah selesai)"
          : " (semuanya sudah selesai)"
        : ` (${tasks.done} di antaranya sudah selesai)`;
  return `${name} tidak dapat dikeluarkan karena masih tercatat sebagai penanggung jawab ${tasks.total} tugas di proyek ini${doneNote}. ${NO_CHANGE}`;
}

export interface TeamFailureContext {
  /** Anggota yang ditambah/dikeluarkan. */
  memberName?: string;
  /** Admin Kantor yang dipilih (tetapkan/ganti) atau yang hendak dicabut. */
  adminName?: string;
  /** Admin penanggung jawab proyek SEKARANG (stale); kosong bila sudah dicabut. */
  currentAdminName?: string;
  /** Tugas yang masih mencatat anggota (untuk `HAS_TASKS`). */
  tasks?: { total: number; done: number };
}

/** Pesan galat aksi tim per alasan penolakan; spesifik bila sebabnya diketahui, generik hanya untuk sebab tak dikenal. */
export function getTeamActionFailureText(reason: string, ctx: TeamFailureContext = {}): string {
  const member = ctx.memberName ?? "Pengguna ini";
  switch (reason) {
    case "ROLE":
      return `Peran Anda tidak lagi memiliki hak untuk aksi ini. ${NO_CHANGE}`;
    case "ARCHIVED":
      return `Proyek ini sudah berstatus Arsip dan hanya dapat dibaca. ${NO_CHANGE}`;
    case "ALREADY_MEMBER":
      return `${member} sudah terdaftar di proyek ini. ${NO_CHANGE} Pilih anggota lain.`;
    case "NOT_MEMBER":
      return `${member} sudah tidak terdaftar di proyek ini. ${NO_CHANGE}`;
    case "USER_NOT_FOUND":
      return `Data pengguna ini tidak ditemukan. ${NO_CHANGE}`;
    case "PROJECT_NOT_FOUND":
      return `Proyek ini sudah tidak ada di data demo. ${NO_CHANGE}`;
    case "INVALID_CANDIDATE":
      return `Pilihan ini tidak memenuhi syarat. Pilih dari daftar yang tersedia. ${NO_CHANGE}`;
    case "HAS_TASKS":
      return getMemberRemoveBlockedText(member, ctx.tasks ?? { total: 0, done: 0 });
    case "NO_ADMIN":
      return `Proyek ini sudah tidak memiliki Admin penanggung jawab. ${NO_CHANGE}`;
    case "ADMIN_CHANGED":
      return ctx.currentAdminName
        ? `Admin penanggung jawab sudah berubah menjadi ${ctx.currentAdminName}. Periksa lagi sebelum melanjutkan. ${NO_CHANGE}`
        : `Admin penanggung jawab sudah dicabut. Periksa lagi sebelum melanjutkan. ${NO_CHANGE}`;
    case "SAME_ADMIN":
      return `${ctx.adminName ?? "Pengguna ini"} sudah menjadi Admin penanggung jawab proyek ini. Pilih Admin Kantor lain.`;
    default:
      return TEAM_GENERIC_ERROR;
  }
}

/**
 * Alasan proyek tidak dapat dihapus (U4-6), berbeda dari `DENY_REASON_LABELS` yang ditulis untuk anggota/akun.
 * `adminName` hanya untuk Admin Kantor penanggung jawab. Tidak ada penghapusan berantai.
 */
export function getProjectDeleteBlockerText(reason: ProjectDeleteBlockerReason, count: number, adminName?: string): string {
  switch (reason) {
    case "HAS_TASKS":
      return `${count} tugas masih tercatat di proyek ini.`;
    case "HAS_MEMBERSHIPS":
      return `${count} anggota tim masih terdaftar di proyek ini.`;
    case "IS_ADMIN_PRINCIPAL":
      return adminName
        ? `Admin Kantor penanggung jawab masih ditetapkan: ${adminName}.`
        : "Admin Kantor penanggung jawab masih ditetapkan.";
  }
}

// Fungsi per domain. Menggantikan `getStatusLabel()` lama di utils.ts, yang selalu memakai peta proyek apa pun
// domainnya (label tugas "TODO" jatuh ke "TODO") dan mengabaikan parameter `lang`.
const lookup = (map: Record<string, string>, key: string): string => map[key] ?? key;

export const getRoleLabel = (key: string): string => lookup(ROLE_LABELS, key);
export const getProjectStatusLabel = (key: string): string => lookup(PROJECT_STATUS_LABELS, key);
export const getTaskStatusLabel = (key: string): string => lookup(TASK_STATUS_LABELS, key);
export const getTaskPriorityLabel = (key: string): string => lookup(TASK_PRIORITY_LABELS, key);
export const getReportStatusLabel = (key: string): string => lookup(REPORT_STATUS_LABELS, key);
export const getDocumentStatusLabel = (key: string): string => lookup(DOCUMENT_STATUS_LABELS, key);

// ---------- Dashboard (Dashboard Access Correction, 2026-11-13) ----------
// Istilah status memakai label resmi di atas agar konsisten dengan halaman lain.

export const DASHBOARD_TEXT = {
  loading: "Memuat ringkasan dashboard",
  stats: {
    activeProjects: { label: "Proyek Aktif", description: `${PROJECT_STATUS_LABELS.ON_PROGRESS} atau ${PROJECT_STATUS_LABELS.PAUSED}` },
    pendingTasks: { label: "Tugas Tertunda", description: `Belum ${TASK_STATUS_LABELS.DONE}` },
    pendingReports: { label: "Laporan Menunggu", description: `Berstatus ${REPORT_STATUS_LABELS.SUBMITTED}` },
    teamMembers: { label: "Anggota Tim", description: "Dihitung sekali per orang" },
  },
} as const;

/** Kalimat lingkup di bawah judul Dashboard. `scope` dari `getDashboardSummary` (access.ts), bukan dari role di UI. */
export function getDashboardScopeText(scope: DashboardScope, projectCount: number): string {
  switch (scope) {
    case "ALL":
      return projectCount > 0 ? `Ringkasan seluruh ${projectCount} proyek organisasi.` : "Belum ada proyek di organisasi.";
    case "ASSIGNED":
      return `Ringkasan ${projectCount} proyek yang Anda tangani sebagai Admin penanggung jawab.`;
    case "NONE":
      return "Belum ada proyek yang Anda tangani sebagai Admin penanggung jawab.";
  }
}

/**
 * State kosong tabel proyek Dashboard per lingkup. Owner (ALL) tanpa proyek diarahkan ke menu Proyek; Admin tanpa proyek
 * diberi tahu bahwa Owner yang menetapkan Admin penanggung jawab (Admin tidak dapat menetapkan dirinya sendiri).
 */
export function getDashboardEmptyText(scope: DashboardScope): { title: string; description: string } {
  return scope === "ALL"
    ? { title: "Belum ada proyek", description: "Proyek yang Anda buat di menu Proyek akan muncul di sini beserta ringkasannya." }
    : {
        title: "Belum ada proyek yang Anda tangani",
        description: "Proyek dan ringkasannya muncul di sini setelah Owner menetapkan Anda sebagai Admin penanggung jawab sebuah proyek.",
      };
}

// ---------- U4-8: daftar tugas /tugas ----------
// Label status/prioritas/tenggat tetap dari peta di atas (satu sumber).

/** Tugas tanpa penanggung jawab (dipakai daftar tugas dan detail proyek). */
export const TASK_UNASSIGNED = "Belum ditugaskan";

/** Penanda di samping progres tugas: nilai progres adalah data demo, bukan kondisi lapangan (keputusan Owner). */
export const TASK_PROGRESS_DEMO_LABEL = "(data demo)";

export const TASK_LIST_TEXT = {
  loading: "Memuat daftar tugas",
  sectionTitle: "Daftar tugas",
  listLabel: "Daftar tugas",
  tableLabel: "Tabel tugas",
  filtersLabel: "Filter tugas",
  filterProject: "Proyek",
  filterStatus: "Status",
  filterDeadline: "Tenggat",
  allProjects: "Semua proyek",
  allStatuses: "Semua status",
  allDeadlines: "Semua tenggat",
  reset: "Atur ulang filter",
  /** Sama untuk proyek yang tidak ada maupun di luar lingkup (tidak mengungkap keberadaan proyek). */
  notFoundTitle: "Proyek tidak ditemukan dalam lingkup Anda.",
  notFoundDescription: "Periksa tautan yang Anda buka, atau atur ulang filter untuk melihat semua tugas Anda.",
  filterEmptyTitle: "Tidak ada tugas yang cocok dengan filter",
  filterEmptyDescription: "Ubah pilihan filter atau atur ulang untuk melihat semua tugas dalam lingkup Anda.",
  /** Status Selesai + filter Tenggat tidak pernah cocok: tugas Selesai tidak punya status tenggat. */
  filterEmptyDoneDeadline: "Tugas Selesai tidak memiliki status tenggat. Kosongkan pilihan Tenggat untuk melihat tugas yang sudah selesai.",
} as const;

/** Deskripsi halaman. `ownOnly` dari `seesOnlyOwnTasks` (access.ts): Anggota Tim hanya melihat tugas miliknya. */
export const getTaskListDescription = (total: number, ownOnly: boolean): string =>
  ownOnly ? `${total} tugas yang ditugaskan kepada Anda.` : `${total} tugas dalam lingkup akses Anda.`;

/** Jumlah hasil (diumumkan lewat role="status" saat filter berubah). */
export const getTaskListCountText = (shown: number, total: number): string => `Menampilkan ${shown} dari ${total} tugas.`;

/** State kosong lingkup (belum ada tugas sama sekali untuk pengguna ini). */
export const getTaskListEmptyText = (ownOnly: boolean): { title: string; description: string } =>
  ownOnly
    ? { title: "Belum ada tugas untuk Anda", description: "Tugas muncul di sini setelah ditugaskan kepada Anda." }
    : { title: "Belum ada tugas dalam lingkup Anda", description: "Tugas muncul di sini setelah dibuat di proyek yang Anda tangani atau ikuti." };

// ---------- U4-9: detail tugas /tugas/[taskId] (Part 1, hanya baca) ----------
// Teks UI detail tugas (U4-9). Label status/prioritas/tenggat tetap dari peta di atas (satu sumber).

export const TASK_DETAIL_TEXT = {
  backLink: "Daftar tugas",
  statusSectionTitle: "Status dan progres",
  infoSectionTitle: "Informasi tugas",
  /** Penanda proyek Arsip di header (teks penjelasnya: DENY_REASON_LABELS.ARCHIVED). */
  readOnlyBadge: "Hanya baca",
  fieldStatus: "Status",
  fieldPriority: "Prioritas",
  fieldProject: "Proyek",
  fieldAssignee: "Penanggung jawab",
  fieldStartDate: "Tanggal mulai",
  fieldDueDate: "Tenggat",
  fieldDescription: "Deskripsi",
  /** Judul field progres; "(data demo)" tampil permanen di sebelah angka (keputusan Owner). */
  fieldProgress: `Progres ${TASK_PROGRESS_DEMO_LABEL}`,
  progressNote: "Angka ini data demo dan tidak dihitung dari status tugas.",
  emptyStartDate: "Belum ditentukan",
  emptyDescription: "Tidak ada deskripsi.",
  /** Sama untuk ID tidak dikenal dan tugas di luar lingkup (tidak mengungkap keberadaan tugas). */
  notFoundTitle: "Tugas tidak ditemukan",
  notFoundDescription:
    "Tugas ini tidak ada, di luar lingkup akses Anda, atau data demo yang dibuat selama sesi ini hilang karena halaman dimuat ulang. Kembali ke daftar tugas untuk melihat tugas Anda.",
  notFoundBack: "Kembali ke daftar tugas",
} as const;

// ---------- U4-9 Part 2: ubah status tugas ----------
// Teks UI ubah status tugas (U4-9). Nama status tetap dari TASK_STATUS_LABELS (satu sumber). Setiap pesan galat menyebut akibatnya
// pada data ("Tidak ada data yang diubah.") dan langkah berikutnya; pesan sukses menyebut "(simulasi)" karena hanya di memori tab (J9).

export const TASK_STATUS_EDIT_TEXT = {
  fieldLabel: "Ubah status",
  /** Selalu tampil di bawah kontrol: perubahan tidak tersimpan sebelum tombol dipilih. */
  hint: "Perubahan baru disimpan setelah Anda memilih Simpan status.",
  save: "Simpan status",
  saving: "Menyimpan status",
  /** Pengguna dengan akses lihat tetapi tanpa wewenang ubah (bukan proyek Arsip; penjelasan Arsip: DENY_REASON_LABELS.ARCHIVED). */
  viewOnly: "Anda hanya dapat melihat status tugas ini.",
} as const;

/** Pesan sukses setelah status benar-benar tersimpan di store. */
export const getTaskStatusSuccessText = (code: string, status: TaskStatus): string =>
  `Status ${code} diubah menjadi ${TASK_STATUS_LABELS[status]} (simulasi).`;

/**
 * Peringatan SEBELUM menyimpan: status berubah di tempat lain sejak form dibuka (belum ada percobaan simpan). Teksnya sengaja berbeda dari
 * `getTaskStatusStaleText` (pesan SETELAH simpan ditolak) agar perubahan isi wilayah `role="status"` diumumkan pembaca layar.
 */
export const getTaskStatusDriftText = (currentStatus: TaskStatus): string =>
  `Status tugas diubah di tempat lain menjadi ${TASK_STATUS_LABELS[currentStatus]} sejak halaman dibuka. Periksa status terbaru sebelum menyimpan.`;

/** Nasib pilihan pengguna setelah penyimpanan ditolak STALE: dipertahankan untuk ditinjau, tidak berlaku lagi, atau sudah sama dengan hasil akhir. */
export type StaleChoiceOutcome = "kept" | "discarded" | "same";

/**
 * Pesan SETELAH simpan ditolak karena status berubah sejak dilihat (STALE). Tidak ada data yang diubah dan acuan form sudah diperbarui.
 * `currentStatus` hanya boleh diisi bila pelaku masih berhak melihat tugas itu (tanpa nilai: kalimat umum, tidak membocorkan data).
 * `choice`: "kept" = pilihan pengguna dipertahankan untuk ditinjau (tekan Simpan lagi); "same" = pilihan sudah sama dengan status terbaru
 * (tidak ada yang perlu disimpan); "discarded" = tidak ada pilihan yang dipertahankan.
 */
export const getTaskStatusStaleText = (currentStatus: TaskStatus | undefined, choice: StaleChoiceOutcome): string => {
  const label = currentStatus ? TASK_STATUS_LABELS[currentStatus] : undefined;
  const head = label ? `Status tugas telah berubah menjadi ${label}.` : "Status tugas telah berubah.";
  if (choice === "kept") return `${head} Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.`;
  if (choice === "same" && label) return `Status tugas telah berubah menjadi ${label}, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.`;
  // Tanpa nilai terbaru (pelaku mungkin tidak lagi bisa mengubahnya): hanya menyatakan akibatnya, tanpa ajakan memilih lagi.
  if (!label) return `${head} ${NO_CHANGE}`;
  return `${head} ${NO_CHANGE} Pilih status bila Anda masih ingin mengubahnya.`;
};

/** Alasan penolakan ubah status (lihat `changeTaskStatus` di mock-store.ts). `currentStatus` = status tugas SEKARANG di store. */
export function getTaskStatusFailureText(reason: TaskStatusFailure, currentStatus?: TaskStatus): string {
  const current = currentStatus ? TASK_STATUS_LABELS[currentStatus] : undefined;
  switch (reason) {
    case "FORBIDDEN":
      return `Anda tidak lagi berhak mengubah status tugas ini. ${NO_CHANGE}`;
    case "ARCHIVED":
      return `Proyek tugas ini sudah berstatus Arsip dan hanya dapat dibaca. ${NO_CHANGE}`;
    case "NOT_FOUND":
      return `Tugas ini tidak tersedia. ${NO_CHANGE}`;
    case "STALE":
      return getTaskStatusStaleText(currentStatus, "discarded");
    case "ERROR":
      return current
        ? `Status belum tersimpan dan tetap ${current}. Coba lagi. ${NO_CHANGE}`
        : `Status belum tersimpan. Coba lagi. ${NO_CHANGE}`;
  }
}

// ---------- U4-9 Part 3: ganti penanggung jawab tugas ----------
// Teks UI ganti penanggung jawab tugas (U4-9). Nama dari relasi User (bukan salinan teks lama). Pesan "tidak tersedia" SAMA untuk tugas yang tidak
// ada dan yang di luar akses pengguna (tidak membocorkan keberadaan tugas). Setiap penolakan menyebut akibatnya pada data dan langkahnya.

export const TASK_ASSIGNEE_EDIT_TEXT = {
  fieldLabel: "Penanggung jawab baru",
  placeholder: "Pilih penanggung jawab",
  /** Selalu tampil di bawah kontrol: perubahan tidak tersimpan sebelum tombol dipilih. */
  hint: "Perubahan baru disimpan setelah Anda memilih Simpan penanggung jawab. Hanya anggota proyek yang memenuhi syarat yang dapat dipilih.",
  save: "Simpan penanggung jawab",
  saving: "Menyimpan penanggung jawab",
  /** Pengguna dengan akses lihat tetapi tanpa wewenang ganti (bukan proyek Arsip; penjelasan Arsip: DENY_REASON_LABELS.ARCHIVED). */
  viewOnly: "Anda tidak dapat mengganti penanggung jawab tugas ini.",
  /** Berwenang tetapi belum ada anggota proyek yang memenuhi syarat. */
  noCandidates: "Belum ada Mandor atau Anggota Tim di tim proyek ini yang dapat dipilih. Tambahkan anggota ke tim proyek lebih dulu.",
} as const;

/** Pesan sukses setelah penanggung jawab benar-benar tersimpan di store. */
export const getTaskAssigneeSuccessText = (code: string, name: string): string =>
  `Penanggung jawab ${code} diganti menjadi ${name} (simulasi).`;

export interface TaskAssigneeFailureContext {
  /** Penanggung jawab tugas SEKARANG di store (kosong = belum ditugaskan). */
  currentName?: string;
  /** Kandidat yang dipilih pengguna. */
  candidateName?: string;
}

/** Frasa keadaan penanggung jawab terbaru: nama; `null` = tidak ada penanggung jawab; `undefined` = tidak diketahui (tanpa hak lihat). */
const assigneeNow = (currentName: string | null | undefined): string | undefined =>
  currentName ? `menjadi ${currentName}` : currentName === null ? "dan kini belum ditugaskan" : undefined;

/**
 * Peringatan SEBELUM menyimpan: penanggung jawab berubah di tempat lain sejak form dibuka (belum ada percobaan simpan). Berbeda dari
 * `getTaskAssigneeStaleText` (pesan SETELAH simpan ditolak) agar perubahan isi wilayah `role="status"` diumumkan pembaca layar.
 */
export const getTaskAssigneeDriftText = (currentName: string | null | undefined): string => {
  const now = assigneeNow(currentName);
  return `Penanggung jawab tugas diubah di tempat lain${now ? ` ${now}` : ""} sejak halaman dibuka. Periksa penanggung jawab terbaru sebelum menyimpan.`;
};

/**
 * Pesan SETELAH simpan ditolak karena penanggung jawab berubah sejak dilihat (STALE). Tidak ada data yang diubah dan acuan form sudah
 * diperbarui. `currentName` hanya boleh diisi bila pelaku masih berhak melihat tugas itu (`undefined`: kalimat umum, tidak membocorkan
 * data; `null`: tugas kini tanpa penanggung jawab). `choice`: lihat `StaleChoiceOutcome`. `candidateName`: pilihan pengguna yang tidak
 * lagi sah (keanggotaan dicabut atau peran berubah), disebut bersama alasannya bila choice = "discarded".
 */
export const getTaskAssigneeStaleText = (
  currentName: string | null | undefined,
  choice: StaleChoiceOutcome,
  candidateName?: string,
): string => {
  const now = assigneeNow(currentName);
  const head = `Penanggung jawab tugas telah berubah${now ? ` ${now}` : ""}.`;
  if (choice === "kept") return `${head} Pilihan Anda belum disimpan. Periksa kembali, lalu tekan Simpan untuk menerapkan perubahan.`;
  if (choice === "same" && currentName) return `Penanggung jawab tugas telah berubah menjadi ${currentName}, sama dengan pilihan Anda. Tidak ada yang perlu disimpan.`;
  // Tanpa nilai terbaru (pelaku mungkin tidak lagi bisa menggantinya): hanya menyatakan akibatnya, tanpa ajakan memilih lagi.
  if (currentName === undefined) return `${head} ${NO_CHANGE}`;
  if (candidateName) {
    return `${head} ${candidateName} tidak lagi dapat dipilih karena keanggotaan proyek atau perannya berubah. ${NO_CHANGE} Pilih penanggung jawab lain bila Anda masih ingin menggantinya.`;
  }
  return `${head} ${NO_CHANGE} Pilih penanggung jawab bila Anda masih ingin menggantinya.`;
};

/**
 * Pesan LANGSUNG saat pilihan pengguna berhenti sah karena keanggotaan proyek atau perannya berubah (belum ada percobaan simpan).
 * Tidak menyuruh menekan Simpan: pilihan itu sudah tidak berlaku dan Simpan baru aktif setelah ada pilihan sah yang berbeda.
 */
export const getTaskAssigneeInvalidChoiceText = (candidateName?: string): string =>
  `${candidateName ?? "Pilihan ini"} tidak lagi dapat dipilih sebagai penanggung jawab karena keanggotaan proyek atau perannya berubah. Pilihan tersebut tidak berlaku. Pilih penanggung jawab lain yang sah atau kosongkan pilihan. ${NO_CHANGE}`;

/** Alasan penolakan ganti penanggung jawab (lihat `reassignTask` di mock-store.ts). */
export function getTaskAssigneeFailureText(reason: TaskReassignFailure, ctx: TaskAssigneeFailureContext = {}): string {
  switch (reason) {
    case "FORBIDDEN":
      return `Anda tidak lagi berhak mengganti penanggung jawab tugas ini. ${NO_CHANGE}`;
    case "ARCHIVED":
      return `Proyek tugas ini sudah berstatus Arsip dan hanya dapat dibaca. ${NO_CHANGE}`;
    case "NOT_FOUND":
      return `Tugas ini tidak tersedia. ${NO_CHANGE}`;
    case "INVALID_ASSIGNEE":
      return `${ctx.candidateName ?? "Pilihan ini"} tidak lagi dapat dipilih sebagai penanggung jawab karena keanggotaan proyek atau perannya berubah. Pilih penanggung jawab lain. ${NO_CHANGE}`;
    case "STALE":
      return getTaskAssigneeStaleText(ctx.currentName, "discarded");
    case "ERROR":
      // Tanpa nama (hak lihat hilang, atau memang belum ada penanggung jawab) tidak ada klaim tentang siapa yang "tetap" bertugas.
      return ctx.currentName
        ? `Penanggung jawab belum tersimpan dan tetap ${ctx.currentName}. Coba lagi. ${NO_CHANGE}`
        : `Penanggung jawab belum tersimpan. Coba lagi. ${NO_CHANGE}`;
  }
}
