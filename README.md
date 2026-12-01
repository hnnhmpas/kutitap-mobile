# Kutitap Mobile

iPhone-optimised web app version of the Kutitap finance tracker (designed for iPhone 12 / 390×844, works on any phone browser).
Tabs: **Home** (dashboard), **Money** (income on the 15th and 30th, expenses), **Loans**, **Savings**.
This is a separate project with its own Firebase database; the original tracker is untouched.

## Set up
1. Create a NEW Firebase project. Enable **Authentication > Email/Password** (add your one account, turn sign-up off) and **Firestore**.
2. Publish `firestore.rules` to Firestore (signed-in users only; you can lock it to your UID).
3. `cp .env.example .env` and fill in the web-app config values.
4. `npm install` then `npm run dev` (phone on same Wi-Fi: open the printed Network URL) or `npm run build` and deploy `dist/` (Firebase Hosting, Netlify, Vercel...).

## On the iPhone
Open the site in Safari > Share > **Add to Home Screen** for a full-screen app (no browser bars).

## Customise
`src/config.js`: your name and the loan categories.
Data lives in one Firestore doc: `financeTracker/user_data` (same keys as the original app).

## Good to know
- **Offline:** after the first visit the app opens without internet (`public/sw.js`). Changes made offline are saved on the phone and upload by themselves when the connection is back. The cloud icon at the top shows which state you are in.
- **Sign out** removes the app's saved copy from the phone (the data stays in the cloud). If some changes have not uploaded yet, the app warns you first.
- **Budget math:** each cutoff's total expense = its expenses + loans + savings, paid or not; remaining = that payday's income minus it. Ticking something "Paid" never changes the budget, only the paid/unpaid status. Home's "Coins left" is the sum of every month's Remaining.
- **Locking the database:** see the comment in `firestore.rules` to allow only your own account.
