import Link from "next/link";
import { billingGroup, currentGP, openOn } from "@/lib/gp-fees";
import { formatClinicDistance } from "@/lib/clinic-distance";
import { GPVisitRules } from "./GPVisitRules";
import { ClinicConfirmation } from "./ClinicConfirmation";
import {
  MapPin,
  Phone,
  Globe,
  CircleCheck,
  CircleHelp,
  Users,
  CircleAlert,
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
  const distance = c.distanceKm;
  const urgent = c.category === "urgent-care";
  const scan = c.category === "mri-imaging" ? "MRI" : c.category === "pet-imaging" ? "PET" : "";
  const gpStatus = c.category === "gp" ? billingGroup(c.gpEvidence) : null;
  const callFirst = gpStatus === "review" && !!c.phone;
  const evidence = c.gpEvidence;
  const approved = evidence?.confirmation;
  const saturday = openOn(c, "sat");
  const sunday = openOn(c, "sun");
  const source = !evidence
    ? ""
    : evidence.state === "consistent"
      ? t("Government + clinic website", "政府与诊所官网一致")
      : evidence.government
        ? evidence.feeUrl
          ? t("Government and clinic sources", "政府和诊所资料")
          : t("Government finder", "政府名录")
        : t("Clinic website", "诊所官网");
  const Icon =
    gpStatus === "general"
      ? CircleCheck
      : gpStatus === "conditional"
        ? Users
        : gpStatus === "review"
          ? CircleHelp
          : gpStatus === "private"
            ? CircleAlert
            : urgent
              ? Star
              : Info;
  const label = gpStatus
    ? localizeClinicBadge(c, locale)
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
                gpStatus === "general"
                  ? "gp"
                  : gpStatus === "review"
                    ? "uncertain"
                    : gpStatus === "private"
                      ? "has-fee"
                      : urgent
                        ? "urgent"
                        : "confirm"
              }
            >
              <Icon size={16} aria-hidden />
              {label}
            </span>
            {distance != null && (
              <span>
                <Navigation size={13} aria-hidden />
                {formatClinicDistance(distance, locale)}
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
            {(!evidence?.appointment || gpStatus === "general") &&
              (saturday || sunday || (c.openWeekends && !evidence?.hours)) && (
                <span>
                  <Clock />
                  {saturday && sunday
                    ? t("Sat & Sun", "周六、周日营业")
                    : saturday
                      ? t("Open Saturday", "周六营业")
                      : sunday
                        ? t("Open Sunday", "周日营业")
                        : t("Weekend hours listed", "周末营业")}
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
              <GPVisitRules evidence={evidence} locale={locale} />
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
          {c.bookingUrl && !callFirst ? (
            <a data-action="book" href={c.bookingUrl} className="primary" target="_blank" rel="noreferrer">
              <CalendarCheck />
              {c.bookingProvider
                ? t("Book via " + c.bookingProvider, "在线预约 (" + c.bookingProvider + ")")
                : t("Book online", "在线预约")}
            </a>
          ) : c.phone ? (
            <a className="primary" data-action="call" href={tel}>
              <Phone />
              {callFirst ? t("Call to check ", "致电确认 ") : t("Call ", "致电 ")}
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
            {callFirst && c.bookingUrl && (
              <a data-action="book" href={c.bookingUrl} target="_blank" rel="noreferrer">
                <CalendarCheck />
                {t("Book", "预约")}
              </a>
            )}
            {!callFirst && c.bookingUrl && c.phone && (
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
              {gpStatus ? t("Conditions", "适用条件") : t("Fees", "费用说明")}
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
