# KABAW release notes

## 0.2.0 · Build 2

This release focuses the workspace on first-time farm setup and daily field decisions.

### Added

- Account onboarding with name, password and a four-digit recovery PIN. Accounts can save and restore their workspace through the KABAW API, with a device-local fallback when the API is unavailable.
- Field setup for crop, field name, growth stage and water access, followed by a map pin or boundary.
- Saved field actions for renaming, choosing the main field and confirming deletion.
- A desktop launcher that starts the local API and web app and opens KABAW in the browser.
- The version and build number in Settings and the API status response.

### Changed

- Simplified navigation to Today, My Farm, Map and Settings. Today brings weather and dated vegetation and surface-water readings into one view.
- Updated Kabi artwork, onboarding screens, sidebar spacing and the dark and light color system.
- Improved boundary editing and validation. Single-pin fields continue to use the configured scan radius.
- Removed the chat, Outlook and Records screens from the main navigation and removed their unused interface components.
- Satellite requests now report unavailable data when Earth Engine cannot be used.

### Account and data handling

- Login and PIN reset attempts are limited per account for 15 minutes after five failures. API sessions expire after 30 days.
- Account data is stored in a local SQLite database by default. Keep the database and its journal files private. Use a persistent volume and HTTPS for a hosted deployment.
- The four-digit PIN is a recovery convenience. Use a trusted device and a strong password. Browser reminders may pause when the app is closed.
