"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { quotedGap } from "@/lib/fee-quote";
import { track } from "@/lib/track";

export function VisitQuote({ locale }: { locale: Locale }) {
  const zh = locale === "zh";
  const [fee, setFee] = useState("");
  const [rebate, setRebate] = useState("");
  const [visits, setVisits] = useState("");
  const [people, setPeople] = useState("");
  const interacted = useRef(false);
  const gap = quotedGap(fee, rebate);
  const t = (en: string, cn: string) => (zh ? cn : en);
  const complete = !!fee.trim() && !!rebate.trim();
  const annual =
    gap !== null && /^[1-9]\d{0,2}$/.test(visits) && /^[1-9]\d?$/.test(people)
      ? (Math.round(gap * 100) * Number(visits) * Number(people)) / 100
      : null;
  const currency = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
  return (
    <section
      className="quote-box"
      aria-labelledby="quote-title"
      onChangeCapture={() => {
        if (!interacted.current) {
          track("calculator_used");
          interacted.current = true;
        }
      }}
    >
      <h2 id="quote-title">{t("What would I pay?", "我需要自付多少？")}</h2>
      <p>
        {t(
          "Enter the fee and expected rebate your clinic quoted for the same service. The amounts stay on this page.",
          "填入诊所给出的同一项服务收费和预计报销额。输入的金额只在本页计算。",
        )}
      </p>
      <div className="quote-fields">
        <label>
          {t("Private fee ($)", "诊所收费 ($)")}
          <input
            value={fee}
            type="text"
            autoComplete="off"
            inputMode="decimal"
            maxLength={9}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
        <label>
          {t("Rebate ($)", "预计报销 ($)")}
          <input
            value={rebate}
            type="text"
            autoComplete="off"
            inputMode="decimal"
            maxLength={9}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setRebate(e.target.value)}
          />
        </label>
        <output aria-live="polite">
          {!complete ? (
            t("Enter both amounts", "请填写两项金额")
          ) : gap === null ? (
            t("Check both amounts. The rebate cannot exceed the fee.", "请核对金额，报销额不能高于收费。")
          ) : (
            <>
              {t("Estimated gap", "预计自付")}
              <strong>{currency.format(gap)}</strong>
            </>
          )}
        </output>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-emerald-900">
          {t("Estimate a year of similar visits", "估算家人一年同类就诊的自付费用")}
        </summary>
        <div className="quote-fields">
          <label>
            {t("Visits per person", "每人年就诊次数")}
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              value={visits}
              onChange={(event) => setVisits(event.target.value)}
            />
          </label>
          <label>
            {t("People", "人数")}
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={people}
              onChange={(event) => setPeople(event.target.value)}
            />
          </label>
          <output aria-live="polite">
            {annual === null ? (
              t("Add the quote, number of visits and people.", "请填写报价、次数和人数。")
            ) : (
              <>
                {t("Estimated annual gap", "预计全年自付")}
                <strong>{currency.format(annual)}</strong>
              </>
            )}
          </output>
        </div>
        <p>{t("This assumes the same fee and rebate for each visit.", "按每次就诊收费和报销额相同计算。")}</p>
      </details>
      <p>
        {t(
          "If your doctor bulk bills this service, there is no gap for it. Ask about any other services before you book.",
          "医生为本项服务全额结算时，你无需自付。其他服务是否收费请另行核对。",
        )}
      </p>
    </section>
  );
}
