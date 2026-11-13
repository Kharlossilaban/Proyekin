import { Suspense } from "react";

import { TaskList, TaskListFallback } from "@/components/tasks/task-list";

export const metadata = { title: "Tugas — Proyekin" };

// U4-8: daftar tugas per lingkup pengguna aktif (getVisibleTasks) dengan filter di URL. Data diturunkan di klien dari store
// mock + sesi demo; `Suspense` dibutuhkan karena filter dibaca lewat useSearchParams. Fallback = judul + skeleton (tanpa data).
// Galat ditangani `(app)/error.tsx`.
export default function TugasPage() {
  return (
    <Suspense fallback={<TaskListFallback />}>
      <TaskList />
    </Suspense>
  );
}
