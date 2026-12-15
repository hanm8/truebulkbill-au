"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function LanguageToggle() {
  const path = usePathname() || "/";
  const zh = /^\/zh(?:\/|$)/.test(path);
  const base = zh ? path.slice(3) || "/" : path;
  return (
    <div className="languages" role="group" aria-label={zh ? "切换语言" : "Language"}>
      <Link
        href={base}
        hrefLang="en-AU"
        lang="en"
        aria-label="EN — English"
        aria-current={!zh ? "page" : undefined}
      >
        EN
      </Link>
      <Link
        href={base === "/" ? "/zh" : "/zh" + base}
        hrefLang="zh-Hans-AU"
        lang="zh-Hans"
        aria-current={zh ? "page" : undefined}
      >
        中文
      </Link>
    </div>
  );
}
