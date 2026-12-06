# Update line casts in place at The Driftwater

**Status.** Implemented and accepted after maintainer review. [Rendering milestone](../../planning/roadmap.md#modernize-application-rendering-before-alpha-release-verification-large)

Use the existing TypeScript browser build and a small Fetch module. htmx could select and replace a server-rendered report, but this page still needs to distinguish two native submitters, preserve the focused control, update the meter, and recover from ambiguous failures. The native module handles this one flow without adding a browser dependency or a new history cache. [htmx response and history documentation](https://htmx.org/docs/#requests)

Both line paths use the same authenticated POST and SQLite transaction. The enhanced request asks for a Driftwater report fragment with an explicit Accept header. The transaction returns the report and remaining allowance together. Express sends the fragment with `Vary: Accept` and `Cache-Control: no-store`. Native line casts and net casts still redirect with 303 and use the one-time session report. The enhanced path sends its report directly and leaves any native report in the session.

The browser keeps the page, form, and controls in place, then updates the meter and result. It blocks both submitters while a line cast is pending. An error or unexpected redirect offers a normal GET back to The Driftwater, where the sign-in and expedition guards apply again. The module never retries the POST. A lost reply can still mean the cast committed. Reload and back navigation can read current values without spending another cast.

The enhancement requires no schema or session migration. To pause it, remove `/js/driftwater.js` from the full page's render options. Both forms will use their standard submit and redirect behavior.
