"use client";
import { track } from "@/lib/track";

import { useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, MessageSquarePlus, X } from "lucide-react";
import type { GapCheckIn } from "@/lib/checkins";
import type { Locale } from "@/lib/i18n";

interface CheckInDialogProps {
  clinicId: string;
  clinicName: string;
  initialCheckIns: GapCheckIn[];
  locale?: Locale;
}

export function CheckInDialog({ clinicId, clinicName, initialCheckIns, locale = "en" }: CheckInDialogProps) {
  const isZh = locale === "zh";
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [checkIns, setCheckIns] = useState<GapCheckIn[]>(initialCheckIns);
  const [outcome, setOutcome] = useState<"bulk_billed_0" | "gap_fee_charged">("bulk_billed_0");
  const [gapFeeAud, setGapFeeAud] = useState<string>("");
  const [patientType, setPatientType] = useState<"standard_adult" | "concession_pension" | "child_under_16">(
    "standard_adult",
  );
  const [speaksChinese, setSpeaksChinese] = useState(false);
  const [note, setNote] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const openModal = () => {
    track("feedback_opened");
    setErrorMessage(null);
    dialogRef.current?.showModal();
  };

  const closeModal = () => {
    dialogRef.current?.close();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicId,
          outcome,
          gapFeeAud: outcome === "gap_fee_charged" ? Number(gapFeeAud || 0) : 0,
          patientType,
          speaksMandarinOrCantonese: speaksChinese,
          note,
          website_hp: honeypot,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        track("feedback_failed");
        setErrorMessage(json.error || (isZh ? "提交失败，请重试。" : "Could not submit check-in."));
        setSubmitting(false);
        return;
      }
      if (json.checkin) {
        track("feedback_submitted");
        setCheckIns((prev) => [json.checkin, ...prev]);
      }
      setStatusMessage(
        isZh
          ? "感谢反馈！您的匿名 Gap Fee 实测打卡已实时更新。"
          : "Thanks! Your anonymous gap-fee check-in is now live.",
      );
      setNote("");
      setGapFeeAud("");
      setSpeaksChinese(false);
      setSubmitting(false);
      closeModal();
    } catch {
      track("feedback_failed");
      setErrorMessage(isZh ? "网络错误，保存失败。" : "Network error while saving check-in.");
      setSubmitting(false);
    }
  };

  const bulkCount = checkIns.filter((c) => c.outcome === "bulk_billed_0").length;
  const gapCount = checkIns.filter((c) => c.outcome === "gap_fee_charged").length;

  return (
    <section id="reports" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{isZh ? "患者费用反馈" : "What patients paid"}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {isZh
              ? "匿名分享您最近一次就诊的自付费用。以下为患者反馈，实际费用请向诊所确认。"
              : "Share what you paid anonymously. These are patient reports. Confirm the fee for your visit with the clinic."}
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>{isZh ? "匿名反馈费用" : "Report a fee"}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3.5">
          <div className="text-xs font-medium text-slate-500">
            {isZh ? "患者实测总数" : "Total Patient Check-Ins"}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{checkIns.length}</div>
        </div>
        <div className="rounded-xl bg-emerald-50 p-3.5">
          <div className="text-xs font-medium text-emerald-800">
            {isZh ? "确认 $0 全额免费" : "Confirmed $0 Bulk Billed"}
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">{bulkCount}</div>
        </div>
        <div className="rounded-xl bg-amber-50 p-3.5">
          <div className="text-xs font-medium text-amber-800">
            {isZh ? "报告收取 Gap 差价" : "Reported Gap Fee"}
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-900">{gapCount}</div>
        </div>
      </div>

      {checkIns.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-sm text-slate-600">
          {isZh
            ? "暂无费用反馈。您可以直接分享就诊体验，无需注册。"
            : "No fee reports yet. You can share your experience without creating an account."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {checkIns.slice(0, 10).map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-200 p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    item.outcome === "bulk_billed_0"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-900"
                  }`}
                >
                  {item.outcome === "bulk_billed_0" ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {isZh ? "实测全额免费 ($0 Gap)" : "Bulk Billed ($0 Gap)"}
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {isZh ? `实测自付 $${item.gapFeeAud} Gap` : `Paid $${item.gapFeeAud} Gap Fee`}
                    </>
                  )}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(item.createdAt).toLocaleDateString(isZh ? "zh-CN" : "en-AU", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="rounded bg-slate-100 px-2 py-0.5">
                  {item.patientType === "standard_adult"
                    ? isZh
                      ? "普通成年人"
                      : "Standard Adult"
                    : item.patientType === "concession_pension"
                      ? isZh
                        ? "优惠卡/养老金卡"
                        : "Concession / Pension Card"
                      : isZh
                        ? "16岁以下儿童"
                        : "Child under 16"}
                </span>
                {item.speaksMandarinOrCantonese && (
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-medium text-emerald-900">
                    {isZh ? "已确认有普通话/粤语中文医生" : "Mandarin / Cantonese confirmed (中文可用)"}
                  </span>
                )}
              </div>
              {item.note && <p className="mt-2 text-slate-700">{item.note}</p>}
            </li>
          ))}
        </ul>
      )}

      <dialog ref={dialogRef} aria-labelledby={titleId} {...({ closedby: "any" } as Record<string, string>)}>
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="text-lg font-bold text-slate-900">
                {isZh ? `核验诊所收费：${clinicName}` : `Verify Billing at ${clinicName}`}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {isZh
                  ? "无需登录。请勿填写姓名、联系方式或病情。"
                  : "No account needed. Leave out names, contact details and medical information."}
              </p>
            </div>
            <button
              type="button"
              onClick={closeModal}
              aria-label={isZh ? "关闭核验弹窗" : "Close verification dialog"}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <input
              type="text"
              name="website_hp"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              aria-hidden="true"
              className="visually-hidden"
              autoComplete="off"
            />

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-slate-900">
                {isZh ? "您此次就诊的实际收费情况？" : "What happened at your visit?"}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-300 p-3 has-[:checked]:border-emerald-600 has-[:checked]:bg-emerald-50">
                  <input
                    type="radio"
                    name="outcome"
                    value="bulk_billed_0"
                    checked={outcome === "bulk_billed_0"}
                    onChange={() => setOutcome("bulk_billed_0")}
                    className="h-4 w-4 accent-emerald-700"
                    autoFocus
                  />
                  <span className="text-sm font-medium text-slate-900">
                    {isZh ? "100% 全额免费 ($0)" : "100% Bulk Billed ($0)"}
                  </span>
                </label>
                <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-300 p-3 has-[:checked]:border-amber-600 has-[:checked]:bg-amber-50">
                  <input
                    type="radio"
                    name="outcome"
                    value="gap_fee_charged"
                    checked={outcome === "gap_fee_charged"}
                    onChange={() => setOutcome("gap_fee_charged")}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span className="text-sm font-medium text-slate-900">
                    {isZh ? "收取了自付 Gap Fee" : "Charged a Gap Fee"}
                  </span>
                </label>
              </div>
            </fieldset>

            {outcome === "gap_fee_charged" && (
              <div>
                <label htmlFor="gap-fee-input" className="block text-sm font-semibold text-slate-900">
                  {isZh ? "实际自付差价金额（澳元 AUD）" : "Out-of-pocket Gap Paid (AUD)"}
                </label>
                <input
                  id="gap-fee-input"
                  name="gapFeeAud"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{1,3}"
                  required
                  value={gapFeeAud}
                  onChange={(e) => setGapFeeAud(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  placeholder={isZh ? "例如：45" : "e.g. 45"}
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900"
                />
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-slate-900">
                {isZh ? "就诊人类型" : "Patient Category"}
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { value: "standard_adult", label: isZh ? "普通成年人" : "Standard Adult" },
                  { value: "concession_pension", label: isZh ? "优惠/养老卡" : "Concession / Pension" },
                  { value: "child_under_16", label: isZh ? "16岁以下儿童" : "Child Under 16" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm has-[:checked]:border-emerald-600 has-[:checked]:bg-emerald-50"
                  >
                    <input
                      type="radio"
                      name="patientType"
                      value={opt.value}
                      checked={patientType === opt.value}
                      onChange={() => setPatientType(opt.value as typeof patientType)}
                      className="h-4 w-4 accent-emerald-700"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={speaksChinese}
                onChange={(e) => setSpeaksChinese(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
              <span>
                {isZh
                  ? "该诊所有会讲普通话 / 粤语的中文医生"
                  : "Mandarin / Cantonese speaking doctor available (有中文医生)"}
              </span>
            </label>

            <div>
              <label htmlFor="checkin-note" className="block text-sm font-semibold text-slate-900">
                {isZh
                  ? "补充备注（如周末是否收费、是否收新病人）"
                  : "Optional Note (e.g. weekend fee, new patients accepted)"}
              </label>
              <textarea
                id="checkin-note"
                name="note"
                rows={2}
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isZh
                    ? "例如：工作日白天 Walk-in 全免费，前台会说中文。"
                    : "e.g. Walk-in bulk billed on weekday morning, friendly reception."
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={closeModal}
                className="min-h-12 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isZh ? "取消" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-12 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {submitting
                  ? isZh
                    ? "保存中..."
                    : "Saving..."
                  : isZh
                    ? "提交实测核验"
                    : "Submit Verification"}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </section>
  );
}
