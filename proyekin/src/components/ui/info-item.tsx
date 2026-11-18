import * as React from "react";

import { cn } from "@/lib/utils";

type InfoItemProps = {
  label: string;
  children: React.ReactNode;
  /** Memenuhi dua kolom pada grid `sm:grid-cols-2` (mis. deskripsi panjang). */
  wide?: boolean;
  className?: string;
};

/** Pasangan label-nilai untuk `<dl>` informasi detail (judul `dt`, isi `dd`). Presentasi saja. */
function InfoItem({ label, children, wide = false, className }: InfoItemProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "sm:col-span-2", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

export { InfoItem };
export type { InfoItemProps };
