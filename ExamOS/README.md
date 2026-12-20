# ExamOS PWA

A focused, topic-first study workspace for Pokhara University BE Civil backlog preparation.

## Run locally

This is a dependency-free static PWA.

1. Pull the latest repository changes: `git pull origin main`.
2. Open the `ExamOS` folder.
3. For a quick preview, double-click `index.html` or run `start index.html` from Command Prompt.
4. For PWA/offline installation, serve this folder from localhost (Python, Node, or another static HTTP server).

## Study workflow

1. Add topics from the confirmed old-curriculum syllabus under **Reading list**.
2. ExamOS chooses the next unfinished or revision topic.
3. Start the study session and record the time.
4. Mark understanding as understood, mostly understood, or needs revision.
5. The topic status and study history update automatically.

The system does not invent chapter names. Add topics from the exact syllabus you are using so the reading map remains trustworthy.

## Included

- Compact overview and weekly timetable
- Eight immediate-priority subjects totaling 24 credits
- Two deferred subjects kept outside the immediate plan
- Topic/chapter reading list with unread, in-progress, studied, and revision states
- Next-topic focus card
- Study session logging with duration and understanding check
- Tasks and subject preparation status
- JSON backup export and import
- Installable PWA shell and offline cache

## Data and sync

Current version stores data in browser local storage on the device. It does not synchronize between devices. Use Export backup / Import backup to move data manually.

Before shared phone/PC sync is enabled, configure a cloud database, authentication, access policies, and conflict handling.

## Academic data policy

- Exam date is not prefilled because no official timetable is confirmed.
- Old-curriculum papers must be verified before being marked as confirmed.
- The active exam plan contains eight subjects and 24 credits.
- Irrigation Engineering and Sanitary Engineering are deferred.
