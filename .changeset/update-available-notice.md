---
"bullstudio": minor
---

Show an "update available" link next to the version in the sidebar when a newer Bullstudio release is published on GitHub. The browser checks the GitHub releases API at most once every 6 hours and caches the result in `localStorage`; if the check fails (offline, blocked, rate-limited) nothing is shown.
