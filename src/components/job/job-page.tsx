"use client";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { JobDetail } from "./job-detail";

/** Detail layar penuh di ponsel dengan tombol aksi menempel di bawah. */
export function JobPage(props: Pick<ComponentProps<typeof JobDetail>, "item" | "description" | "blockedBy">) {
  const router = useRouter();
  return (
    <JobDetail
      {...props}
      headingLevel="h1"
      onRemoved={() => router.push("/lowongan")}
      className="panel -mx-4 rounded-none border-x-0 md:mx-0 md:rounded-panel md:border-x"
      barClassName="sticky bottom-0 z-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:rounded-b-panel"
    />
  );
}
