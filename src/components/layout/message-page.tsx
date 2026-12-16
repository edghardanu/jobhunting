import type { ReactNode } from "react";

export const MessagePage = ({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) => (
  <div className="mx-auto grid max-w-xl justify-items-start gap-4 px-4 py-20 md:px-6">
    <h1 className="text-page">{title}</h1>
    <p className="text-muted">{children}</p>
    {action}
  </div>
);
