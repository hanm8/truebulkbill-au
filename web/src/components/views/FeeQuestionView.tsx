import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FeeExample } from "@/components/FeeExample";
import { NearMeFinder } from "@/components/NearMeFinder";
import { VisitQuote } from "@/components/VisitQuote";
import { Crumbs, JsonLd } from "@/components/seo/SeoParts";
import { localFeePages, localGPPath, questions, questionSlugs, type QuestionSlug } from "@/lib/fee-questions";
import { SITE_URL, withLocale, type Locale } from "@/lib/i18n";

const generalGuide = "/guides/what-is-bulk-billing-australia";

export function FeeLinks({ locale, skip, areas = true }: { locale: Locale; skip?: QuestionSlug; areas?: boolean }) {
  const zh = locale === "zh";
  return (
    <nav className="fee-links" aria-label={zh ? "GP 问诊费用与附近诊所" : "GP fee questions and nearby clinics"}>
      <h2>{zh ? "预约前，先查问诊费用" : "Check GP costs before you book"}</h2>
      <div>
        {questionSlugs
          .filter((key) => key !== skip)
          .map((key) => (
            <Link key={key} href={withLocale(locale, "/guides/" + key)}>
              {questions[key][locale].title}
              <ArrowRight size={17} aria-hidden />
            </Link>
          ))}
        {skip && (
          <Link href={withLocale(locale, generalGuide)}>
            {zh ? "澳洲 Bulk Billing 指南" : "How bulk billing works"}
            <ArrowRight size={17} aria-hidden />
          </Link>
        )}
      </div>
      {areas && (
        <p>
          {zh ? "墨尔本 GP 收费查询" : "Compare GP fees in Melbourne"}
          {Object.entries(localFeePages).map(([slug, area]) => (
            <Link key={slug} href={withLocale(locale, localGPPath(slug))}>
              {area.name}
            </Link>
          ))}
        </p>
      )}
    </nav>
  );
}

function FeeSources({ locale }: { locale: Locale }) {
  const zh = locale === "zh";
  return (
    <footer className="fee-sources">
      <h2>{zh ? "官方资料" : "Official sources"}</h2>
      <a href="https://www.servicesaustralia.gov.au/bulk-billing">
        {zh ? "Services Australia 全额结算规则" : "Services Australia · Bulk billing"}
      </a>
      <a href="https://www.health.gov.au/bulk-billing">
        {zh ? "澳洲卫生部 GP 全额结算名录" : "Department of Health · GP bulk billing finder"}
      </a>
      <a href="https://www.health.gov.au/topics/private-health-insurance/what-private-health-insurance-covers/out-of-pocket-costs">
        {zh ? "澳洲卫生部 自付费用说明" : "Department of Health · Out-of-pocket costs"}
      </a>
    </footer>
  );
}

export function FeeQuestionView({ slug, locale }: { slug: QuestionSlug; locale: Locale }) {
  const zh = locale === "zh",
    t = (en: string, cn: string) => (zh ? cn : en);
  const q = questions[slug],
    { title, answer } = q[locale];
  const eligibility = q.kind === "eligibility";
  const path = "/guides/" + slug;
  const name = eligibility ? t("Eligibility", "全额结算条件") : t("Mixed billing", "混合收费");
  return (
    <div className="fee-page" lang={zh ? "zh-Hans-AU" : "en-AU"}>
      <Crumbs
        locale={locale}
        trail={[
          { name: t("GP fees", "家庭医生收费"), path: generalGuide },
          { name, path },
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description: answer,
          url: SITE_URL + withLocale(locale, path),
          inLanguage: zh ? "zh-Hans-AU" : "en-AU",
        }}
      />
      <header className="fee-head">
        <h1>{title}</h1>
        <p>{answer}</p>
        {!eligibility && (
          <a className="find-jump" href="#finder">
            {t("Find nearby GPs", "查找附近 GP")} ↓
          </a>
        )}
      </header>
      {!eligibility && <VisitQuote locale={locale} />}
      <NearMeFinder locale={locale} context={q.kind} />
      {eligibility && <FeeExample example="ages" locale={locale} />}
      <section className="fee-explainer">
        <div>
          <h2>
            {eligibility
              ? t("Does my situation qualify?", "我的情况可以全额结算吗？")
              : t("Why can two visits cost different amounts?", "为什么同一家诊所两次收费不同？")}
          </h2>
          {eligibility ? (
            <dl>
              <dt>{t("Adult with Medicare", "持 Medicare 卡的成人")}</dt>
              <dd>
                {t(
                  "Choose “Any patient”, then “Bulk billing” after searching. This shows general listings. Check that the doctor and service you want are included.",
                  "选择“不限人群”，搜索后点“全额结算”。请向诊所确认所选医生和服务是否包括在内。",
                )}
              </dd>
              <dt>{t("Children and teenagers", "儿童和青少年")}</dt>
              <dd>
                {t(
                  "“Under 16” stops at the 16th birthday. “16 and under” includes age 16. Choose the matching age band above, then check any time limits.",
                  "“未满 16 岁”不含 16 岁生日当天，“16 岁及以下”则包括整个 16 岁。选好年龄段后，还要核对时段限制。",
                )}
              </dd>
              <dt>{t("Pensioner or Health Care Card", "养老金优惠卡或 Health Care Card")}</dt>
              <dd>
                {t(
                  "Select the exact card. A clinic may accept one but not the other. Bring the current card and check whether your chosen GP participates.",
                  "请选择具体卡种。有些诊所只接受其中一种，请带有效卡片并核对医生是否参与。",
                )}
              </dd>
              <dt>{t("No Medicare cover", "没有 Medicare 资格")}</dt>
              <dd>
                {t(
                  "The Medicare listings can’t establish your cost. Ask reception for the full private fee and check any separate cover with your insurer.",
                  "Medicare 名录无法确定你的费用。请向诊所索取私人收费报价，另向保险公司核实保障。",
                )}
              </dd>
            </dl>
          ) : (
            <dl>
              <dt>{t("Same clinic, different patient", "同一诊所，不同患者")}</dt>
              <dd>
                {t(
                  "A mixed billing clinic may bulk bill a child but charge a parent. Ask for each person’s fee if you’re booking together.",
                  "混合收费诊所可能为孩子全额结算，却向家长收取私人费用。一起预约时要分别询价。",
                )}
              </dd>
              <dt>{t("Same patient, different appointment", "同一患者，不同预约")}</dt>
              <dd>
                {t(
                  "A weekday appointment with one GP may qualify when a weekend appointment with another GP does not. Check the doctor, time and type of consultation.",
                  "有的诊所只限指定医生或工作日。换到周末或换医生时请重新核对。",
                )}
              </dd>
              <dt>{t("One visit, multiple services", "一次就诊，多项服务")}</dt>
              <dd>
                {t(
                  "A bulk billed GP consultation may be accompanied by a separately charged service. Ask for each item and the total before agreeing.",
                  "一次就诊中，普通问诊可以全额结算，其他服务却可能另行收费。请先确认各项费用和总额。",
                )}
              </dd>
            </dl>
          )}
        </div>
        <aside>
          <h2>{t("What to ask reception", "给前台打电话时可以这样问")}</h2>
          <blockquote lang="en-AU">
            {eligibility
              ? "“Will this doctor bulk bill my appointment at that time? Do I need to bring a particular card?”"
              : "“How much do I pay on the day? How much can I get back from Medicare, and are there any extra fees?”"}
          </blockquote>
          {zh && (
            <p>
              {eligibility
                ? "这位医生在这个时段能为我全额结算吗？需要带哪种卡？"
                : "当天要先付多少钱？Medicare 预计退多少？还有其他费用吗？"}
            </p>
          )}
          <p>
            {eligibility
              ? t(
                  "The finder combines general listings with explicit patient rules where we have them. It cannot confirm your personal eligibility.",
                  "搜索会同时列出普通全额结算及明确符合所选条件的记录。最终请向诊所核实。",
                )
              : t(
                  "A mixed practice may appear under “Conditional” if we know its rules, or “Check first” if its fees are unclear.",
                  "已知条件的诊所会出现在“有条件”下，收费信息不清的则列在“待确认”下。",
                )}
          </p>
          <a href="#finder">{t("Find a nearby GP", "查找附近 GP")} ↑</a>
        </aside>
      </section>
      <FeeLinks locale={locale} skip={slug} />
      <FeeSources locale={locale} />
    </div>
  );
}
