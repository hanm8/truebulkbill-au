"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ChevronDown, HeartPulse } from "lucide-react";
import { LanguageToggle } from "./LanguageToggle";
import { STATE_META } from "@/lib/states";
import { localizeStateName, withLocale } from "@/lib/i18n";

export function SiteHeader() {
  const path = usePathname() || "/";
  const zh = path === "/zh" || path.startsWith("/zh/");
  const locale = zh ? "zh" : "en";
  const route = zh ? path.slice(3) || "/" : path;
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    document.documentElement.lang = zh ? "zh-Hans-AU" : "en-AU";
    const close = (event: Event) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [zh]);

  if (route === "/practice") {
    return (
      <header className="mast">
        <div className="shell">
          <a className="brand" href="/"><HeartPulse aria-hidden />TrueBulkBill<span>AU</span></a>
          <span className="text-xs font-semibold text-emerald-900">Clinic portal</span>
        </div>
      </header>
    );
  }

  return (
    <header className="mast" lang={zh ? "zh-Hans-AU" : "en-AU"}>
      <a href="#main" className="skip">
        {zh ? "跳到主要内容" : "Skip to content"}
      </a>
      <div className="shell">
        <Link href={withLocale(locale, "/")} className="brand">
          <HeartPulse aria-hidden />
          TrueBulkBill<span>AU</span>
        </Link>
        <nav aria-label={zh ? "主导航" : "Main"}>
          <Link href={withLocale(locale, "/")} aria-current={route === "/" ? "page" : undefined}>
            {zh ? "查找诊所" : "Find care"}
          </Link>
          <details
            key={path}
            ref={menu}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.currentTarget.open = false;
                e.currentTarget.querySelector("summary")?.focus();
              }
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
            }}
          >
            <summary className={STATE_META[route.split("/")[1]] ? "current" : ""}>
              {zh ? "按州浏览" : "Browse states"} <ChevronDown size={15} aria-hidden />
            </summary>
            <div>
              {Object.values(STATE_META).map((s) => (
                <Link
                  key={s.slug}
                  href={withLocale(locale, "/" + s.slug)}
                  onClick={() => {
                    if (menu.current) menu.current.open = false;
                  }}
                >
                  {localizeStateName(s.code, s.name, locale)}
                </Link>
              ))}
            </div>
          </details>
          <Link
            href={withLocale(locale, "/guides/who-is-eligible-for-bulk-billing")}
            aria-current={route.endsWith("/who-is-eligible-for-bulk-billing") ? "page" : undefined}
          >
            {zh ? "免自付条件" : "Eligibility"}
          </Link>
          <Link
            href={withLocale(locale, "/guides/what-is-bulk-billing-australia")}
            aria-current={route.endsWith("/what-is-bulk-billing-australia") ? "page" : undefined}
          >
            {zh ? "报销攻略" : "Guide"}
          </Link>
        </nav>
        <LanguageToggle />
      </div>
    </header>
  );
}
