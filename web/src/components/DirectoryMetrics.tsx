"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { track, checkDelivery } from "@/lib/track";
import type { Fields } from "@/lib/measurement";

export function DirectoryMetrics() {
  const path = usePathname();
  const [diagnostic, setDiagnostic] = useState("");
  useEffect(() => {
    if (path === "/practice" || path.startsWith("/practice/")) return;
    const start = performance.now();
    const root = document.querySelector("main");
    if (!root) return;
    const viewed = new WeakSet<Element>();
    const timers = new Map<Element, number>();
    function context(el: Element): Fields {
      const card = el.closest(".clinic-grid-container");
      const rank = card ? Array.from(card.parentElement!.children).indexOf(card) + 1 : 0;
      const elapsed = (performance.now() - start) / 1000;
      return {
        placement: card
          ? "card"
          : el.closest(".clinic-map")
            ? "map"
            : path.includes("/clinic/")
              ? "detail"
              : "other",
        position: !rank
          ? undefined
          : rank === 1
            ? "1"
            : rank === 2
              ? "2"
              : rank === 3
                ? "3"
                : rank <= 10
                  ? "4-10"
                  : "11+",
        action:
          (el.getAttribute("data-action") as Fields["action"]) ||
          (el.matches('a[href*="/clinic/"]') ? "details" : undefined),
        elapsed: elapsed < 5 ? "under5" : elapsed < 15 ? "5-15" : elapsed < 60 ? "15-60" : "60+",
      };
    }
    const selector = '[data-action],a[href*="/clinic/"]';
    function click(e: MouseEvent) {
      if (!e.isTrusted || (e.type === "auxclick" && e.button !== 1)) return;
      const link = e.target instanceof Element && e.target.closest(selector);
      if (link) track("clinic_action_clicked", context(link));
    }
    const stop = (el: Element) => {
      clearTimeout(timers.get(el));
      timers.delete(el);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          stop(target);
          if (intersectionRatio < 0.5 || document.hidden || viewed.has(target)) continue;
          timers.set(
            target,
            window.setTimeout(() => {
              stop(target);
              if (!target.isConnected || document.hidden || target.closest("[inert]")) return;
              viewed.add(target);
              observer.unobserve(target);
              track(target.matches(selector) ? "clinic_action_seen" : "clinic_card_seen", context(target));
            }, 750),
          );
        }
      },
      { threshold: 0.5 },
    );
    const targets = selector + ",.clinic-grid-container";
    function watch() {
      root?.querySelectorAll(targets).forEach((el) => {
        if (!viewed.has(el) && !el.closest("[inert]")) observer.observe(el);
      });
    }
    function refresh() {
      timers.forEach((_, el) => stop(el));
      observer.disconnect();
      if (!document.hidden) watch();
    }
    const changes = new MutationObserver((records) => {
      if (records.some((r) => r.type === "attributes")) return refresh();
      for (const r of records)
        for (const node of Array.from(r.removedNodes)) {
          if (!(node instanceof Element)) continue;
          for (const el of [node, ...node.querySelectorAll(targets)]) {
            stop(el);
            observer.unobserve(el);
          }
        }
      watch();
    });
    const milestones = new Set<number>();
    function scroll() {
      if (document.hidden) return;
      for (const n of [25, 50, 75, 100] as const) {
        if (
          !milestones.has(n) &&
          scrollY + innerHeight + 1 >= (document.documentElement.scrollHeight * n) / 100
        ) {
          milestones.add(n);
          track("scroll_depth", { depth: String(n) as Fields["depth"] });
        }
      }
    }
    // Interaction evidence only. Do not capture keys, tap locations or input.
    const inputEvents = ["pointerdown", "keydown", "wheel"] as const;
    function stopInput() {
      for (const name of inputEvents) window.removeEventListener(name, firstInput, true);
    }
    function firstInput(event: Event) {
      if (!event.isTrusted || document.hidden) return;
      stopInput();
      track("finder_interaction");
    }
    for (const name of inputEvents) window.addEventListener(name, firstInput, { capture: true, passive: true });
    const init = requestAnimationFrame(() => {
      setDiagnostic(path === "/" && location.search === "?test=delivery" ? "Check delivery" : "");
      track("$pageview");
      watch();
    });
    root.addEventListener("click", click, true);
    root.addEventListener("auxclick", click, true);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("visibilitychange", refresh);
    changes.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["inert"] });
    return () => {
      stopInput();
      cancelAnimationFrame(init);
      changes.disconnect();
      observer.disconnect();
      timers.forEach((_, el) => stop(el));
      root.removeEventListener("click", click, true);
      root.removeEventListener("auxclick", click, true);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path]);
  if (!diagnostic || path !== "/") return null;
  return (
    <button type="button" className="fixed bottom-4 left-4 z-50 rounded bg-black p-3 text-white"
      disabled={diagnostic !== "Check delivery"} onClick={async () => {
        setDiagnostic("Checking…");
        setDiagnostic(await checkDelivery().catch(() => "Delivery failed"));
      }}>{diagnostic}</button>
  );
}
