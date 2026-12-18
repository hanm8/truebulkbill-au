# TrueBulkBill directory analytics

Set POSTHOG_HOST to https://us.i.posthog.com and POSTHOG_PROJECT_TOKEN to the TrueBulkBill US project token in the server environment. A missing token disables forwarding. No other project is a fallback.

Use unique session IDs for each stage. A fresh external entry or 30 minutes of inactivity starts a new ID. Internal navigation and reloads resume the anonymous visit in tab storage when available. These counts cannot measure returning people. Filter version = finder_v1.

- Entry: $pageview by page type, locale, source and device class. URLs represent synthetic route groups only.
- Find: search_started (focus), suggestion_selected, search_submitted, location_requested/resolved/failed, filter_changed, results_loaded by range, search_failed, search_edited, city_selected, results_restored, filters_cleared, search_reset, more_requested and view_changed. Use phase=submitted for deliberate searches. Live typing, refinement and pagination are separate phases. area_choice_shown and area_choice_selected track disambiguation without recording the location. Split empty results from errors.
- Exposure: clinic_card_seen and clinic_action_seen after at least half the item is visible for 750 ms. Once per mounted element per page. Reopening a list can remount cards.
- Intent: clinic_action_clicked by action, placement, position bucket and elapsed time on page. Book and call are primary, website and directions secondary. Details and fees are navigation. No click proves a completed booking or connected call.
- Report direct intent per session and separately the share of sessions with a matching action seen before a click. Fast taps can precede a qualifying exposure. Position is not a clinic identifier.
- Other: calculator_used, feedback_opened, feedback_submitted, feedback_failed, scroll_depth. No values or feedback contents.
- No autocapture, replay or persistent user ID. Exclude automated QA. Do not infer clinical need or use analytics for care decisions.

Delivery tests use the x-directory-test header and produce only directory_delivery_check with version qa. Production insights filter version finder_v1.


## Traffic quality and attribution

Use the [source report](https://us.posthog.com/project/819213/insights/YARwDWJc) for v2 traffic. Include only finder_v1 with attribution_version=v2 and a pageview. Count engaged sessions with finder_interaction (trusted pointer, wheel or keyboard input) or a trusted clinic_action_clicked. Keep passive sessions separate. Lack of interaction does not prove automation. A browser that mimics human input can still pass these checks. API and MCP directory_lookup counts are separate, never visitors.

The client skips WebDriver, known automation, GPC and DNT. The server also screens browser agents with isbot, rejects prefetch, preview and foreign origins. Raw user agents never reach PostHog. Its generic missing-user-agent bot check cannot classify these privacy-minimised events.

Open /?qa=1 once per operator browser profile to disable tracking until /?qa=0. Use /?test=1 for a disposable tab. Delivery checks use x-directory-test: 1 and a representative browser user agent. Only the directory_delivery_check event is allowed through for that header.

Use https://truebulkbill.com.au/?utm_source=reddit&utm_medium=social when sharing on Reddit. Leave organic search links untagged. The first entry uses a sanitised campaign source, Google ad identifier presence, referring domain, then app hint. A missing referrer with no other signal is direct / missing. It can include links opened from apps that strip referrals. Attribution is a signal, not proof of origin. No search text, ad identifiers, arbitrary campaign values or raw referral URLs are stored.

For a browser smoke test, open https://truebulkbill.com.au/?test=delivery in a disposable tab and select Check delivery. Only a fixed QA payload is sent. Verify directory_delivery_check in PostHog. Ordinary traffic retains same-origin clearance, and only the origin is sent as Referer. Cookies are never forwarded to PostHog.
