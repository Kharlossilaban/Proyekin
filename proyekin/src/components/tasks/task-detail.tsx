"use client";

// Detail tugas (U4-9). Part 1: tampilan baca. Part 2: ubah STATUS (`TaskStatusField`, aturan `canChangeTaskStatus`). Part 3: ganti
// PENANGGUNG JAWAB (`TaskAssigneeField`, aturan `canReassignTask` + kandidat `getAssigneeCandidates`), keduanya hanya untuk pelaku yang
// berwenang (access.ts). Tetap tidak ada ubah field lain atau hapus; progres hanya ditampilkan (bukan slider/input) dan tidak dihitung dari status.
//
// Seluruh aturan akses datang dari `access.ts` (satu sumber); komponen ini tidak menulis ulang aturan role:
// - tugas ada di lingkup pengguna     → `getVisibleTasks` (Owner semua; Admin proyek principal-nya; Mandor proyek anggotanya;
//                                        Anggota Tim hanya tugas miliknya)
// - Guest / bagian Tugas              → `canAccessSection` + `canViewTask` (via AccessGuard → /akses-ditolak)
// - tautan ke proyek                  → `canViewProject`
// - proyek Arsip                      → `isProjectReadOnly` (tetap terlihat bila dalam lingkup; tidak ada mutasi di halaman ini)
// Representasi UI di atas data mock, BUKAN otorisasi (lihat access-guard.tsx untuk keterbatasannya).
//
// Pola route dinamis dari U4-0: server hanya meneruskan id; pencarian data di klien karena ID runtime hanya ada di memori tab.
// ID tidak ada ATAU tugas di luar lingkup pengguna → `notFound()` dengan teks yang sama, jadi TAMPILAN tidak membedakan keduanya.
// Ini representasi UI: HTML prerender tugas seed tetap memuat datanya untuk semua pengunjung dan hanya disembunyikan
// AccessGuard sampai sesi diketahui (lihat keterbatasan di access-guard.tsx). Penegakan sesungguhnya ada di backend.

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";

import { AccessGuard } from "@/components/auth/access-guard";
import { useCurrentUser } from "@/components/auth/use-current-user";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/ui/back-link";
import { Card, CardTitle } from "@/components/ui/card";
import { DeadlineBadge } from "@/components/ui/deadline-badge";
import { DemoDataNotice } from "@/components/ui/demo-data-notice";
import { TaskAssigneeField } from "@/components/tasks/task-assignee-field";
import { TaskStatusField } from "@/components/tasks/task-status-field";
import { InfoItem } from "@/components/ui/info-item";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { canAccessSection, canViewProject, canViewTask, getVisibleTasks, isProjectReadOnly, type Actor } from "@/lib/access";
import { formatDemoDate } from "@/lib/demo-date";
import {
  DEADLINE_STATE_LABELS,
  DENY_REASON_LABELS,
  TASK_DETAIL_TEXT,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_TONES,
  TASK_PROGRESS_DEMO_LABEL,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  TASK_UNASSIGNED,
} from "@/lib/labels";
import type { MockStoreState } from "@/lib/mock-store";
import { formatProjectLabel, getUserName } from "@/lib/project-relations";
import { useMockStore } from "@/lib/use-mock-store";
import type { Task } from "@/types";

function TaskDetailView({ task, actor, data }: { task: Task; actor: Actor; data: MockStoreState }) {
  const project = data.projects.find((p) => p.id === task.projectId);
  const readOnlyArchive = project ? isProjectReadOnly(project) : false;
  const projectLabel = project ? formatProjectLabel(project) : "—";
  // Tautan hanya bila proyek memang dapat dibuka pengguna ini (konsisten dengan canViewProject); selain itu teks biasa.
  const projectLinkable = !!project && !!actor && canViewProject(actor, project, data);
  const startDate = formatDemoDate(task.startDate);
  const dueDate = formatDemoDate(task.dueDate);

  return (
    <div
      data-detail="found"
      data-entity="task"
      data-id={task.id}
      data-readonly={readOnlyArchive ? "archived" : undefined}
      className="flex min-w-0 flex-col gap-6"
    >
      <BackLink href="/tugas">{TASK_DETAIL_TEXT.backLink}</BackLink>

      <PageHeader
        eyebrow={task.code}
        title={task.title}
        actions={
          readOnlyArchive ? (
            <Badge variant="neutral" data-slot="readonly-badge">
              <Lock aria-hidden="true" />
              {TASK_DETAIL_TEXT.readOnlyBadge}
            </Badge>
          ) : undefined
        }
      />

      {readOnlyArchive ? (
        <div
          role="note"
          data-slot="archived-note"
          className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-sm text-foreground"
        >
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>{DENY_REASON_LABELS.ARCHIVED}</p>
        </div>
      ) : null}

      {/* Status dan progres lebih dulu (Mandor/Anggota Tim di mobile membaca keadaan tugas sebelum rincian). Kartu bertumpuk
          selebar penuh di semua ukuran, jadi tidak ada ruang kosong di desktop: keadaan tugas satu baris (4 kolom) di lg,
          2x2 di tablet, satu kolom di mobile. Kode tugas hanya di header; proyek hanya di kartu Informasi. */}
      <Card data-slot="task-status" className="gap-5">
        <CardTitle as="h2">{TASK_DETAIL_TEXT.statusSectionTitle}</CardTitle>
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <InfoItem label={TASK_DETAIL_TEXT.fieldStatus}>
            <Badge variant={TASK_STATUS_TONES[task.status]} dot>
              {TASK_STATUS_LABELS[task.status]}
            </Badge>
          </InfoItem>
          <InfoItem label={TASK_DETAIL_TEXT.fieldPriority}>
            <Badge variant={TASK_PRIORITY_TONES[task.priority]}>{TASK_PRIORITY_LABELS[task.priority]}</Badge>
          </InfoItem>
          <InfoItem label={TASK_DETAIL_TEXT.fieldDueDate}>
            <span data-slot="task-due" className="flex flex-wrap items-center gap-2">
              <span>{dueDate ?? DEADLINE_STATE_LABELS.NONE}</span>
              <DeadlineBadge task={task} />
            </span>
          </InfoItem>
          <InfoItem label={TASK_DETAIL_TEXT.fieldProgress}>
            <div data-slot="task-progress" className="flex flex-col gap-1.5">
              <ProgressBar value={task.progress} label={`Progres ${task.code} ${TASK_PROGRESS_DEMO_LABEL}`} />
              <p className="text-xs text-muted-foreground">{TASK_DETAIL_TEXT.progressNote}</p>
            </div>
          </InfoItem>
        </dl>
        {/* Part 2: kontrol ubah status (hanya untuk yang berwenang; selain itu satu kalimat penjelasan atau tidak ada). */}
        <TaskStatusField key={task.id} task={task} actor={actor} data={data} />
      </Card>

      <Card data-slot="task-info" className="gap-5">
        <CardTitle as="h2">{TASK_DETAIL_TEXT.infoSectionTitle}</CardTitle>
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <InfoItem label={TASK_DETAIL_TEXT.fieldProject} wide>
            {/* -my-3 + py-3: area ketuk 44px (satu baris teks ±20px) tanpa menambah tinggi baris. */}
            {projectLinkable && project ? (
              <Link
                href={`/proyek/${project.id}`}
                data-slot="task-project-link"
                className="-my-3 inline-block rounded-sm py-3 text-brand-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {projectLabel}
              </Link>
            ) : (
              projectLabel
            )}
          </InfoItem>
          {/* Nama dari relasi User (bukan salinan legacy Task.assigneeName). */}
          <InfoItem label={TASK_DETAIL_TEXT.fieldAssignee}>{getUserName(data.users, task.assigneeId) ?? TASK_UNASSIGNED}</InfoItem>
          <InfoItem label={TASK_DETAIL_TEXT.fieldStartDate}>{startDate ?? TASK_DETAIL_TEXT.emptyStartDate}</InfoItem>
          {/* pre-line: baris baru pada deskripsi multi-baris dipertahankan. */}
          <InfoItem label={TASK_DETAIL_TEXT.fieldDescription} wide className="[&_dd]:whitespace-pre-line">
            {task.description?.trim() || TASK_DETAIL_TEXT.emptyDescription}
          </InfoItem>
        </dl>
        {/* Part 3: kontrol ganti penanggung jawab (hanya untuk yang berwenang; selain itu satu kalimat penjelasan atau tidak ada). */}
        <TaskAssigneeField key={task.id} task={task} actor={actor} data={data} />
      </Card>

      <DemoDataNotice showDeadlineReference />
    </div>
  );
}

function TaskDetail({ taskId }: { taskId: string }) {
  const data = useMockStore();
  const current = useCurrentUser();
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task) notFound();

  const actor = current.status === "ready" ? current.user : null;
  // Guest tidak punya bagian Tugas: biarkan AccessGuard mengalihkan ke /akses-ditolak (bukan "tidak ditemukan"). Role lain di luar
  // lingkup diperlakukan sama dengan ID tidak dikenal.
  if (actor && canAccessSection(actor, "tugas") && !getVisibleTasks(actor, data).some((t) => t.id === task.id)) notFound();

  return (
    <AccessGuard allow={(a, store) => canAccessSection(a, "tugas") && canViewTask(a, task, store)}>
      <TaskDetailView task={task} actor={actor} data={data} />
    </AccessGuard>
  );
}

export { TaskDetail };
