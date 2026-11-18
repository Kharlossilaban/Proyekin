"use client";

// Kontrol ubah STATUS tugas di detail tugas (U4-9 Part 2). Hanya field `status`: progres tetap tampil saja (tidak ada input/slider,
// status tidak menurunkan progres) dan penanggung jawab tidak berubah. Select hanya mengubah pilihan LOKAL; status baru tersimpan
// hanya lewat tombol "Simpan status" (aksi eksplisit).
//
// Aturan wewenang TIDAK ditulis ulang di sini: tampil/tidaknya kontrol memakai `canChangeTaskStatus` (access.ts), dan setiap simpan
// diperiksa ULANG oleh `changeTaskStatus` di mock-store terhadap state terbaru (tombol yang tampil bukan jaminan). Status yang terlihat
// saat form dibuka dibekukan sebagai `expected`; bila store sudah berubah sejak itu, simpan ditolak (STALE) dan data lama tidak
// ditimpa diam-diam. Setelah STALE, `expected` DIPERBARUI ke status terbaru (bukan dibiarkan basi), pilihan pengguna yang nyata
// dipertahankan untuk ditinjau, dan pesan penolakan berbeda dari peringatan awal supaya diumumkan pembaca layar; data baru hanya
// diterapkan lewat Simpan berikutnya (tanpa simpan otomatis). Status terbaru hanya dibaca bila pelaku masih berhak melihat tugas itu.
// Pemakai tanpa wewenang melihat status saja (Badge di kartu) dan satu kalimat penjelasan; proyek Arsip dijelaskan oleh catatan Arsip
// pada halaman. Representasi UI di atas data mock, BUKAN otorisasi server.

import * as React from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldHint, Label } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { canChangeTaskStatus, canViewTask, isProjectReadOnly, type Actor } from "@/lib/access";
import {
  getTaskStatusDriftText,
  getTaskStatusFailureText,
  getTaskStatusStaleText,
  getTaskStatusSuccessText,
  TASK_STATUS_EDIT_TEXT,
  TASK_STATUS_LABELS,
  type StaleChoiceOutcome,
} from "@/lib/labels";
import { changeTaskStatus, getMockStoreSnapshot, type MockStoreState, type TaskStatusResult } from "@/lib/mock-store";
import { simulateLatency } from "@/lib/simulate-latency";
import type { Task, TaskStatus } from "@/types";

/** `staleFor`: status terbaru yang disebut pesan penolakan STALE; pesan itu gugur bila status berubah lagi (tidak menyesatkan). */
type Feedback = { kind: "success" | "error"; text: string; staleFor?: TaskStatus };

// Urutan dan nama pilihan berasal dari labels.ts (satu sumber); tidak ada daftar status kedua.
const STATUS_OPTIONS = Object.keys(TASK_STATUS_LABELS) as TaskStatus[];

type TaskStatusFieldProps = {
  task: Task;
  actor: Actor;
  data: MockStoreState;
};

/** Dirender dengan `key={task.id}` oleh pemanggil, sehingga pilihan dan pesan tidak terbawa ke tugas lain. */
function TaskStatusField({ task, actor, data }: TaskStatusFieldProps) {
  const project = data.projects.find((p) => p.id === task.projectId);
  const archived = project ? isProjectReadOnly(project) : false;
  const canEdit = !!actor && canChangeTaskStatus(actor, task, data);

  const [expected, setExpected] = React.useState<TaskStatus>(task.status);
  const [selected, setSelected] = React.useState<TaskStatus>(task.status);
  // true setelah pengguna sendiri memilih status (termasuk sengaja memilih nilai lama); false = pilihan awal/hasil penyelarasan, bukan pilihan nyata.
  const [touched, setTouched] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<Feedback | null>(null);
  const busyRef = React.useRef(false);
  const feedbackRef = React.useRef<HTMLDivElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const id = `task-status-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  // Store sudah berubah sejak status terakhir yang dilihat form ini: tampilkan sebabnya sekarang, bukan baru saat simpan ditolak. Galat dan
  // peringatan MENGALAHKAN pesan sukses lama (pesan sukses tidak boleh bertahan setelah datanya berubah di tempat lain).
  const drifted = task.status !== expected;
  // Pilihan yang belum pernah dipilih pengguna bukan pilihan nyata: saat status berubah di tempat lain, pilihan yang TAMPIL diselaraskan pasif
  // ke status terbaru (tombol Simpan nonaktif), agar tidak ada Simpan yang mengembalikan perubahan pengguna lain. Pengguna yang SENGAJA memilih
  // (termasuk memilih nilai lama untuk mengembalikannya) memakai pilihannya, dan penyimpanannya ditolak (STALE) lebih dulu untuk ditinjau.
  const aligned = drifted && !touched;
  const value: TaskStatus = aligned ? task.status : selected;
  const driftNotice: Feedback | null = drifted && canEdit ? { kind: "error", text: getTaskStatusDriftText(task.status) } : null;
  // Pesan penolakan STALE hanya berlaku selama status di store masih yang disebutnya; bila berubah lagi, peringatan awal yang tampil.
  const liveFeedback: Feedback | null = feedback && feedback.staleFor !== undefined && feedback.staleFor !== task.status ? null : feedback;
  const notice: Feedback | null = liveFeedback?.kind === "error" ? liveFeedback : (driftNotice ?? liveFeedback);

  // Pilihan diganti: pesan SUKSES dan pesan penolakan STALE sebelumnya tidak lagi berlaku untuk pilihan baru dan dihapus (galat lain tetap
  // sampai ada aksi baru). Memilih ulang TIDAK menyamakan acuan: konfirmasi tetap lewat Simpan, dan bila status berubah sejak dilihat Simpan
  // ditolak (STALE) lebih dulu, baru acuan diperbarui dan pilihan ditinjau ulang.
  function handleSelect(event: React.ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value as TaskStatus);
    setTouched(true);
    setFeedback((current) => (current?.kind === "success" || current?.staleFor !== undefined ? null : current));
  }

  // Status terbaru untuk teks pesan: dibaca dari store HANYA bila pelaku masih berhak melihat tugas itu saat ini (tidak membocorkan nilai
  // baru kepada pelaku yang aksesnya sudah berubah). Tanpa hak lihat hasilnya `undefined` dan pesan memakai kalimat umum.
  function readLatestStatus(): TaskStatus | undefined {
    if (!actor) return undefined;
    const snapshot = getMockStoreSnapshot();
    const latest = snapshot.tasks.find((t) => t.id === task.id);
    return latest && canViewTask(actor, latest, snapshot) ? latest.status : undefined;
  }

  // Formulir dilepas karena wewenang/Arsip berubah saat menyimpan: fokus yang tadinya di tombol dipindah ke pesan agar tidak jatuh ke <body>.
  React.useEffect(() => {
    if (!canEdit && feedback?.kind === "error") feedbackRef.current?.focus();
  }, [canEdit, feedback]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || !actor) return;
    // Pilihan akan dinonaktifkan selama menyimpan: bila fokus sedang di pilihan, pindahkan ke tombol agar tidak jatuh ke <body>.
    if (document.activeElement instanceof HTMLSelectElement && formRef.current?.contains(document.activeElement)) {
      formRef.current.querySelector<HTMLElement>("button")?.focus();
    }
    busyRef.current = true;
    setSaving(true);
    setFeedback(null);
    await simulateLatency();

    // Pemeriksaan wewenang, Arsip, keberadaan tugas, dan perubahan status dilakukan ulang di store terhadap state SAAT INI.
    // try/finally: bila ada galat tak terduga, tombol tidak macet dan hasilnya diperlakukan sebagai ERROR (data tidak dianggap berubah).
    let result: TaskStatusResult;
    try {
      result = changeTaskStatus(actor, task.id, value, expected);
    } catch {
      result = { ok: false, reason: "ERROR" };
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
    if (result.ok) {
      setExpected(result.task.status);
      setSelected(result.task.status);
      setTouched(false);
      setFeedback({ kind: "success", text: getTaskStatusSuccessText(result.task.code, result.task.status) });
      return;
    }
    if (result.reason === "STALE") {
      // Status sudah berubah sejak dilihat: tidak ada data yang diubah. Acuan diperbarui ke status terbaru (agar Simpan berikutnya tidak
      // ditolak lagi bila tidak ada perubahan baru; perubahan baru lagi tetap terdeteksi). Pilihan yang masih sama dengan acuan lama bukan
      // pilihan nyata (menerapkannya akan mengembalikan perubahan pengguna lain): diganti status terbaru. Pilihan nyata dipertahankan,
      // dan baru diterapkan bila pengguna menekan Simpan lagi setelah meninjau. Tanpa hak lihat: kalimat umum tanpa nilai dan tanpa ajakan Simpan.
      const latest = readLatestStatus();
      if (latest) {
        // Pilihan yang sampai ke store selalu pilihan nyata (pilihan yang belum disentuh tidak bisa dikirim): sama dengan hasil akhir, atau dipertahankan.
        const choice: StaleChoiceOutcome = value === latest ? "same" : "kept";
        setExpected(latest);
        setSelected(choice === "kept" ? value : latest);
        setTouched(choice === "kept");
        setFeedback({ kind: "error", text: getTaskStatusStaleText(latest, choice), staleFor: latest });
        return;
      }
      setFeedback({ kind: "error", text: getTaskStatusStaleText(undefined, "discarded") });
      return;
    }
    // Hanya STALE di atas yang membawa nilai baru; galat lain memakai status terbaru hanya bila pelaku masih berhak melihatnya.
    setFeedback({ kind: "error", text: getTaskStatusFailureText(result.reason, result.reason === "ERROR" ? readLatestStatus() : undefined) });
  }

  // Sebelum sesi diketahui (actor kosong) dan di proyek Arsip tanpa pesan: tidak ada kontrol dan tidak ada teks tambahan.
  const showViewOnly = !canEdit && !!actor && !archived;
  if (!canEdit && !notice && !showViewOnly) return null;

  // Tidak ada yang perlu disimpan bila pilihan sama dengan status tugas SEKARANG (termasuk setelah status berubah di luar form).
  const noChange = value === task.status;

  return (
    <div data-slot="task-status-editor" className="flex flex-col gap-3 border-t border-border pt-5">
      {canEdit ? (
        <>
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex min-w-0 flex-col gap-1.5 lg:w-72">
              <Label htmlFor={id}>{TASK_STATUS_EDIT_TEXT.fieldLabel}</Label>
              <Select
                id={id}
                size="touch"
                value={value}
                disabled={saving}
                aria-describedby={`${id}-hint`}
                onChange={handleSelect}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {TASK_STATUS_LABELS[status]}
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
              data-action="save-task-status"
            >
              {saving ? TASK_STATUS_EDIT_TEXT.saving : TASK_STATUS_EDIT_TEXT.save}
            </Button>
          </form>
          <FieldHint id={`${id}-hint`}>{TASK_STATUS_EDIT_TEXT.hint}</FieldHint>
        </>
      ) : showViewOnly ? (
        <p data-slot="task-status-viewonly" className="text-sm text-muted-foreground">
          {TASK_STATUS_EDIT_TEXT.viewOnly}
        </p>
      ) : null}

      {/* Wilayah status selalu ada selama kontrol tampil agar perubahan isinya diumumkan pembaca layar (sukses maupun ditolak). */}
      {/* tabIndex -1 + outline none: hanya agar fokus programatik (formulir dilepas setelah ditolak) tidak jatuh ke <body>; bukan kontrol. */}
      <div
        ref={feedbackRef}
        role="status"
        tabIndex={-1}
        style={{ outline: "none" }}
        data-slot="task-status-feedback"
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

export { TaskStatusField };
export type { TaskStatusFieldProps };
