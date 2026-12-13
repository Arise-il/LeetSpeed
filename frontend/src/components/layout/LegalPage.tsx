import { useEffect } from "react";
import type { ReactNode } from "react";
import { useLocation, Link } from "react-router-dom";

type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

type LegalPageProps = {
  title: string;
  subtitle: string;
  icon: ReactNode;
  sections: LegalSection[];
  related: { to: string; label: string };
};

export default function LegalPage({ title, subtitle, icon, sections, related }: LegalPageProps) {
  const { hash, pathname } = useLocation();

  // Support opening a direct link to a section, including after a reload.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    target?.scrollIntoView({ block: "start" });
  }, [hash, pathname]);

  return (
    <section aria-labelledby="legal-title" className="h-full min-h-0 w-full min-w-0 overflow-y-auto px-4 py-6 text-foreground sm:px-8 sm:py-10">
      <div className="mx-auto w-full max-w-4xl">
        <header className="mb-8 flex flex-col items-center gap-3 text-center">
          <div aria-hidden="true" className="rounded-2xl border border-brand/30 bg-surface p-4 text-brand">{icon}</div>
          <h1 id="legal-title" className="text-3xl font-semibold text-primary sm:text-4xl">{title}</h1>
          <p className="text-sm text-foreground/80 sm:text-base">{subtitle}</p>
          <p className="text-xs text-foreground/70">Last updated: December 13, 2026</p>
        </header>
        <article className="rounded-2xl border border-border bg-background p-5 sm:p-8 lg:p-10">
          <nav aria-label="Table of contents" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-primary">Table of contents</h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground marker:text-brand sm:text-base">
              {sections.map((section) => (
                <li key={section.id}>
                  <a className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" href={`#${section.id}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mt-8 space-y-8">
            {sections.map((section, index) => (
              <section key={section.id} aria-labelledby={section.id} className="border-b border-border pb-7 last:border-b-0 last:pb-0">
                <h2 id={section.id} tabIndex={-1} className="mb-3 scroll-mt-5 rounded-sm text-xl font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary">{index + 1}. {section.title}</h2>
                <div className="space-y-3 text-sm leading-relaxed text-foreground/90 sm:text-base [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:marker:text-brand">{section.content}</div>
              </section>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-sm">
            <a href="#legal-title" className="text-primary underline-offset-4 hover:underline">Back to top</a>
            <Link to={related.to} className="text-primary underline-offset-4 hover:underline">{related.label}</Link>
          </div>
        </article>
      </div>
    </section>
  );
}
