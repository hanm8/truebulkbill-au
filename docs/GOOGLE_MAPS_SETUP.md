# TrueBulkBill map billing safeguards

Production uses Leaflet and OpenStreetMap. Interactive tiles load only when a visitor opens a map. The directions button is an external link. It does not initialise the Maps JavaScript API.

- Keep NEXT_PUBLIC_GOOGLE_MAPS_ENABLED unset or false. Keep NEXT_PUBLIC_GOOGLE_MAPS_API_KEY out of all deployments. A key alone cannot switch on paid maps.
- The TrueBulkBill Google Cloud project has no linked billing account. Keep it that way unless the owner changes the spending policy. Do not reuse the demo project or key.
- Keep the browser key restricted to the Maps JavaScript API and the HTTPS apex and www production domains. Never allow arbitrary preview hosts.
- The owner requires a hard monthly spending ceiling of $5. Maps does not currently support a dollar-denominated [spend cap](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps). An email alert cannot enforce that ceiling. [Daily quota limits](https://developers.google.com/maps/billing-and-pricing/manage-costs) count requests rather than dollars. They may be unavailable for some APIs. Do not treat a free allowance, an alert or a JavaScript counter as a guarantee.
- The optional Google adapter requires both the build flag and a browser key. A loader error, authentication error or five seconds without tiles switches to Leaflet. If free tiles fail, addresses and clinic actions remain accessible from the list.

## Release checks

1. Verify that a normal landing or list search makes no requests for external tiles or the Google SDK.
2. Open the map. Check the Leaflet markers, attribution, contact links and the return to list control.
3. Block tile requests in a local browser test. Check the recovery message and return to the same results.
4. Follow the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) when reviewing traffic growth. Do not prefetch or scrape tiles.
