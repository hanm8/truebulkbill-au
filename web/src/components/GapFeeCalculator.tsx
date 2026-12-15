"use client";
import { track } from "@/lib/track";

import { useState } from "react";
import Link from "next/link";
import { Calculator, ArrowRight } from "lucide-react";
import { withLocale, type Locale } from "@/lib/i18n";

const MBS_ITEMS = [
  {
    code: "23",
    nameEn: "Standard GP Consultation (Level B, < 20 min)",
    nameZh: "普通 GP 问诊（Level B，20 分钟以内）",
    rebate: 43.9,
    typicalPrivateFee: 95,
    noteEn: "Most common GP visit. Medicare pays 100% of the MBS schedule fee when bulk billed.",
    noteZh: "最常见的普通家庭医生问诊。100% Bulk Billing 诊所由 Medicare 全额支付，$0 自付。",
  },
  {
    code: "36",
    nameEn: "Long GP Consultation (Level C, 20–39 min)",
    nameZh: "长时 GP 问诊（Level C，20–39 分钟）",
    rebate: 84.9,
    typicalPrivateFee: 155,
    noteEn: "Complex health issues, multiple concerns, or detailed care planning.",
    noteZh: "适用于多项症状、慢病管理或复杂健康咨询。",
  },
  {
    code: "44",
    nameEn: "Extended GP Consultation (Level D, 40+ min)",
    nameZh: "超长 GP 问诊（Level D，40 分钟以上）",
    rebate: 125.1,
    typicalPrivateFee: 215,
    noteEn: "Extended chronic disease management or comprehensive consultations.",
    noteZh: "适用于复杂慢病或全面综合诊疗。",
  },
  {
    code: "2715",
    nameEn: "GP Mental Health Treatment Plan (20–39 min)",
    nameZh: "GP 心理健康治疗计划（Mental Health Plan）",
    rebate: 103.7,
    typicalPrivateFee: 175,
    noteEn: "Unlocks up to 10 Medicare-subsidised psychology sessions per calendar year.",
    noteZh: "开具后每年可解锁最多 10 次 Medicare 补贴的心理咨询。",
  },
  {
    code: "80110",
    nameEn: "Registered Psychologist Session (50+ min)",
    nameZh: "注册心理咨询师单次诊疗（50 分钟以上）",
    rebate: 96.65,
    typicalPrivateFee: 215,
    noteEn: "With a GP Mental Health Treatment Plan referral (up to 10 visits/year).",
    noteZh: "需持 GP 开具的心理健康计划转诊单（每年最多报销 10 次）。",
  },
];

export function GapFeeCalculator({ locale = "en" }: { locale?: Locale }) {
  const isZh = locale === "zh";
  const [selectedCode, setSelectedCode] = useState("23");
  const [clinicFee, setClinicFee] = useState<string>("95");
  const [visitsPerYear, setVisitsPerYear] = useState<string>("6");
  const [familyMembers, setFamilyMembers] = useState<string>("2");

  const item = MBS_ITEMS.find((m) => m.code === selectedCode) || MBS_ITEMS[0];
  const feeNum = Math.max(0, Number(clinicFee) || 0);
  const visitsNum = Math.max(1, Math.min(50, Number(visitsPerYear) || 1));
  const famNum = Math.max(1, Math.min(10, Number(familyMembers) || 1));

  const outOfPocketPerVisit = Math.max(0, feeNum - item.rebate);
  const annualSavings = outOfPocketPerVisit * visitsNum * famNum;

  return (
    <div className="space-y-6" onChangeCapture={(e)=>{if(!e.currentTarget.dataset.used){e.currentTarget.dataset.used="1";track("calculator_used")}}}>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <Calculator className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wide">
              {isZh ? "交互式报销估算" : "Interactive Estimator"}
            </span>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="mbs-item" className="block text-sm font-semibold text-slate-900">
                {isZh ? "Medicare 问诊项目（MBS Item）" : "Medicare Service Type (MBS Item)"}
              </label>
              <select
                id="mbs-item"
                value={selectedCode}
                onChange={(e) => {
                  const next = MBS_ITEMS.find((m) => m.code === e.target.value);
                  setSelectedCode(e.target.value);
                  if (next) setClinicFee(String(next.typicalPrivateFee));
                }}
                className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              >
                {MBS_ITEMS.map((m) => (
                  <option key={m.code} value={m.code}>
                    {isZh
                      ? `Item ${m.code} — ${m.nameZh}（报销约 $${m.rebate.toFixed(2)}）`
                      : `Item ${m.code} — ${m.nameEn} (Rebate ~$${m.rebate.toFixed(2)})`}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                <strong className="block sm:hidden">{isZh ? item.nameZh : item.nameEn}</strong>
                {isZh ? item.noteZh : item.noteEn}
              </p>
            </div>

            <div>
              <label htmlFor="clinic-fee" className="block text-sm font-semibold text-slate-900">
                {isZh ? "私立/混合收费诊所标价（澳元 AUD）" : "Private / Mixed Clinic Fee Charged (AUD)"}
              </label>
              <input
                id="clinic-fee"
                type="text"
                inputMode="decimal"
                value={clinicFee}
                onChange={(e) => setClinicFee(e.target.value.replace(/[^\d.]/g, ""))}
                className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="visits-yr" className="block text-sm font-semibold text-slate-900">
                  {isZh ? "每人每年看病次数" : "Visits per person / year"}
                </label>
                <input
                  id="visits-yr"
                  type="text"
                  inputMode="numeric"
                  value={visitsPerYear}
                  onChange={(e) => setVisitsPerYear(e.target.value.replace(/\D/g, ""))}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="family-size" className="block text-sm font-semibold text-slate-900">
                  {isZh ? "家庭人数" : "Household members"}
                </label>
                <input
                  id="family-size"
                  type="text"
                  inputMode="numeric"
                  value={familyMembers}
                  onChange={(e) => setFamilyMembers(e.target.value.replace(/\D/g, ""))}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl bg-emerald-50 border border-emerald-200 p-5 sm:p-7 tabular-nums">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              {isZh ? "您的自付差价对比" : "Your Out-of-Pocket Comparison"}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-3">
                <div className="text-xs text-emerald-900">
                  {isZh ? "预估 Medicare 报销" : "Est. Medicare Rebate"}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-900">${item.rebate.toFixed(2)}</div>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <div className="text-xs text-slate-600">
                  {isZh ? "单次自付 Gap 差价" : "Your Gap Fee / Visit"}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  ${outOfPocketPerVisit.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                {isZh
                  ? "改去 100% Bulk Billing 诊所每年可省"
                  : "Annual Household Savings at a 100% Bulk Billing Clinic"}
              </div>
              <div aria-live="polite" className="mt-1.5 text-4xl font-extrabold text-emerald-800">
                ${annualSavings.toLocaleString("en-AU", { maximumFractionDigits: 0 })}{" "}
                {isZh ? "/ 年" : "/ year"}
              </div>
              <p className="mt-2 text-xs text-emerald-900/90">
                {isZh
                  ? `按 ${famNum} 口之家、每人每年看诊 ${visitsNum} 次计算，从 $${feeNum.toFixed(0)} 私立收费改去 0 元 BBPIP 诊所的年度节省。`
                  : `Based on ${visitsNum} visits × ${famNum} ${famNum === 1 ? "person" : "people"} switching from a $${feeNum.toFixed(0)} private fee to a $0 gap BBPIP bulk billing clinic.`}
              </p>
            </div>
          </div>

          <Link
            href={withLocale(locale, "/#finder")}
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"
          >
            <span>{isZh ? "立刻查找附近 100% 免费 GP" : "Find a 100% Bulk Billing GP Near Me"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          {isZh
            ? "2026 澳洲 Medicare Bulk Billing 必看省钱常识"
            : "Key Australian Medicare Bulk Billing Facts (2026)"}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            {isZh ? (
              <>
                <strong>BBPIP 全额报销激励新政（2025 年 11 月 1 日生效）：</strong>承诺对所有符合条件的
                Medicare 患者 100% 全额报销的 GP 诊所可获联邦政府 12.5% 季度补贴，并统一公示在官方 Bulk
                Billing Finder 名单中。
              </>
            ) : (
              <>
                <strong>Bulk Billing Practice Incentive Program (BBPIP, started 1 Nov 2025):</strong> GP
                clinics committing to bulk bill 100% of eligible Medicare consultations receive a 12.5%
                quarterly incentive loading and display the official Medicare Bulk Billing Practice badge.
              </>
            )}
          </li>
          <li>
            {isZh ? (
              <>
                <strong>联邦 Medicare 免费急诊诊所（UCC）：</strong>全澳 137
                家，扭伤、缝针、轻微烫伤、急性感染等非危及生命急症持 Medicare 卡 100%
                免费，无需去公立医院急诊苦等。
              </>
            ) : (
              <>
                <strong>Medicare Urgent Care Clinics (UCCs):</strong> 100% bulk billed nationwide for walk-in
                urgent non-life-threatening care (sprains, stitches, minor burns, infections).
              </>
            )}
          </li>
          <li>
            {isZh ? (
              <>
                <strong>儿童免费牙科补贴（CDBS）：</strong>符合条件的 0–17 岁儿童每连续两个日历年享有超过
                $1,100 澳元的 Medicare 基础牙科报销额度。
              </>
            ) : (
              <>
                <strong>Child Dental Benefits Schedule (CDBS):</strong> Eligible children aged 0–17 receive
                over $1,100 in Medicare-covered basic dental services over 2 consecutive calendar years.
              </>
            )}
          </li>
          <li>
            <em>
              {isZh
                ? "注：MBS 报销标准每年 7 月 1 日随通胀调整，精确费率以 "
                : "Note: MBS schedule rebates are indexed annually each July 1. Always verify exact current rebates at "}
              <a href="https://www.mbsonline.gov.au/" target="_blank" rel="noreferrer" className="underline">
                mbsonline.gov.au
              </a>
              {isZh ? " 官方为准。" : "."}
            </em>
          </li>
        </ul>
      </section>
    </div>
  );
}
