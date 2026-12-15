# Finding a nearby GP

Tested on 16 December 2026 in Melbourne against a local production build. The starting point was commit a65ce9f. The examples describe a directory snapshot. Distances use a straight line from the chosen locality reference point or the browser location. They do not establish driving time, availability or what a person will pay.

## Patient journeys

| Task | Expected result |
| --- | --- |
| [Open the home page](home-en.jpg) | Decide whether to use location. Manual search works without permission. The [desktop page](desktop.jpg) has the same first action. |
| [Search for 3163](postcode.jpg) | See nearby GPs immediately, with a choice of Carnegie, Glen Huntly and Murrumbeena. An incomplete numeric postcode cannot match a street number. |
| [Select Carnegie](carnegie-after.jpg) | Carnegie Family Clinic appears first at about 420 m. |
| [Select Glen Huntly](glen-huntly.jpg) | Two practices display 340 m. Sorting uses the unrounded measurements. A disputed policy prompts a call. |
| [Select Murrumbeena](murrumbeena.jpg) | The closest listing is across the boundary in Hughesdale, about 810 m away. |
| [Check Saturday for a child](saturday.jpg) | Distinguish a record of opening hours from evidence of Saturday bulk billing. |
| [Open the map](map.jpg) | Start with the closest practices. Check the same conditions, then call or select a listing. |
| [Open a South Brisbane GP link](south-brisbane.jpg) | A Highgate Hill practice at 700 m comes before a South Brisbane practice at 780 m. |
| Open the Broken Hill GP page | Show local-address listings when the geographic reference point is over 25 km from every local practice. Suppress unreliable distances. |

The initial mobile [home](home-before.jpg) and [Carnegie](carnegie-before.jpg) screenshots can be compared with the [new home](home-after.jpg) and [new Carnegie results](carnegie-after.jpg).

## Search and booking follow-up

The [focused input](input-after.jpg) now groups the pin and the text field in one outline, with room on both sides of the text. Compare the [previous field](input-before.jpg), [320 px viewport](narrow.jpg), [Chinese field](focus-zh.jpg) and [keyboard selection](suggestions.jpg). Verified tapping a suburb in the list and selecting one with the arrow keys and Enter.

The [clinic detail page](detail-after.jpg) replaces the [previous booking script](detail-before.jpg) with a short phone reminder. If the practice already has a specific check or call instruction, the page keeps that instruction alone. Both fee guides use the short version.

## Coverage and method

The routing comparison used all 1,896 former directory entries and 14 new area paths. All former paths still resolve in the directory lookup. The active directory has 1,875 areas with at least one listing. Thirty-five older area names are retained for incoming links. Fifty GP records were regrouped when the end of the street address matched a G-NAF locality, state and postcode. Original identifiers, clinic URLs and source coordinates were preserved.

The check compared the old first local GP with the new first result for 1,729 paths with an existing local GP and a comparable nearby result. It excluded the four custom Melbourne pages, areas with no old local GP and results based on address alone. The first listing changed in 445 cases. In 60 of those the new first listing was in another suburb. The changes combine address regrouping and distance ordering. These counts measure software behaviour, not patient outcomes.

Across 1,910 lookups, 1,879 returned distance-ranked listings, 21 used local addresses alone and 10 had no match at the default radius or by local address. The first five identifiers and totals agreed with the corresponding full query. Separate HTTP checks covered 46 English and Chinese pages and 17 list and map pairs. Browser tests covered changing location, combined eligibility filters, map and list navigation, and returning from clinic details. Position success, denial, late callbacks and exceptions were simulated in an isolated test build. No real patient location, phone call or appointment was used.
