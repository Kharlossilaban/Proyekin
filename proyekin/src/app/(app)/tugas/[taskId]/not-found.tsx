import { DetailNotFound } from "@/components/detail/detail-not-found";
import { TASK_DETAIL_TEXT } from "@/lib/labels";

// Dipakai untuk ID tugas tidak dikenal DAN tugas di luar lingkup akses pengguna: teksnya identik agar tampilan tidak membedakan keduanya
// (representasi UI; lihat keterbatasan prerender di access-guard.tsx).
export default function TugasNotFound() {
  return (
    <DetailNotFound
      title={TASK_DETAIL_TEXT.notFoundTitle}
      description={TASK_DETAIL_TEXT.notFoundDescription}
      backHref="/tugas"
      backLabel={TASK_DETAIL_TEXT.notFoundBack}
    />
  );
}
