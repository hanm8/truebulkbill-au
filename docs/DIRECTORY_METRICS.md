# TrueBulkBill directory analytics

Set POSTHOG_HOST to https://us.i.posthog.com and POSTHOG_PROJECT_TOKEN to the TrueBulkBill US project token in the server environment. A missing token disables forwarding. No other project is a fallback.

Use unique session IDs for each stage. A fresh document or 30 minutes of inactivity starts a new ID. These counts cannot measure returning people. Filter version = finder_v1.

- Entry: $pageview by page type, locale, source and device class. URLs represent synthetic route groups only.
- Find: search_started (focus), suggestion_selected, search_submitted, location_requested/resolved/failed, filter_changed, results_loaded by range, search_failed, search_edited, city_selected, results_restored, filters_cleared, search_reset, more_requested and view_changed. Use phase=submitted for deliberate searches. Live typing, refinement and pagination are separate phases. area_choice_shown and area_choice_selected track disambiguation without recording the location. Split empty results from errors.
- Exposure: clinic_card_seen and clinic_action_seen after at least half the item is visible for 750 ms. Once per mounted element per page. Reopening a list can remount cards.
- Intent: clinic_action_clicked by action, placement, position bucket and elapsed time on page. Book and call are primary, website and directions secondary. Details and fees are navigation. No click proves a completed booking or connected call.
- Report direct intent per session and separately the share of sessions with a matching action seen before a click. Fast taps can precede a qualifying exposure. Position is not a clinic identifier.
- Other: calculator_used, feedback_opened, feedback_submitted, feedback_failed, scroll_depth. No values or feedback contents.
- No autocapture, replay or persistent user ID. Exclude automated QA. Do not infer clinical need or use analytics for care decisions.

Delivery tests use the x-directory-test header and produce only directory_delivery_check with version qa. Production insights filter version finder_v1.
