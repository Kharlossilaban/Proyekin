// Daftar tugas `/tugas` (U4-8). Fungsi murni yang HANYA menurunkan tampilan dari data dalam lingkup pelaku:
// lingkup tugas dari `getVisibleTasks` dan pilihan proyek dari `getVisibleProjects` (access.ts, satu sumber aturan role).
// Filter (?proyek, ?status, ?tenggat) hanya MENYEMPITKAN lingkup itu; tidak pernah memperluasnya. Proyek di URL yang tidak
// ada maupun yang di luar lingkup diperlakukan SAMA ("tidak ditemukan"), sehingga keberadaannya tidak terungkap.
// Urutan presentasi (keputusan Owner): terlambat → jatuh tempo hari ini → mendatang (tanggal naik) → tanpa tenggat → selesai.
// Tidak ada label di sini: label dan nada berasal dari labels.ts.

import { getVisibleProjects, getVisibleTasks, type AccessData, type Actor } from "@/lib/access";
import { DEMO_REFERENCE_DATE, getDeadlineState, toDateOnly, type DeadlineState } from "@/lib/demo-date";
import type { Project, Task, TaskStatus } from "@/types";

/** Nama parameter query filter (dapat dibagikan dan dimuat ulang). */
export const TASK_FILTER_PARAMS = { project: "proyek", status: "status", deadline: "tenggat" } as const;

/** Pilihan filter status, sesuai enum `TaskStatus` (urutan alur kerja). */
export const TASK_STATUS_FILTERS: readonly TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE"];

/** Pilihan filter tenggat. "Selesai" bukan opsi tenggat (itu status); tugas Selesai tidak cocok dengan opsi mana pun di sini. */
export type TaskDeadlineFilter = Exclude<DeadlineState, "DONE">;
export const TASK_DEADLINE_FILTERS: readonly TaskDeadlineFilter[] = ["OVERDUE", "DUE_TODAY", "UPCOMING", "NONE"];

export interface TaskListFilters {
  projectId: string | null;
  status: TaskStatus | null;
  deadline: TaskDeadlineFilter | null;
}

export interface TaskListView {
  filters: TaskListFilters;
  /** Pilihan filter proyek: proyek dalam lingkup pelaku saja. */
  projects: Project[];
  /** Jumlah tugas dalam lingkup sebelum filter. */
  scopeTotal: number;
  /** Tugas setelah filter, terurut untuk presentasi. */
  tasks: Task[];
  /** Proyek di URL tidak ada ATAU di luar lingkup (sengaja tidak dibedakan). */
  projectNotFound: boolean;
  hasActiveFilters: boolean;
}

const EMPTY_FILTERS: TaskListFilters = { projectId: null, status: null, deadline: null };

const isStatus = (value: string | null): value is TaskStatus => !!value && (TASK_STATUS_FILTERS as readonly string[]).includes(value);
const isDeadline = (value: string | null): value is TaskDeadlineFilter =>
  !!value && (TASK_DEADLINE_FILTERS as readonly string[]).includes(value);

/** Membaca filter dari query. Nilai status/tenggat yang tidak dikenal diabaikan; proyek divalidasi terhadap lingkup di view. */
export function parseTaskListFilters(params: { get(name: string): string | null }): TaskListFilters {
  const project = params.get(TASK_FILTER_PARAMS.project);
  const status = params.get(TASK_FILTER_PARAMS.status);
  const deadline = params.get(TASK_FILTER_PARAMS.deadline);
  return { projectId: project ? project : null, status: isStatus(status) ? status : null, deadline: isDeadline(deadline) ? deadline : null };
}

/** Query untuk filter ("" bila tanpa filter). Urutan parameter tetap: proyek, status, tenggat. */
export function buildTaskListQuery(filters: TaskListFilters): string {
  const query = new URLSearchParams();
  if (filters.projectId) query.set(TASK_FILTER_PARAMS.project, filters.projectId);
  if (filters.status) query.set(TASK_FILTER_PARAMS.status, filters.status);
  if (filters.deadline) query.set(TASK_FILTER_PARAMS.deadline, filters.deadline);
  const text = query.toString();
  return text ? `?${text}` : "";
}

const DEADLINE_RANK: Record<DeadlineState, number> = { OVERDUE: 0, DUE_TODAY: 1, UPCOMING: 2, NONE: 3, DONE: 4 };

/** Urutan presentasi; tidak mengubah tugas. Seri: tanggal tenggat naik (tanpa tenggat di akhir), lalu kode. */
export function sortTasksForList(tasks: readonly Task[], reference: string = DEMO_REFERENCE_DATE): Task[] {
  const key = (task: Task) => ({ rank: DEADLINE_RANK[getDeadlineState(task, reference)], due: toDateOnly(task.dueDate) ?? "9999-99-99" });
  return [...tasks].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka.rank !== kb.rank) return ka.rank - kb.rank;
    if (ka.due !== kb.due) return ka.due < kb.due ? -1 : 1;
    return a.code.localeCompare(b.code);
  });
}

/**
 * Filter baru dari pilihan pengguna. Proyek yang tidak ada di `projects` (tidak ada atau di luar lingkup) DIBUANG, agar
 * mengubah Status/Tenggat tidak mengunci daftar pada keadaan "tidak ditemukan".
 */
export function sanitizeTaskListFilters(next: TaskListFilters, projects: readonly Pick<Project, "id">[]): TaskListFilters {
  const projectId = next.projectId && projects.some((p) => p.id === next.projectId) ? next.projectId : null;
  return { ...next, projectId };
}

/** Status Selesai dengan filter Tenggat apa pun tidak pernah cocok (tugas Selesai tidak punya status tenggat). */
export const isDoneWithDeadlineFilter = (filters: TaskListFilters): boolean => filters.status === "DONE" && !!filters.deadline;

export function getTaskListView(actor: Actor, data: AccessData, filters: TaskListFilters = EMPTY_FILTERS): TaskListView {
  const projects = getVisibleProjects(actor, data);
  const scope = getVisibleTasks(actor, data);
  const hasActiveFilters = !!(filters.projectId || filters.status || filters.deadline);
  const projectNotFound = !!filters.projectId && !projects.some((p) => p.id === filters.projectId);
  const tasks = projectNotFound
    ? []
    : sortTasksForList(
        scope.filter(
          (task) =>
            (!filters.projectId || task.projectId === filters.projectId) &&
            (!filters.status || task.status === filters.status) &&
            (!filters.deadline || getDeadlineState(task) === filters.deadline),
        ),
      );
  return { filters, projects, scopeTotal: scope.length, tasks, projectNotFound, hasActiveFilters };
}
