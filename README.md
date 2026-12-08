# GullyStats – Individual Player Records

A React + Vite + Firebase app for recording **individual player performances match by match**. It is not a team live-score/ball-by-ball scorer.






## Data collections
- `players`: one document per player; career totals.
- `playerMatches`: one document per player's match performance.
- `admins`: admin allowlist keyed by Firebase Auth UID.

The overs input uses cricket notation: `4.2` means 4 overs and 2 balls.
