"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { quotedGap } from "@/lib/fee-quote";
import { track } from "@/lib/track";

export function VisitQuote({ locale }: { locale: Locale }) {
  const zh = locale === "zh";
  const [fee, setFee] = useState("90");
  const [rebate, setRebate] = useState("40");
  const interacted = useRef(false);
  const gap = quotedGap(fee, rebate);
  const t = (en: string, cn: string) => (zh ? cn : en);
  const example = fee === "90" && rebate === "40";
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
          "Example only. Replace both amounts with the clinic’s quote for one service.",
          "以下仅为示例，可换成诊所对同一项服务的两个报价。",
        )}
      </p>
      <div className="quote-fields">
        <label>
          {t("Private fee ($)", "诊所收费 ($)")}
          <input
            value={fee}
            type="text"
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
            inputMode="decimal"
            maxLength={9}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setRebate(e.target.value)}
          />
        </label>
        <output aria-live="polite">
          {gap === null ? (
            t("Check both amounts. The rebate cannot exceed the fee.", "请核对金额，报销额不能高于收费。")
          ) : (
            <>
              {example ? t("Example gap", "示例差额") : t("Your estimated gap", "预计自付")}{" "}
              <strong>
                {gap.toLocaleString("en-AU", {
                  style: "currency",
                  currency: "AUD",
                  minimumFractionDigits: gap % 1 ? 2 : 0,
                })}
              </strong>
            </>
          )}
        </output>
      </div>
      <p>
        {t(
          "You may pay the full fee up front. If the service is bulk billed, your cost for it is $0.",
          "私人收费可能要先付全款。同一项服务若按 Bulk Billing 结算，自付 $0。",
        )}
      </p>
    </section>
  );
}
