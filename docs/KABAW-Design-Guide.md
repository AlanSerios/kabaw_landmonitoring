# KABAW interface guide

Use this guide when changing KABAW’s mobile and desktop experience. It adapts the [supplied Human Interface Guidelines overview](Human-Interface-Guidelines.md) to field work in Mindanao. The measurements and acceptance checks below are KABAW project decisions.

## Start with the farmer’s task

A farmer checking the weather should see which field the forecast covers. A farmer drawing a boundary should see the land, the next action and a way to correct mistakes. Keep account management out of those paths.

| Screen | First thing to show | Main action | Recovery |
| --- | --- | --- | --- |
| Welcome | Kabi and the three steps | Set up my farm | Maybe later |
| 1 · Crop | Crop, field name, growth stage and water supply | Continue to map | Allow undecided crops and unknown details |
| 2 · Location | Field name, mapping method and a large map | Close outline, then Save field, or save a single pin | Undo the last corner, reopen the outline or reset |
| 3 · Weather | Saved field name, dated forecast and source | Open field map | Show when cached data was retrieved or link to PAGASA if unavailable |
| My Farm | Selected field and dated satellite readings | Scan or refresh | Retry without losing the field |
| Saved Places | Field name, current selection and Main label | Open the selected field | Rename, set as main or confirm deletion from the action menu |

## Visual hierarchy

- Use a system sans-serif, clear headings and tabular numerals for readings. Let long farm names wrap in headings. Keep menu actions reachable.
- Use green for the primary action, gold for the first corner and red only for destructive actions. Pair color with shape, text or an icon.
- Keep the map and readings on one surface. Reserve shadows for sheets and menus above the working surface.
- Keep setup progress in the same order everywhere. The weather step confirms that the field was saved even when the network fails.

## Interaction and accessibility

- Aim for at least 44 × 44 CSS pixels on touch controls. Keep a visible focus outline and a logical keyboard order.
- Offer a visible alternative to gestures. The overflow button, long-press and right-click open the same place actions. Close outline is equivalent to tapping the first corner.
- Opening a field must not change the main farm. Name the field in the deletion prompt and explain what will be removed. Cancel must leave it unchanged.
- Respect reduced motion. Never depend on an animation to communicate success.
- Use plain English or Bisaya. Prefer **Pilia ang tanom**, **Itudlo ang uma** and **Tan-awa ang panahon**. Avoid technical terms when asking for an action.

## Data and trust

Distinguish weather forecasts from official advisories and satellite observations. Label NDVI as vegetation greenness and NDWI as a surface water indicator. Neither reading diagnoses disease or directly measures soil moisture. Show an unavailable state for missing data. Never substitute a fabricated reading or a zero.

## Before shipping

- [ ] Check short screens, 375 px phones and desktop layouts in both themes.
- [ ] Complete onboarding with a pin and a drawn boundary. Verify the saved field name and forecast location.
- [ ] Test interrupted connections, a missing satellite reading and an unavailable forecast.
- [ ] Test keyboard focus, touch targets, scrolling, reduced motion and long Bisaya labels.
- [ ] Rename a field, change the main field, cancel deletion and delete a temporary field.
