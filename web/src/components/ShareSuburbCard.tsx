"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import type { ClinicWithDistance, SuburbSummary } from "@/lib/clinics";
import { SITE_URL, withLocale, localizeClinicBadge, type Locale } from "@/lib/i18n";

interface ShareSuburbCardProps {
  suburb: SuburbSummary;
  clinics: ClinicWithDistance[];
  dataDate: string;
  locale?: Locale;
}

export function ShareSuburbCard({ suburb, clinics, dataDate, locale = "en" }: ShareSuburbCardProps) {
  const isZh = locale === "zh";
  const [downloaded, setDownloaded] = useState(false);

  const handleDownload = async () => {
    const { default: makeQR } = await import("qrcode-generator");
    await document.fonts.ready;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const url =
      SITE_URL.replace(/\/$/, "") + withLocale(locale, "/" + suburb.stateSlug + "/" + suburb.suburbSlug);
    const green = "#0b5d47",
      ink = "#123731",
      muted = "#465e59";
    const font = getComputedStyle(document.body).fontFamily;
    const box = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    };
    const label = (
      value: string,
      x: number,
      y: number,
      size: number,
      color: string,
      weight = 600,
      width = 948,
    ) => {
      ctx.font = weight + " " + size + "px " + font;
      ctx.fillStyle = color;
      let line = value;
      if (ctx.measureText(line).width > width) {
        while (line && ctx.measureText(line + "…").width > width) line = line.slice(0, -1);
        line += "…";
      }
      ctx.fillText(line, x, y);
    };

    box(0, 0, 1080, 1350, "#fafaf5");
    box(0, 0, 1080, 14, green);
    label("TrueBulkBill AU", 66, 91, 33, green, 800);
    label(isZh ? "澳洲诊所指南" : "LOCAL CARE GUIDE", 702, 88, 24, muted);
    box(66, 120, 948, 2, "#cedeD4");
    label(suburb.suburb, 66, 216, 76, ink, 800);
    label(
      suburb.state + " " + suburb.postcode + "    /    " + (isZh ? "本区诊所统计" : "Clinics in this suburb"),
      68,
      270,
      29,
      muted,
    );
    const stats = [
      [suburb.gpCount, isZh ? "全额报销 GP" : "Bulk billing GPs"],
      [suburb.uccCount, isZh ? "紧急护理中心" : "Urgent care"],
      [suburb.mriCount + suburb.petCount, "MRI / PET"],
    ];
    stats.forEach(([count, title], i) => {
      const x = 66 + 322 * i;
      box(x, 309, 304, 138, "#e2f1e8", 20);
      label(String(count), x + 24, 381, 54, green, 800);
      label(String(title), x + 24, 421, 24, ink);
    });
    label(isZh ? "本区及周边诊所精选" : "Local and nearby clinics", 66, 515, 34, ink, 750);
    box(66, 547, 948, 566, "white", 24);
    clinics.slice(0, 6).forEach((c, i) => {
      const y = 590 + 92 * i;
      label(String(i + 1).padStart(2, "0"), 92, y, 23, green, 750);
      label(c.name, 148, y, 27, ink, 750, 842);
      label(localizeClinicBadge(c, locale) + "  ·  " + c.address, 148, y + 33, 21, muted, 500, 842);
      if (i < 5) box(96, y + 51, 883, 1, "#dbe7e1");
    });

    label(
      isZh ? "扫码查看完整名录和收费信息" : "Scan for the full directory and fees",
      66,
      1190,
      31,
      green,
      750,
      732,
    );
    label(url.replace(/^https?:\/\//, ""), 66, 1238, 24, ink, 600, 732);
    label("Dept of Health · Healthdirect  /  " + dataDate, 66, 1290, 22, muted, 500, 732);
    const qr = makeQR(0, "M");
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount(),
      step = Math.floor(206 / (n + 8)),
      x0 = 915 - Math.floor((n * step) / 2);
    box(812, 1129, 206, 206, "white");
    ctx.fillStyle = ink;
    for (let row = 0; row < n; row++)
      for (let col = 0; col < n; col++) {
        if (qr.isDark(row, col))
          ctx.fillRect(x0 + col * step, 1232 - Math.floor((n * step) / 2) + row * step, step, step);
      }

    const link = document.createElement("a");
    link.download = `bulk-billing-${suburb.suburbSlug}-${suburb.stateSlug}-${suburb.postcode}-${locale}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100"
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      <span role="status">
        {downloaded
          ? isZh
            ? "已开始下载"
            : "Download started"
          : isZh
            ? "下载诊所分享长图 (PNG)"
            : "Download clinic guide (PNG)"}
      </span>
    </button>
  );
}
