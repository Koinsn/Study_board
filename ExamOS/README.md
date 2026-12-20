# ExamOS PWA

A compact, mobile-friendly study planner for Pokhara University BE Civil backlog preparation.

## Run locally

This is a dependency-free static PWA.

1. Open a terminal in the repository.
2. Start any static server from the `ExamOS` folder, for example:

   ```bash
   python -m http.server 5173
   ```

3. Visit `http://localhost:5173`.

A static server is required for service-worker installation. Opening the HTML file directly will still render the page, but offline/PWA features will not activate.

## Included

- Compact overview and weekly timetable
- Eight immediate-priority subjects totaling 24 credits
- Two deferred subjects kept outside the immediate plan
- Short task entry and completion tracking
- Study-session logging and weekly study-time total
- Subject preparation status
- JSON backup export and import
- Installable PWA shell and offline cache

## Data and sync

Current version stores data in browser local storage on the device. It does not yet synchronize between devices. Use Export backup / Import backup to move data manually.

Do not enter sensitive personal information. A cloud sync service, authentication, database policies, and conflict handling must be configured before shared phone/PC sync is enabled.

## Academic data policy

- Exam date is not prefilled because no official timetable is confirmed.
- Old-curriculum papers must be verified before being marked as confirmed.
- The active exam plan contains eight subjects and 24 credits.
- Irrigation Engineering and Sanitary Engineering are deferred.
