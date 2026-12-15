import Link from "next/link";
import { billingGroup, currentGP } from "@/lib/gp-fees";
import { ClinicConfirmation } from "./ClinicConfirmation";
import {
  MapPin,
  Phone,
  Globe,
  Stethoscope,
  Star,
  Info,
  Navigation,
  CalendarCheck,
  Languages,
  Clock,
  UserPlus,
  ReceiptText,
} from "lucide-react";
import type { ClinicWithDistance } from "@/lib/clinics";
import { localizeClinicBadge, withLocale, type Locale } from "@/lib/i18n";

export function ClinicCard({ clinic, locale = "en" }: { clinic: ClinicWithDistance; locale?: Locale }) {
  const c = currentGP(clinic);
  const t = (en: string, zh: string) => (locale === "zh" ? zh : en);
  const href = withLocale(locale, "/clinic/" + c.slug);
  const tel = "tel:" + c.phone?.replace(/[^+\d]/g, "");
  const map = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(c.name + " " + c.address);
  const gp = c.category === "gp" && c.billingStatus === "100_percent_bulk_billing";
  const urgent = c.category === "urgent-care";
  const scan = c.category === "mri-imaging" ? "MRI" : c.category === "pet-imaging" ? "PET" : "";
  const gpStatus = c.category === "gp" ? billingGroup(c.gpEvidence) : null;
  const evidence = c.gpEvidence;
  const approved = evidence?.confirmation;
  const fromPractice = approved && ((locale === "zh" && approved.summaryZh) || approved.summary);
  const note =
    fromPractice ||
    (approved
      ? gpStatus === "private"
        ? t("Ask about the full fee and Medicare rebate.", "请核对问诊总费和 Medicare 报销金额。")
        : t("Check costs for other services.", "其他服务请确认费用。")
      : evidence?.policy?.[locale] ||
        (gpStatus === "review"
          ? t(
              "Fees vary or the policy is unclear. Ask reception before booking.",
              "收费资料不明确，请在预约前联系诊所。",
            )
          : gpStatus === "conditional"
            ? t("Ask which patients, doctors and times qualify.", "请核对适用人群、医生和时段。")
            : gpStatus === "private"
              ? t("Ask about the consultation fee and rebate.", "请确认问诊总费和报销金额。")
              : t(
                  "For eligible Medicare GP visits. Check any extras.",
                  "适用于符合条件的 Medicare GP 问诊，请核对额外费用。",
                )));
  const source = !evidence
    ? ""
    : evidence.state === "consistent"
      ? t("Government + clinic website", "政府与诊所官网一致")
      : evidence.government
        ? evidence.feeUrl
          ? t("Government and clinic sources", "政府和诊所资料")
          : t("Government finder", "政府名录")
        : t("Clinic website", "诊所官网");
  const Icon = gp ? Stethoscope : urgent ? Star : Info;
  const label =
    gpStatus === "general"
      ? t("Bulk billing listed", "全额结算")
      : urgent
        ? t("Free Medicare urgent care", "Medicare 免费紧急护理")
        : scan
          ? "Medicare " + scan + t(" · Confirm gap", " · 请确认自付费用")
          : localizeClinicBadge(c, locale);
  const languages = c.languages
    ?.filter((l) => ["Chinese", "Mandarin", "Cantonese"].includes(l))
    .map((l) => t(l, l === "Mandarin" ? "普通话" : l === "Cantonese" ? "粤语" : "中文"))
    .join(" / ");
  return (
    <article className="clinic-grid-container">
      <div className="clinic-card-body">
        <div>
          <div className="badges">
            <span
              className={
                gpStatus === "general" ? "gp" : gpStatus === "review" ? "uncertain" : urgent ? "urgent" : "confirm"
              }
            >
              <Icon size={16} aria-hidden />
              {label}
            </span>
            {c.distanceKm != null && (
              <span>
                <Navigation size={13} aria-hidden />
                {c.distanceKm === 0 ? "< 0.1" : c.distanceKm} {t("km", "公里")}
              </span>
            )}
            <ClinicConfirmation clinic={c} locale={locale} />
          </div>
          <h3>
            <Link href={href}>{c.name}</Link>
          </h3>
          <p>
            <MapPin size={16} aria-hidden />
            {c.address}
          </p>
          <div className="traits">
            {c.speaksChinese && (
              <span>
                <Languages />
                {languages || t("Chinese", "中文服务")}
              </span>
            )}
            {(c.openWeekends || c.open7Days || c.openSaturday || c.openSunday) && (
              <span>
                <Clock />
                {c.open7Days
                  ? t("Open 7 days", "每天营业")
                  : c.openSaturday && !c.openSunday
                    ? t("Open Saturday", "周六营业")
                    : c.openSunday && !c.openSaturday
                      ? t("Open Sunday", "周日营业")
                      : t("Open weekends", "周末营业")}
              </span>
            )}
            {c.acceptingNewPatients === true && (
              <span>
                <UserPlus />
                {t("Accepting new patients", "接收新患者")}
              </span>
            )}
          </div>
          {gpStatus ? (
            <div className="card-policy">
              <span>{note}</span>
              {approved?.newPatients === "no" && <strong>{t("Existing patients only", "仅接收现有患者")}</strong>}
              {!approved && source && (
                <small>
                  {source}
                  {evidence?.checkedAt && " · " + evidence.checkedAt}
                </small>
              )}
            </div>
          ) : (
            <small>
              {t("Dept of Health · ", "澳洲卫生部 · ") +
                (urgent
                  ? t("Medicare Urgent Care Clinic", "紧急护理中心")
                  : t("Check eligibility with the clinic", "请向诊所确认资格"))}
            </small>
          )}
        </div>
        <div className="actions">
          {c.bookingUrl ? (
            <a data-action="book" href={c.bookingUrl} className="primary" target="_blank" rel="noreferrer">
              <CalendarCheck />
              {c.bookingProvider
                ? t("Book via " + c.bookingProvider, "在线预约 (" + c.bookingProvider + ")")
                : t("Book online", "在线预约")}
            </a>
          ) : c.phone ? (
            <a className="primary" data-action="call" href={tel}>
              <Phone />
              {t("Call ", "致电 ")}
              {c.phone}
            </a>
          ) : c.website ? (
            <a data-action="website" href={c.website} className="primary" target="_blank" rel="noreferrer">
              <Globe />
              {t("Clinic website", "诊所官网")}
            </a>
          ) : (
            <Link className="primary" href={href}>
              {t("View details", "查看详情")}
            </Link>
          )}
          <div>
            {c.bookingUrl && c.phone && (
              <a data-action="call" href={tel} title={c.phone}>
                <Phone />
                {t("Call", "电话")}
              </a>
            )}
            {c.website && (c.phone || c.bookingUrl) && (
              <a data-action="website" href={c.website} target="_blank" rel="noreferrer">
                <Globe />
                {t("Website", "官网")}
              </a>
            )}
            <Link data-action="fees" href={href + "#fees"}>
              <ReceiptText />
              {t("Fees", "费用说明")}
            </Link>
            <a data-action="directions" href={map} target="_blank" rel="noreferrer">
              <Navigation />
              {t("Map", "导航")}
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
