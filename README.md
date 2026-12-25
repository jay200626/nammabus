# NammaBus

**Less waiting. More Bengaluru.** NammaBus is a Bengaluru bus-tracking web prototype that now reads recent BMTC vehicle positions and available live arrival predictions from a publicly documented, community-maintained transit data mirror.


## What works

- Shows recent BMTC vehicle GPS positions around the Silk Board–Marathahalli corridor on the map.
- Refreshes the nearby vehicle feed every 30 seconds and filters fixes older than five minutes.
- Queries live predicted arrivals for the starter routes at the selected boarding stop, refreshing about every minute.
- Supports the starter route searches `500D`, `500CA`, and `KIA-8`.
- Lets riders save trips and Home / Work stops in this browser's local storage.
- Offers in-page arrival reminders that trigger only when a live prediction crosses the chosen threshold; the page must remain open.

