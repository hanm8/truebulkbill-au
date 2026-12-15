import Link from "next/link";
import { notFound } from "next/navigation";
import { DATASET_STATS } from "@/lib/clinics";
import { localizeStateName, withLocale, type Locale } from "@/lib/i18n";
import { CITY_RADIUS_KM, cityPath } from "@/lib/cities";
import { fmt, getCityData, type CityData } from "@/lib/seo-data";
import { hubPath } from "@/lib/seo-meta";
import { breadcrumbLd, clinicListLd, faqLd, ldGraph, type Faq } from "@/lib/jsonld";
import { ClinicCard } from "@/components/ClinicCard";
import { ClinicMap } from "@/components/ClinicMap";
import {
  Crumbs,
  ExploreLinks,
  FaqSection,
  HubHeader,
  IndependentNote,
  JsonLd,
  StatTiles,
} from "@/components/seo/SeoParts";

const NEAREST_LIMIT = 24;
const SUBURB_LIMIT = 24;

/** FAQs are built from real counts; a question is dropped when its count is zero. */
function buildCityFaqs(data: CityData, locale: Locale): Faq[] {
  const { city, counts } = data;
  const date = DATASET_STATS.dataDate;
  const R = CITY_RADIUS_KM;
  const faqs: Faq[] = [];
  if (locale === "zh") {
    const N = city.nameZh;
    if (counts.gpCount > 0)
      faqs.push({
        q: N + "有多少家 Bulk Billing 全额报销的家庭医生 (GP) 诊所？",
        a:
          "TrueBulkBill AU 收录了" + N + " CBD 周边 " + R + " 公里内 " + fmt(counts.gpCount) +
          " 家列入澳洲政府公开 Bulk Billing GP 名单的诊所（数据同步于 " + date +
          "）。Bulk Billing 仅适用于符合 Medicare 条件的服务，预约时请向前台确认。",
      });
    if (counts.uccCount > 0)
      faqs.push({
        q: N + "有 Medicare 紧急护理诊所 (UCC) 吗？",
        a:
          "有。" + N + " CBD 周边 " + R + " 公里内共有 " + fmt(counts.uccCount) +
          " 家 Medicare Urgent Care Clinic，持 Medicare 卡可全额报销，无需预约或转诊。如出现胸痛、呼吸困难等危及生命的情况，请直接拨打 000。",
      });
    if (counts.weekendCount > 0)
      faqs.push({
        q: N + "哪些 Bulk Billing 诊所周末营业？",
        a:
          "本名录收录的 " + fmt(counts.total) + " 家" + N + "诊所中，有 " + fmt(counts.weekendCount) +
          " 家在自己的网站上列出了周六或周日的营业时间。营业时间可能变动，出发前请先向诊所确认。",
      });
    if (counts.chineseCount > 0)
      faqs.push({
        q: N + "有说国语或粤语的 Bulk Billing GP 吗？",
        a:
          "本名录中有 " + fmt(counts.chineseCount) + " 家" + N +
          "诊所的网站注明提供国语或粤语服务。医生排班每天不同，预约时请说明需要中文医生。",
      });
    if (counts.mriCount > 0)
      faqs.push({
        q: "在" + N + "做 MRI 核磁共振可以 Bulk Billing 吗？",
        a:
          N + " CBD 周边 " + R + " 公里内有 " + fmt(counts.mriCount) +
          " 个 Medicare 认可的 MRI 网点。能否全额报销取决于转诊单和影像机构的收费，预约前请先问清自付费用。",
      });
    faqs.push({
      q: "TrueBulkBill AU 是政府网站吗？",
      a: "不是。TrueBulkBill AU 是独立的免费诊所名录，数据来自澳洲联邦卫生部与 Healthdirect 的公开数据集，与 Medicare、Services Australia 及澳洲政府均无隶属关系。",
    });
    return faqs;
  }
  const N = city.name;
  if (counts.gpCount > 0)
    faqs.push({
      q: "How many bulk billing GPs are there in " + N + "?",
      a:
        "TrueBulkBill AU lists " + fmt(counts.gpCount) + " GP " + (counts.gpCount === 1 ? "clinic" : "clinics") +
        " within " + R + " km of the " + N +
        " CBD that appear on the Australian Government's public bulk billing GP listing (data synced " + date +
        "). Bulk billing applies to eligible Medicare services, so confirm with reception when you book.",
    });
  if (counts.uccCount > 0)
    faqs.push({
      q: "Is there a Medicare Urgent Care Clinic in " + N + "?",
      a:
        "Yes. " + fmt(counts.uccCount) + " Medicare Urgent Care " + (counts.uccCount === 1 ? "Clinic is" : "Clinics are") +
        " within " + R + " km of the " + N +
        " CBD. They are bulk billed for Medicare card holders, take walk-ins and need no referral. For chest pain, breathing difficulties or any life-threatening emergency, call 000 instead.",
    });
  if (counts.weekendCount > 0)
    faqs.push({
      q: "Which bulk billing clinics in " + N + " open on weekends?",
      a:
        fmt(counts.weekendCount) + " of the " + fmt(counts.total) + " " + N +
        " clinics in this directory list Saturday or Sunday hours on their own websites. Hours change, so check with the clinic before you travel.",
    });
  if (counts.chineseCount > 0)
    faqs.push({
      q: "Are there Mandarin or Cantonese speaking bulk billing GPs in " + N + "?",
      a:
        fmt(counts.chineseCount) + " " + N + " clinic " + (counts.chineseCount === 1 ? "website" : "websites") +
        " in this directory " + (counts.chineseCount === 1 ? "lists" : "list") +
        " Mandarin or Cantonese. Ask for a Chinese-speaking doctor when you book, because rosters vary by day.",
    });
  if (counts.mriCount > 0)
    faqs.push({
      q: "Can I get a bulk billed MRI in " + N + "?",
      a:
        fmt(counts.mriCount) + " Medicare-eligible MRI " + (counts.mriCount === 1 ? "site is" : "sites are") +
        " within " + R + " km of the " + N +
        " CBD. Whether your scan is bulk billed depends on your referral and on the imaging provider's fees, so ask about out-of-pocket costs before booking.",
    });
  faqs.push({
    q: "Is TrueBulkBill AU a government website?",
    a: "No. TrueBulkBill AU is an independent free directory sourced from public Australian Department of Health & Healthdirect datasets. It is not affiliated with Medicare, Services Australia or the Australian Government.",
  });
  return faqs;
}

export function CityView({ citySlug, locale }: { citySlug: string; locale: Locale }) {
  const isZh = locale === "zh";
  const data = getCityData(citySlug);
  if (!data) notFound();

  const { city, counts, suburbs } = data;
  const N = isZh ? city.nameZh : city.name;
  const R = CITY_RADIUS_KM;
  const stateDisplay = localizeStateName(city.stateCode, city.stateName, locale);

  // The 24 closest clinics of any category (GP, UCC, MRI/PET, women's & mental health).
  const nearest = data.clinics.slice(0, NEAREST_LIMIT);
  const topSuburbs = suburbs.slice(0, SUBURB_LIMIT);
  const faqs = buildCityFaqs(data, locale);
  const crumbName = isZh ? N + " Bulk Billing GP" : "Bulk billing doctors in " + N;
  const listName = isZh ? "离" + N + " CBD 最近的诊所" : "Clinics closest to the " + N + " CBD";

  const jsonLd = ldGraph(
    breadcrumbLd(locale, [{ name: crumbName, path: cityPath(city.slug) }]),
    clinicListLd(locale, listName, nearest),
    faqLd(faqs)
  );

  const more: { href: string; title: string; sub: string }[] = [];
  if (counts.weekendCount > 0)
    more.push({
      href: hubPath("weekend") + "#" + city.stateSlug,
      title: isZh ? "周末营业的诊所" : "Open on weekends",
      sub: isZh
        ? N + "有 " + fmt(counts.weekendCount) + " 家诊所注明周末营业"
        : fmt(counts.weekendCount) + " " + N + " clinics list weekend hours",
    });
  if (counts.chineseCount > 0)
    more.push({
      href: hubPath("chinese") + "#" + city.stateSlug,
      title: isZh ? "国语 / 粤语 GP" : "Mandarin & Cantonese GPs",
      sub: isZh
        ? N + "有 " + fmt(counts.chineseCount) + " 家诊所注明提供中文服务"
        : fmt(counts.chineseCount) + " " + N + (counts.chineseCount === 1 ? " clinic lists" : " clinics list") + " Chinese-speaking doctors",
    });
  if (counts.uccCount > 0)
    more.push({
      href: hubPath("ucc") + "#" + city.stateSlug,
      title: isZh ? "Medicare 紧急护理诊所 (UCC)" : "Medicare Urgent Care Clinics",
      sub: isZh
        ? N + "有 " + fmt(counts.uccCount) + " 家，无需预约"
        : fmt(counts.uccCount) + " in " + N + ", walk-in and bulk billed",
    });
  if (counts.mriCount > 0)
    more.push({
      href: hubPath("mri") + "#" + city.stateSlug,
      title: isZh ? "Medicare MRI 核磁共振" : "Medicare-eligible MRI",
      sub: isZh
        ? N + "有 " + fmt(counts.mriCount) + " 个网点，预约前请确认自付费用"
        : fmt(counts.mriCount) + " " + N + (counts.mriCount === 1 ? " site" : " sites") + ", confirm the gap first",
    });
  more.push({
    href: hubPath("guide"),
    title: isZh ? "Bulk Billing 是什么？" : "What is bulk billing?",
    sub: isZh ? "中文指南：规则、新政与避免自付费用" : "Plain-English guide to the rules and gap fees",
  });
  more.push({
    href: "/" + city.stateSlug,
    title: isZh ? stateDisplay + "全部城区" : "All " + city.stateName + " suburbs",
    sub: isZh ? "按城区浏览" + stateDisplay + "的诊所" : "Browse clinics suburb by suburb",
  });

  return (
    <div className="space-y-8" lang={isZh ? "zh-Hans-AU" : "en-AU"}>
      <JsonLd data={jsonLd} />
      <Crumbs locale={locale} trail={[{ name: crumbName, path: cityPath(city.slug) }]} />

      <HubHeader
        locale={locale}
        pill={
          city.stateCode +
          " · " +
          (isZh
            ? "数据源自澳洲卫生部公开名录（" + DATASET_STATS.dataDate + "）"
            : "Sourced from Dept of Health Public Data (" + DATASET_STATS.dataDate + ")")
        }
        title={
          isZh
            ? N + " (" + city.name + ") Bulk Billing 免费家庭医生 (GP) 与诊所"
            : "Bulk billing doctors and GPs in " + N
        }
        image="/images/hero-au-clinic.jpg"
        imageAlt={isZh ? N + "的澳洲社区诊所" : "Australian medical clinic serving " + N}
      >
        <p className="mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
          {isZh ? (
            <>
              本页收录{N} CBD 周边 {R} 公里内的 <strong>{fmt(counts.total)}</strong> 家诊所：{" "}
              <strong>{fmt(counts.gpCount)}</strong> 家列入公开 Bulk Billing 名单的 GP 诊所、
              {fmt(counts.uccCount)} 家 Medicare 紧急护理诊所 (UCC)，以及 {fmt(counts.mriCount)} 个 Medicare 认可的
              MRI 网点，分布在 {fmt(suburbs.length)} 个城区。
            </>
          ) : (
            <>
              This page covers <strong>{fmt(counts.total)}</strong> clinics within {R} km of the {N} CBD:{" "}
              <strong>{fmt(counts.gpCount)}</strong> GP {counts.gpCount === 1 ? "clinic" : "clinics"} listed as fully
              bulk billing, {fmt(counts.uccCount)} Medicare Urgent Care{" "}
              {counts.uccCount === 1 ? "Clinic" : "Clinics"} and {fmt(counts.mriCount)} Medicare-eligible MRI{" "}
              {counts.mriCount === 1 ? "site" : "sites"}, across {fmt(suburbs.length)} suburbs.
            </>
          )}
        </p>
        <StatTiles
          tiles={[
            { value: counts.gpCount, label: isZh ? "Bulk Billing GP 诊所" : "Bulk billing GPs", tone: "emerald" },
            { value: counts.uccCount, label: isZh ? "紧急护理诊所 (UCC)" : "Urgent Care Clinics", tone: "sky" },
            { value: counts.mriCount, label: isZh ? "Medicare MRI 网点" : "Medicare MRI sites", tone: "violet" },
            { value: counts.weekendCount, label: isZh ? "周末营业" : "Open weekends", tone: "sky" },
            { value: counts.chineseCount, label: isZh ? "国语 / 粤语服务" : "Mandarin / Cantonese", tone: "emerald" },
            { value: counts.onlineBookingCount, label: isZh ? "可在线预约" : "Online booking", tone: "slate" },
          ]}
        />
      </HubHeader>

      <section aria-labelledby="city-map-heading">
        <h2 id="city-map-heading" className="section-title font-bold text-slate-900">
          {isZh ? "地图：" + N + " 25 公里内全部诊所" : "Map: all clinics within 25 km of " + N}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {isZh
            ? "地图展示" + N + " CBD 周边 " + R + " 公里内全部 " + fmt(counts.total) + " 家诊所，点击数字簇可放大查看。"
            : "The map shows all " + fmt(counts.total) + " clinics within " + R + " km of the " + N + " CBD. Click any numbered cluster to zoom in."}
        </p>
        <div className="mt-4">
          <ClinicMap
            clinics={data.clinics.map((c) => ({
              id: c.id,
              slug: c.slug,
              name: c.name,
              category: c.category,
              categoryLabel: c.categoryLabel,
              categorySlug: c.categorySlug,
              billingStatus: c.billingStatus,
              billingBadge: c.billingBadge,
              address: c.address,
              suburb: c.suburb,
              state: c.state,
              postcode: c.postcode,
              phone: c.phone,
              lat: c.lat,
              lng: c.lng,
            }))}
            centerLat={city.lat}
            centerLng={city.lng}
            heightClass="h-[400px]"
            locale={locale}
          />
        </div>
      </section>

      <section aria-labelledby="city-nearest-heading">
        <h2 id="city-nearest-heading" className="section-title font-bold text-slate-900">
          {isZh
            ? "离" + N + " CBD 最近的 " + nearest.length + " 家诊所"
            : "The " + nearest.length + " clinics closest to the " + N + " CBD"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {isZh
            ? "按与 CBD 的直线距离排序，包括 GP、紧急护理诊所与 Medicare 影像网点。Bulk Billing 仅适用于符合 Medicare 条件的服务；MRI/PET 能否全额报销取决于转诊与机构收费，预约时请向诊所确认。"
            : "Sorted by straight-line distance from the CBD, including GPs, urgent care clinics and Medicare imaging sites. Bulk billing applies to eligible Medicare services; for MRI and PET it depends on your referral and the provider, so confirm when you book."}
        </p>
        <div className="mt-4 grid gap-3.5">
          {nearest.map((c) => (
            <ClinicCard key={c.id} clinic={c} locale={locale} />
          ))}
        </div>
      </section>

      <section aria-labelledby="city-suburbs-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="city-suburbs-heading" className="section-title font-bold text-slate-900">
            {isZh
              ? N + "诊所最多的 " + topSuburbs.length + " 个城区"
              : "Top " + topSuburbs.length + " " + N + " suburbs by number of clinics"}
          </h2>
          <Link
            href={withLocale(locale, "/" + city.stateSlug)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            {isZh ? "浏览" + stateDisplay + "全部城区 →" : "Browse all " + city.stateName + " suburbs →"}
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {topSuburbs.map((sub) => (
            <Link
              key={sub.stateSlug + "-" + sub.suburbSlug}
              href={withLocale(locale, "/" + sub.stateSlug + "/" + sub.suburbSlug)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <div className="font-bold text-slate-900">{sub.suburb}</div>
              <div className="mt-0.5 text-slate-500">
                {sub.postcode} ·{" "}
                {isZh
                  ? sub.totalClinics + " 家诊所"
                  : sub.totalClinics + (sub.totalClinics === 1 ? " clinic" : " clinics")}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="city-more-heading">
        <h2 id="city-more-heading" className="section-title font-bold text-slate-900">
          {isZh ? "在" + N + "按需求找诊所" : "More ways to find care in " + N}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {more.map((m) => (
            <Link
              key={m.href}
              href={withLocale(locale, m.href)}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-400 hover:shadow-md"
            >
              <div className="text-sm font-bold text-slate-900">{m.title}</div>
              <div className="mt-0.5 text-xs text-slate-500">{m.sub}</div>
            </Link>
          ))}
        </div>
      </section>

      <FaqSection locale={locale} faqs={faqs} />
      <IndependentNote locale={locale} />
      <ExploreLinks locale={locale} skipCity={city.slug} />
    </div>
  );
}
