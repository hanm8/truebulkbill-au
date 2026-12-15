// Closed vocabulary shared with the server. Never forward arbitrary strings.
export const events = [
  "$pageview", "search_started", "search_submitted", "suggestion_selected",
  "location_requested", "location_failed", "location_resolved", "results_loaded",
  "search_failed", "filter_changed", "filters_cleared", "search_reset",
  "view_changed", "more_requested", "clinic_card_seen", "clinic_action_seen",
  "clinic_action_clicked", "feedback_opened", "feedback_submitted", "feedback_failed",
  "calculator_used", "scroll_depth", "search_edited"
] as const;
export const dimensions = {
  page: ["home","clinic","directory","local","guide","tool","policy"],
  locale: ["en","zh"], device: ["mobile","desktop"],
  source: ["google","bing","duckduckgo","direct","internal","other"],
  action: ["book","call","website","directions","fees","details"],
  placement: ["card","detail","map","other"],
  position: ["1","2","3","4-10","11+"],
  range: ["zero","one","2-5","6-20","21+"],
  mode: ["map","list"], depth:["25","50","75","100"],
  filter: ["booking","weekend","other"], value:["on","off"],
  elapsed: ["under5","5-15","15-60","60+"]
} as const;
export type Metric = typeof events[number];
export type Fields = { [K in keyof typeof dimensions]?: typeof dimensions[K][number] };
