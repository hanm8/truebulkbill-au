// Closed vocabulary shared with the server. Never forward arbitrary strings.
export const events = [
  "$pageview",
  "finder_interaction",
  "search_started",
  "search_submitted",
  "suggestion_selected",
  "location_requested",
  "location_failed",
  "location_resolved",
  "results_loaded",
  "search_failed",
  "filter_changed",
  "filters_cleared",
  "search_reset",
  "view_changed",
  "more_requested",
  "clinic_card_seen",
  "clinic_action_seen",
  "clinic_action_clicked",
  "feedback_opened",
  "feedback_submitted",
  "feedback_failed",
  "calculator_used",
  "scroll_depth",
  "search_edited",
  "area_choice_shown",
  "area_choice_selected",
  "city_selected",
  "results_restored",
] as const;
export const dimensions = {
  page: [
    "home",
    "clinic",
    "directory",
    "local",
    "guide",
    "eligibility_guide",
    "billing_comparison",
    "gp_area",
    "tool",
    "policy",
  ],
  locale: ["en", "zh"],
  device: ["mobile", "desktop"],
  attribution: ["utm", "referrer", "missing", "ad_click", "app"],
  medium: ["social", "organic", "cpc", "paid_social", "referral"],
  source: ["reddit", "google", "bing", "duckduckgo", "direct", "internal", "ai", "other"],
  action: ["book", "call", "website", "directions", "fees", "details"],
  placement: ["card", "detail", "map", "other"],
  position: ["1", "2", "3", "4-10", "11+"],
  phase: ["typing", "submitted", "refined", "more"],
  range: ["zero", "one", "2-5", "6-20", "21+"],
  mode: ["map", "list"],
  depth: ["25", "50", "75", "100"],
  filter: ["booking", "weekend", "other"],
  value: ["on", "off"],
  elapsed: ["under5", "5-15", "15-60", "60+"],
} as const;
export type Metric = (typeof events)[number];
export type Fields = { [K in keyof typeof dimensions]?: (typeof dimensions)[K][number] };


// Keep client and ingestion checks identical. Never transmit a raw user agent.
export function automated(ua: string) {
  return !ua || /bot\b|spider|crawler|headless|playwright|lighthouse|pagespeed|screenshot|synthetic|pingdom|chatgpt-user|claude-user|perplexity-user|preview|phantomjs|puppeteer|prerender/i.test(ua);
}
