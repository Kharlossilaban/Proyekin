"use client";

// Daftar tugas `/tugas` (U4-8). Lingkup per role diputuskan SEPENUHNYA oleh `getTaskListView` (lib/task-list.ts → access.ts
// `getVisibleTasks`/`getVisibleProjects`); komponen ini tidak menulis ulang aturan role dan HANYA membaca (tanpa mutasi).
// Filter disimpan di URL (?proyek, ?status, ?tenggat) sehingga dapat dibagikan, dimuat ulang, dan tetap ada saat kembali dari
// detail. Representasi UI di atas data mock, BUKAN otorisasi (lihat access-guard.tsx).
//
// Tampilan: kartu `TaskCard` bertaut di bawah `lg` (satu kolom di bawah `md`, mobile-first Mandor/Anggota Tim) dan tabel mulai
// `lg` (desktop-first Owner/Admin). Status selalu label + titik (tidak hanya warna); tenggat terhadap tanggal acuan demo.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ListChecks, SearchX } from "lucide-react";

import { useCurrentUser } from "@/components/auth/use-current-user";
import { TaskCard } from "@/components/tasks/task-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeadlineBadge } from "@/components/ui/deadline-badge";
import { DemoDataNotice } from "@/components/ui/demo-data-notice";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { RecordCardList } from "@/components/ui/record-card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { seesOnlyOwnTasks } from "@/lib/access";
import { formatDemoDate } from "@/lib/demo-date";
import {
  DEADLINE_STATE_LABELS,
  getTaskListCountText,
  getTaskListDescription,
  getTaskListEmptyText,
  TASK_LIST_TEXT,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_TONES,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  TASK_UNASSIGNED,
} from "@/lib/labels";
import { formatProjectLabel, getUserName } from "@/lib/project-relations";
import {
  buildTaskListQuery,
  getTaskListView,
  isDoneWithDeadlineFilter,
  parseTaskListFilters,
  sanitizeTaskListFilters,
  TASK_DEADLINE_FILTERS,
  TASK_STATUS_FILTERS,
  type TaskListFilters,
} from "@/lib/task-list";
import { useMockStore } from "@/lib/use-mock-store";
import type { Project, Task, User } from "@/types";

const detailHref = (task: Task): string => `/tugas/${task.id}`;
const LINK_FOCUS = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function TaskFilters({
  filters,
  projects,
  showReset,
  onChange,
  onReset,
}: {
  filters: TaskListFilters;
  projects: readonly Project[];
  showReset: boolean;
  onChange: (next: TaskListFilters) => void;
  onReset: () => void;
}) {
  const projectValue = filters.projectId && projects.some((p) => p.id === filters.projectId) ? filters.projectId : "";
  return (
    <form
      role="search"
      aria-label={TASK_LIST_TEXT.filtersLabel}
      data-slot="task-filters"
      className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] md:items-end"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="filter-proyek">{TASK_LIST_TEXT.filterProject}</Label>
        <Select
          id="filter-proyek"
          size="touch"
          value={projectValue}
          onChange={(e) => onChange({ ...filters, projectId: e.target.value || null })}
        >
          <option value="">{TASK_LIST_TEXT.allProjects}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {formatProjectLabel(project)}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="filter-status">{TASK_LIST_TEXT.filterStatus}</Label>
        <Select
          id="filter-status"
          size="touch"
          value={filters.status ?? ""}
          onChange={(e) => onChange({ ...filters, status: (e.target.value || null) as TaskListFilters["status"] })}
        >
          <option value="">{TASK_LIST_TEXT.allStatuses}</option>
          {TASK_STATUS_FILTERS.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="filter-tenggat">{TASK_LIST_TEXT.filterDeadline}</Label>
        <Select
          id="filter-tenggat"
          size="touch"
          value={filters.deadline ?? ""}
          onChange={(e) => onChange({ ...filters, deadline: (e.target.value || null) as TaskListFilters["deadline"] })}
        >
          <option value="">{TASK_LIST_TEXT.allDeadlines}</option>
          {TASK_DEADLINE_FILTERS.map((deadline) => (
            <option key={deadline} value={deadline}>
              {DEADLINE_STATE_LABELS[deadline]}
            </option>
          ))}
        </Select>
      </div>
      {showReset ? (
        <Button type="button" variant="outline" size="touch" data-action="reset-task-filters" onClick={onReset}>
          {TASK_LIST_TEXT.reset}
        </Button>
      ) : null}
    </form>
  );
}

function TaskTable({
  tasks,
  projectById,
  users,
}: {
  tasks: readonly Task[];
  projectById: ReadonlyMap<string, Project>;
  users: readonly User[];
}) {
  return (
    <Table label={TASK_LIST_TEXT.tableLabel}>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Kode</TableHead>
          <TableHead>Judul</TableHead>
          <TableHead>Proyek</TableHead>
          <TableHead>Penanggung Jawab</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Prioritas</TableHead>
          <TableHead>Tenggat</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => {
          const project = projectById.get(task.projectId);
          return (
            <TableRow key={task.id} data-slot="task-row" data-task-id={task.id} data-record-id={task.id}>
              <TableCell className="whitespace-nowrap font-medium text-foreground">{task.code}</TableCell>
              <TableCell>
                <Link href={detailHref(task)} className={`${LINK_FOCUS} font-medium text-foreground underline-offset-4 hover:underline`}>
                  {task.title}
                </Link>
              </TableCell>
              {/* Kode di baris pertama, nama di bawahnya (pola daftar proyek U4-4): tabel 7 kolom muat di 1280 tanpa gulir. */}
              <TableCell>
                {project ? (
                  <>
                    <p className="whitespace-nowrap font-medium text-foreground">{project.code}</p>{" "}
                    <p className="text-xs text-muted-foreground">{project.name}</p>
                  </>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap">{getUserName(users, task.assigneeId) ?? TASK_UNASSIGNED}</TableCell>
              <TableCell>
                <Badge variant={TASK_STATUS_TONES[task.status]} dot>
                  {TASK_STATUS_LABELS[task.status]}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={TASK_PRIORITY_TONES[task.priority]}>{TASK_PRIORITY_LABELS[task.priority]}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-1">
                  <span className="whitespace-nowrap">{formatDemoDate(task.dueDate) ?? "—"}</span>{" "}
                  <DeadlineBadge task={task} />
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function LoadingList() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{TASK_LIST_TEXT.loading}</span>
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-36 w-full" />
    </div>
  );
}

function TaskList() {
  const current = useCurrentUser();
  const data = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = React.useMemo(() => parseTaskListFilters(searchParams), [searchParams]);

  // Sebelum sesi diketahui, jangan menghitung atau merender data tugas (HTML prerender tidak memuat daftar).
  const view = React.useMemo(
    () => (current.status === "ready" ? getTaskListView(current.user, data, filters) : null),
    [current, data, filters],
  );
  const ownOnly = current.status === "ready" && seesOnlyOwnTasks(current.user);
  const projectById = React.useMemo(() => new Map((view?.projects ?? []).map((p) => [p.id, p] as const)), [view]);

  // Proyek yang tidak ada/di luar lingkup dibuang saat filter lain diubah (tidak terkunci pada "tidak ditemukan").
  const applyFilters = (next: TaskListFilters) =>
    router.replace(`${pathname}${buildTaskListQuery(sanitizeTaskListFilters(next, view?.projects ?? []))}`, { scroll: false });
  const reset = () => applyFilters({ projectId: null, status: null, deadline: null });

  return (
    <div className="flex min-w-0 flex-col gap-6" data-slot="task-list" data-state={view ? "ready" : "loading"}>
      <PageHeader title="Tugas" description={view ? getTaskListDescription(view.scopeTotal, ownOnly) : "Daftar tugas proyek."} />
      <DemoDataNotice showDeadlineReference />

      {view ? (
        <TaskFilters filters={filters} projects={view.projects} showReset={view.hasActiveFilters} onChange={applyFilters} onReset={reset} />
      ) : null}

      <section aria-labelledby="task-list-heading" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="task-list-heading" className="text-base font-semibold text-foreground">
            {TASK_LIST_TEXT.sectionTitle}
          </h2>
          {view && view.scopeTotal > 0 && !view.projectNotFound ? (
            <p role="status" data-slot="task-count" className="text-sm text-muted-foreground">
              {getTaskListCountText(view.tasks.length, view.scopeTotal)}
            </p>
          ) : null}
        </div>

        {view === null ? (
          <LoadingList />
        ) : view.projectNotFound ? (
          <Card data-slot="task-project-not-found">
            <EmptyState
              icon={<SearchX aria-hidden="true" />}
              title={TASK_LIST_TEXT.notFoundTitle}
              description={TASK_LIST_TEXT.notFoundDescription}
              action={
                <Button type="button" variant="outline" size="touch" onClick={reset}>
                  {TASK_LIST_TEXT.reset}
                </Button>
              }
            />
          </Card>
        ) : view.scopeTotal === 0 ? (
          <Card data-slot="task-empty">
            <EmptyState icon={<ListChecks aria-hidden="true" />} {...getTaskListEmptyText(ownOnly)} />
          </Card>
        ) : view.tasks.length === 0 ? (
          <Card data-slot="task-filter-empty">
            <EmptyState
              icon={<SearchX aria-hidden="true" />}
              title={TASK_LIST_TEXT.filterEmptyTitle}
              description={isDoneWithDeadlineFilter(filters) ? TASK_LIST_TEXT.filterEmptyDoneDeadline : TASK_LIST_TEXT.filterEmptyDescription}
              action={
                <Button type="button" variant="outline" size="touch" onClick={reset}>
                  {TASK_LIST_TEXT.reset}
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            <div data-slot="records-mobile" className="lg:hidden">
              <RecordCardList label={TASK_LIST_TEXT.listLabel}>
                {view.tasks.map((task) => {
                  const project = projectById.get(task.projectId);
                  return (
                    <TaskCard
                      key={task.id}
                      task={task}
                      href={detailHref(task)}
                      projectLabel={project ? formatProjectLabel(project) : undefined}
                      assigneeName={getUserName(data.users, task.assigneeId) ?? TASK_UNASSIGNED}
                    />
                  );
                })}
              </RecordCardList>
            </div>
            <div data-slot="records-desktop" className="hidden lg:block">
              <TaskTable tasks={view.tasks} projectById={projectById} users={data.users} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** Fallback `Suspense` halaman /tugas: judul + catatan + skeleton (tanpa data), sama dengan keadaan memuat. */
function TaskListFallback() {
  return (
    <div className="flex min-w-0 flex-col gap-6" data-slot="task-list" data-state="loading">
      <PageHeader title="Tugas" description="Daftar tugas proyek." />
      <DemoDataNotice showDeadlineReference />
      <LoadingList />
    </div>
  );
}

export { TaskList, TaskListFallback };
