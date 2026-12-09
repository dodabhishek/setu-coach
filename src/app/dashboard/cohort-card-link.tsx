"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";

function scrollToSelectedCohort() {
  const target = document.getElementById("selected-cohort");
  if (!target) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    target.scrollIntoView({ behavior: "auto", block: "start" });
    return;
  }

  const start = window.scrollY;
  const destination = start + target.getBoundingClientRect().top - 24;
  const distance = destination - start;
  const duration = 700;
  const startedAt = performance.now();

  function step(now: number) {
    const progress = Math.min((now - startedAt) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    window.scrollTo(0, start + distance * eased);
    if (progress < 1) window.requestAnimationFrame(step);
  }

  window.requestAnimationFrame(step);
}

export function CohortCardLink({
  href,
  className,
  ariaCurrent,
  children,
}: {
  href: string;
  className: string;
  ariaCurrent?: "true";
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (window.location.hash !== "#selected-cohort") return;
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(scrollToSelectedCohort);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, searchParams]);

  return (
    <Link
      href={href as never}
      className={className}
      aria-current={ariaCurrent}
      onClick={(event) => {
        if (href.includes("#selected-cohort")) {
          event.preventDefault();
          router.push(href as never, { scroll: false });
        }
      }}
    >
      {children}
    </Link>
  );
}
