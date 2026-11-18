import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

type BackLinkProps = Omit<React.ComponentProps<typeof Link>, "children"> & {
  children: React.ReactNode;
};

/** Tautan kembali ke daftar induk. Target sentuh >= 44px (min-h-11) dan cincin fokus global. */
function BackLink({ className, children, ...props }: BackLinkProps) {
  return (
    <Link
      data-slot="back-link"
      className={cn(
        "inline-flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-brand-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}

export { BackLink };
export type { BackLinkProps };
