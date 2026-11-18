"use client";

// Kontrol ganti PENANGGUNG JAWAB tugas di detail tugas (U4-9 Part 3). Hanya `assigneeId` (dan salinan lama `assigneeName`, diisi dari relasi
// User): status, progres, tanggal, keanggotaan, dan role global tidak tersentuh. Select hanya mengubah pilihan LOKAL; penanggung jawab
// baru tersimpan hanya lewat tombol "Simpan penanggung jawab" (aksi eksplisit).
//
// Sumber kandidat dan wewenang HANYA access.ts (tidak ada sumber kedua): tampil/tidaknya kontrol memakai `canReassignTask`, pilihan
// berasal dari `getAssigneeCandidates` (Mandor/Anggota Tim anggota proyek; Mandor hanya Anggota Tim). Setiap simpan diperiksa ULANG oleh
// `reassignTask` di mock-store terhadap state terbaru (tombol yang tampil bukan jaminan). Nama diambil dari relasi User. Penanggung jawab
// yang terlihat saat form dibuka dibekukan sebagai `expected`: bila sudah berubah, simpan ditolak (STALE) dan tidak menimpa diam-diam.
// Pengguna tanpa wewenang hanya melihat nama saat ini (di kartu) dan satu kalimat penjelasan; proyek Arsip dijelaskan oleh catatan Arsip.
// Representasi UI di atas data mock, BUKAN otorisasi server.

import * as React from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldHint, Label } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { canReassignTask, getAssigneeCandidates, isProjectReadOnly, type Actor } from "@/lib/access";
import {
  getTaskAssigneeFailureText,
  getTaskAssigneeSuccessText,
  ROLE_LABELS,
  TASK_ASSIGNEE_EDIT_TEXT,
} from "@/lib/labels";
import { getMockStoreSnapshot, reassignTask, type MockStoreState, type TaskReassignResult } from "@/lib/mock-store";
import { getUserName } from "@/lib/project-relations";
import { simulateLatency } from "@/lib/simulate-latency";
import type { Task } from "@/types";

type Feedback = { kind: "success" | "error"; text: string };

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
    // Tidak menimpa galat yang sudah tampil (mis. penolakan hasil simpan); hanya mengisi bila belum ada galat.
    const invalidNotice: Feedback = {
      kind: "error",
      text: getTaskAssigneeFailureText("INVALID_ASSIGNEE", { candidateName: getUserName(data.users, selected as string) }),
    };
    setFeedback((previous) => (previous?.kind === "error" ? previous : invalidNotice));
  }

  // Penanggung jawab berubah lewat operasi lain sejak form ini terakhir disinkronkan: tampilkan sebabnya sekarang. Galat dan peringatan
  // MENGALAHKAN pesan sukses lama (pesan sukses tidak boleh bertahan setelah datanya berubah di tempat lain).
  const drifted = (task.assigneeId || undefined) !== (expected || undefined);
  const driftNotice: Feedback | null =
    drifted && canReassign
      ? { kind: "error", text: getTaskAssigneeFailureText("STALE", { currentName: getUserName(data.users, task.assigneeId) }) }
      : null;
  const notice: Feedback | null = feedback?.kind === "error" ? feedback : (driftNotice ?? feedback);

  // Pilihan diganti: pesan SUKSES sebelumnya tidak lagi berlaku untuk pilihan baru dan dihapus (pesan galat tetap sampai ada aksi baru).
  function handleSelect(event: React.ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value);
    setFeedback((previous) => (previous?.kind === "success" ? null : previous));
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
    const latest = snapshot.tasks.find((t) => t.id === task.id);
    if (result.reason === "STALE") setExpected(latest?.assigneeId);
    if (result.reason === "STALE" || result.reason === "INVALID_ASSIGNEE") setSelected(null);
    setFeedback({
      kind: "error",
      text: getTaskAssigneeFailureText(result.reason, {
        currentName: getUserName(snapshot.users, latest?.assigneeId),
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
