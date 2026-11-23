"use client";

// Kontrol ganti PENANGGUNG JAWAB tugas di detail tugas (U4-9 Part 3). Hanya `assigneeId` (dan salinan lama `assigneeName`, diisi dari relasi
// User): status, progres, tanggal, keanggotaan, dan role global tidak tersentuh. Select hanya mengubah pilihan LOKAL; penanggung jawab
// baru tersimpan hanya lewat tombol "Simpan penanggung jawab" (aksi eksplisit).
//
// Sumber kandidat dan wewenang HANYA access.ts (tidak ada sumber kedua): tampil/tidaknya kontrol memakai `canReassignTask`, pilihan
// berasal dari `getAssigneeCandidates` (Mandor/Anggota Tim anggota proyek; Mandor hanya Anggota Tim). Setiap simpan diperiksa ULANG oleh
// `reassignTask` di mock-store terhadap state terbaru (tombol yang tampil bukan jaminan). Nama diambil dari relasi User. Penanggung jawab
// yang terlihat saat form dibuka dibekukan sebagai `expected`: bila sudah berubah, simpan ditolak (STALE) dan tidak menimpa diam-diam.
// Setelah STALE, `expected` DIPERBARUI ke penanggung jawab terbaru (bukan dibiarkan basi), pilihan pengguna yang masih sah dipertahankan
// untuk ditinjau, dan pesan penolakan berbeda dari peringatan awal supaya diumumkan pembaca layar; data baru hanya diterapkan lewat Simpan
// berikutnya (tanpa simpan otomatis). Nama dan kandidat terbaru hanya dibaca bila pelaku masih berhak melihat tugas itu.
// Pengguna tanpa wewenang hanya melihat nama saat ini (di kartu) dan satu kalimat penjelasan; proyek Arsip dijelaskan oleh catatan Arsip.
// Representasi UI di atas data mock, BUKAN otorisasi server.

import * as React from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldHint, Label } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { canReassignTask, canViewTask, getAssigneeCandidates, isProjectReadOnly, type Actor } from "@/lib/access";
import {
  getTaskAssigneeDriftText,
  getTaskAssigneeFailureText,
  getTaskAssigneeInvalidChoiceText,
  getTaskAssigneeStaleText,
  getTaskAssigneeSuccessText,
  ROLE_LABELS,
  TASK_ASSIGNEE_EDIT_TEXT,
  type StaleChoiceOutcome,
} from "@/lib/labels";
import { getMockStoreSnapshot, reassignTask, type MockStoreState, type TaskReassignResult } from "@/lib/mock-store";
import { getUserName } from "@/lib/project-relations";
import { simulateLatency } from "@/lib/simulate-latency";
import type { Task } from "@/types";

/** `staleFor`: penanggung jawab terbaru yang disebut pesan penolakan STALE; pesan itu gugur bila berubah lagi (tidak menyesatkan). */
type Feedback = { kind: "success" | "error"; text: string; staleFor?: { id: string | undefined } };

/** `null` = tugas tanpa penanggung jawab; `undefined` = ada penanggung jawab tetapi penggunanya tidak ditemukan (tidak diketahui, tanpa klaim). */
const userNameOrNull = (users: Parameters<typeof getUserName>[0], id: string | undefined): string | null | undefined =>
  id ? getUserName(users, id) : null;

type TaskAssigneeFieldProps = {
  task: Task;
  actor: Actor;
  data: MockStoreState;
};

/** Dirender dengan `key={task.id}` oleh pemanggil, sehingga pilihan dan pesan tidak terbawa ke tugas lain. */
function TaskAssigneeField({ task, actor, data }: TaskAssigneeFieldProps) {
  const project = data.projects.find((p) => p.id === task.projectId);
  const archived = project ? isProjectReadOnly(project) : false;
  const canReassign = !!actor && canReassignTask(actor, task, data);
  const candidates = actor && project && canReassign ? getAssigneeCandidates(actor, project, data, task) : [];

  const [expected, setExpected] = React.useState<string | undefined>(task.assigneeId);
  // `null` = belum memilih: pilihan mengikuti penanggung jawab sekarang bila ia termasuk kandidat (tidak bergantung waktu sesi diketahui).
  const [selected, setSelected] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<Feedback | null>(null);
  const busyRef = React.useRef(false);
  const feedbackRef = React.useRef<HTMLDivElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const id = `task-assignee-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const current = task.assigneeId;
  const currentIsCandidate = !!current && candidates.some((u) => u.id === current);
  const choiceIsCandidate = selected !== null && selected !== "" && candidates.some((u) => u.id === selected);
  // Pilihan yang sudah tidak ada di daftar kandidat (keanggotaan dicabut, role berubah) tidak dipakai lagi: kembali ke "belum memilih".
  // Hanya selama pengguna masih berwenang: bila wewenang/Arsip hilang, kandidat kosong BUKAN berarti pilihannya tidak sah (penolakan di bawah yang menjelaskan).
  const staleSelection = canReassign && selected !== null && selected !== "" && !choiceIsCandidate && !saving;
  // Pilihan yang sudah tidak sah (atau belum dipilih) kembali ke penanggung jawab sekarang bila ia kandidat; "" hanya bila pengguna memilih placeholder.
  const fallback = currentIsCandidate ? (current as string) : "";
  const value = selected === null ? fallback : selected === "" ? "" : choiceIsCandidate ? selected : fallback;
  const noChange = value === "" || value === current;

  // Pilihan yang sudah tidak sah dihapus SEKARANG (bukan hanya disembunyikan) dan sebabnya dicatat sebagai pesan galat: bila kandidat itu
  // ditambahkan lagi kelak, pilihan tidak "hidup kembali" tanpa disadari. Penyesuaian state saat render (pola resmi React) yang berhenti sendiri.
  if (staleSelection) {
    setSelected(null);
    // Menggantikan pesan apa pun yang lebih lama (galat simpan, STALE "tekan Simpan"): kondisi terbaru yang harus dibaca pengguna, dan
    // pilihan ini sudah dibuang sehingga Simpan tetap nonaktif. (Selama menyimpan `staleSelection` salah, jadi hasil simpan tidak tertimpa.)
    const invalidNotice: Feedback = {
      kind: "error",
      text: getTaskAssigneeInvalidChoiceText(getUserName(data.users, selected as string)),
    };
    setFeedback(invalidNotice);
  }

  // Penanggung jawab berubah lewat operasi lain sejak form ini terakhir disinkronkan: tampilkan sebabnya sekarang. Galat dan peringatan
  // MENGALAHKAN pesan sukses lama (pesan sukses tidak boleh bertahan setelah datanya berubah di tempat lain).
  const drifted = (task.assigneeId || undefined) !== (expected || undefined);
  const driftNotice: Feedback | null =
    drifted && canReassign ? { kind: "error", text: getTaskAssigneeDriftText(userNameOrNull(data.users, task.assigneeId)) } : null;
  // Pesan penolakan STALE hanya berlaku selama penanggung jawab di store masih yang disebutnya; bila berubah lagi, peringatan awal yang tampil.
  const liveFeedback: Feedback | null =
    feedback?.staleFor && (feedback.staleFor.id || undefined) !== (task.assigneeId || undefined) ? null : feedback;
  const notice: Feedback | null = liveFeedback?.kind === "error" ? liveFeedback : (driftNotice ?? liveFeedback);

  // Pilihan diganti: pesan SUKSES dan pesan penolakan STALE sebelumnya tidak lagi berlaku untuk pilihan baru dan dihapus (galat lain tetap
  // sampai ada aksi baru). Memilih ulang TIDAK menyamakan acuan: konfirmasi tetap lewat Simpan, dan bila penanggung jawab berubah sejak
  // dilihat Simpan ditolak (STALE) lebih dulu, baru acuan diperbarui dan pilihan ditinjau ulang. (Tanpa pilihan nyata, form sudah mengikuti
  // penanggung jawab terbaru lewat `value`.)
  function handleSelect(event: React.ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value);
    setFeedback((previous) => (previous?.kind === "success" || previous?.staleFor ? null : previous));
  }

  // Penanggung jawab dan kandidat terbaru untuk teks pesan dan keputusan "pilihan dipertahankan": dibaca dari store HANYA bila pelaku masih
  // berhak melihat tugas itu saat ini (tidak membocorkan nama baru kepada pelaku yang aksesnya sudah berubah). Tanpa hak lihat: `undefined`.
  function readLatest(): { assigneeId: string | undefined; name: string | null | undefined; candidateIds: string[] } | undefined {
    if (!actor) return undefined;
    const snapshot = getMockStoreSnapshot();
    const latest = snapshot.tasks.find((t) => t.id === task.id);
    if (!latest || !canViewTask(actor, latest, snapshot)) return undefined;
    const latestProject = snapshot.projects.find((p) => p.id === latest.projectId);
    const latestCandidates =
      latestProject && canReassignTask(actor, latest, snapshot) ? getAssigneeCandidates(actor, latestProject, snapshot, latest) : [];
    return {
      assigneeId: latest.assigneeId || undefined,
      name: userNameOrNull(snapshot.users, latest.assigneeId),
      candidateIds: latestCandidates.map((u) => u.id),
    };
  }

  // Formulir dilepas karena wewenang/Arsip berubah saat menyimpan: fokus yang tadinya di tombol dipindah ke pesan agar tidak jatuh ke <body>.
  React.useEffect(() => {
    if (!canReassign && feedback?.kind === "error") feedbackRef.current?.focus();
  }, [canReassign, feedback]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || !actor || value === "") return;
    const target = value;
    // Pilihan akan dinonaktifkan selama menyimpan: bila fokus sedang di pilihan, pindahkan ke tombol agar tidak jatuh ke <body>.
    if (document.activeElement instanceof HTMLSelectElement && formRef.current?.contains(document.activeElement)) {
      formRef.current.querySelector<HTMLElement>("button")?.focus();
    }
    busyRef.current = true;
    setSaving(true);
    setFeedback(null);
    await simulateLatency();

    // Wewenang, Arsip, keberadaan/lingkup tugas, kandidat (keanggotaan dan role), dan perubahan penanggung jawab diperiksa ulang di store.
    // try/finally: bila ada galat tak terduga, tombol tidak macet dan hasilnya diperlakukan sebagai ERROR (penanggung jawab lama tetap).
    let result: TaskReassignResult;
    try {
      result = reassignTask(actor, task.id, target, expected);
    } catch {
      result = { ok: false, reason: "ERROR" };
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
    const snapshot = getMockStoreSnapshot();
    if (result.ok) {
      setExpected(result.task.assigneeId);
      setSelected(null);
      setFeedback({
        kind: "success",
        text: getTaskAssigneeSuccessText(result.task.code, getUserName(snapshot.users, result.task.assigneeId) ?? "penanggung jawab baru"),
      });
      return;
    }
    if (result.reason === "STALE") {
      // Penanggung jawab sudah berubah sejak dilihat: tidak ada data yang diubah. Acuan diperbarui ke penanggung jawab terbaru (agar Simpan
      // berikutnya tidak ditolak lagi bila tidak ada perubahan baru; perubahan baru lagi tetap terdeteksi). Pilihan pengguna dipertahankan
      // bila masih kandidat sah dan berbeda dari penanggung jawab terbaru; selain itu dikosongkan. Diterapkan hanya bila Simpan ditekan lagi.
      // Tanpa hak lihat: kalimat umum tanpa nama dan tanpa ajakan Simpan.
      const info = readLatest();
      if (info) {
        const choice: StaleChoiceOutcome =
          target === info.assigneeId ? "same" : !info.candidateIds.includes(target) ? "discarded" : "kept";
        setExpected(info.assigneeId);
        setSelected(choice === "kept" ? target : null);
        setFeedback({
          kind: "error",
          text: getTaskAssigneeStaleText(info.name, choice, choice === "discarded" ? getUserName(snapshot.users, target) : undefined),
          staleFor: { id: info.assigneeId },
        });
        return;
      }
      setFeedback({ kind: "error", text: getTaskAssigneeStaleText(undefined, "discarded") });
      return;
    }
    if (result.reason === "INVALID_ASSIGNEE") setSelected(null);
    // Nama penanggung jawab terbaru hanya dipakai pesan ERROR dan hanya bila pelaku masih berhak melihat tugas itu.
    setFeedback({
      kind: "error",
      text: getTaskAssigneeFailureText(result.reason, {
        currentName: result.reason === "ERROR" ? (readLatest()?.name ?? undefined) : undefined,
        candidateName: getUserName(snapshot.users, target),
      }),
    });
  }

  // Sebelum sesi diketahui (actor kosong) dan di proyek Arsip tanpa pesan: tidak ada kontrol dan tidak ada teks tambahan.
  const showViewOnly = !canReassign && !!actor && !archived;
  if (!canReassign && !notice && !showViewOnly) return null;

  return (
    <div data-slot="task-assignee-editor" className="flex flex-col gap-3 border-t border-border pt-5">
      {canReassign ? (
        candidates.length === 0 ? (
          <p data-slot="task-assignee-nocandidates" className="text-sm text-foreground">
            {TASK_ASSIGNEE_EDIT_TEXT.noCandidates}
          </p>
        ) : (
          <>
            <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="flex min-w-0 flex-col gap-1.5 lg:w-72">
                <Label htmlFor={id}>{TASK_ASSIGNEE_EDIT_TEXT.fieldLabel}</Label>
                <Select
                  id={id}
                  size="touch"
                  value={value}
                  disabled={saving}
                  aria-describedby={`${id}-hint`}
                  onChange={handleSelect}
                >
                  <option value="">{TASK_ASSIGNEE_EDIT_TEXT.placeholder}</option>
                  {candidates.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({ROLE_LABELS[user.role]})
                    </option>
                  ))}
                </Select>
              </div>
              {/* focusableWhenDisabled: setelah simpan berhasil tombol kembali nonaktif (tidak ada perubahan) tanpa melepas fokus keyboard. */}
              <Button
                type="submit"
                size="touch"
                loading={saving}
                disabled={noChange}
                focusableWhenDisabled
                data-action="save-task-assignee"
              >
                {saving ? TASK_ASSIGNEE_EDIT_TEXT.saving : TASK_ASSIGNEE_EDIT_TEXT.save}
              </Button>
            </form>
            <FieldHint id={`${id}-hint`}>{TASK_ASSIGNEE_EDIT_TEXT.hint}</FieldHint>
          </>
        )
      ) : showViewOnly ? (
        <p data-slot="task-assignee-viewonly" className="text-sm text-muted-foreground">
          {TASK_ASSIGNEE_EDIT_TEXT.viewOnly}
        </p>
      ) : null}

      {/* Wilayah status selalu ada selama kontrol tampil agar perubahan isinya diumumkan pembaca layar (sukses maupun ditolak). */}
      {/* tabIndex -1 + outline none: hanya agar fokus programatik (formulir dilepas setelah ditolak) tidak jatuh ke <body>; bukan kontrol. */}
      <div
        ref={feedbackRef}
        role="status"
        tabIndex={-1}
        style={{ outline: "none" }}
        data-slot="task-assignee-feedback"
      >
        {notice ? (
          <p data-feedback={notice.kind} className="flex items-start gap-2 text-sm text-foreground">
            {notice.kind === "success" ? (
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
            )}
            <span>{notice.text}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

export { TaskAssigneeField };
export type { TaskAssigneeFieldProps };
