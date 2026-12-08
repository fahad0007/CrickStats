# GullyStats – Individual Player Records

A React + Vite + Firebase app for recording **individual player performances match by match**. It is not a team live-score/ball-by-ball scorer.

## Public and admin access
- Opening the website shows the public player statistics dashboard.
- Visitors can browse player lists, profiles, career stats and match history without logging in.
- The **Admin Login** button in the top bar opens the admin login form.
- Only an approved admin can register/edit/delete players or add match performances.
- Firestore rules allow public reads and restrict all writes to approved admin accounts.

## Run locally
1. Install Node.js (18+ recommended).
2. Open this project folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and fill in your Firebase Web App config.
5. Run `npm run dev` and open the local URL printed by Vite.

Without Firebase config the app shell still opens, but cloud records and admin login are disabled.

## Firebase setup
1. Create a Firebase project and register a Web App.
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create the admin user in **Authentication → Users → Add user**.
4. Create a **Cloud Firestore** database.
5. Copy the values from Firebase project settings into `.env` using `.env.example` as the template. Restart Vite after changing `.env`.
6. In Firestore, create a collection named `admins`. Create a document whose document ID is the admin user's exact Authentication **UID**. Add field `active` with Boolean value `true`.
7. Publish the included `firestore.rules` in Firestore → Rules.

Do not let the client create or edit `admins` documents. Only add approved admin UIDs manually in Firebase Console. Never put Firebase Admin SDK credentials in this frontend project.

## Data collections
- `players`: one document per player; career totals.
- `playerMatches`: one document per player's match performance.
- `admins`: admin allowlist keyed by Firebase Auth UID.

The overs input uses cricket notation: `4.2` means 4 overs and 2 balls.
