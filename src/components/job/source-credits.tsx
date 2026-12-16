import { SOURCE_SITES } from "@/lib/job-text";
import type { MatchView } from "@/lib/queries";

/** Kredit bertautan yang diwajibkan syarat API sumber lowongan. */
export function SourceCredits({ items, className }: { items: MatchView[]; className?: string }) {
  const names = [...new Set(items.map((i) => i.job.sourceName))].filter((name) => SOURCE_SITES[name]);
  if (!names.length) return null;
  return (
    <p className={className ?? "mt-3 text-note text-muted"}>
      Sebagian lowongan bersumber dari{" "}
      {names.map((name, i) => (
        <span key={name}>
          {i > 0 && (i === names.length - 1 ? " dan " : ", ")}
          <a href={SOURCE_SITES[name]} target="_blank" rel="noopener" className="link">
            {name}
          </a>
        </span>
      ))}
      .
    </p>
  );
}
