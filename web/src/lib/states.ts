export const STATE_META: Record<
  string,
  { code: string; slug: string; name: string; capital: string; lat: number; lng: number }
> = {
  vic: { code: "VIC", slug: "vic", name: "Victoria", capital: "Melbourne", lat: -37.8136, lng: 144.9631 },
  nsw: { code: "NSW", slug: "nsw", name: "New South Wales", capital: "Sydney", lat: -33.8688, lng: 151.2093 },
  qld: { code: "QLD", slug: "qld", name: "Queensland", capital: "Brisbane", lat: -27.4698, lng: 153.0251 },
  wa: { code: "WA", slug: "wa", name: "Western Australia", capital: "Perth", lat: -31.9505, lng: 115.8605 },
  sa: { code: "SA", slug: "sa", name: "South Australia", capital: "Adelaide", lat: -34.9285, lng: 138.6007 },
  nt: { code: "NT", slug: "nt", name: "Northern Territory", capital: "Darwin", lat: -12.4634, lng: 130.8456 },
  tas: { code: "TAS", slug: "tas", name: "Tasmania", capital: "Hobart", lat: -42.8821, lng: 147.3272 },
  act: {
    code: "ACT",
    slug: "act",
    name: "Australian Capital Territory",
    capital: "Canberra",
    lat: -35.2809,
    lng: 149.13,
  },
};
