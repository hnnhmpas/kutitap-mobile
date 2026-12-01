# Changes (Dec 1 2026)

**Fixed**
- Savings goals: splitting a goal over months can no longer create a negative month (₱10 over 12 months used to end with -₱1). Parts always add up exactly to the goal.
- Sign out now removes the saved copy of your data from the phone, asks first, and warns if changes have not uploaded yet.
- Add to Home Screen: the manifest link was wrong (`/site.webmanifest`), now `/manifest.webmanifest`; theme colour matches the pink header.
- The app now opens with no internet (service worker `public/sw.js`, active in the production build only).
- Money / Home totals agree: ticking a loan Paid no longer changes "Monthly due" or "Remaining" (same as a paid expense). Home's "Coins left" now includes savings, so it equals the sum of every month's Remaining.
- Loans: tapping a month in the year overview now scrolls back to the top.
- Editing a goal below what is already marked Paid is refused with a message.
- Amounts always show centavos properly (₱1,234.50), and rounding drift can no longer show "-₱0" or flip a colour.
- New ids can never repeat; expense category length is limited while editing too.
- Toasts appear above the tab bar (they covered the month title); the Home greeting no longer drops the sparkle onto its own line; tab icons are the same size and aligned.
- Loans summary tiles show the cutoff total when it is fully paid (instead of ₱0 "Paid").

**Cleanup**
- Removed the unused utility-bills code (it was taken out of the screens in v2) and the stale README lines.
- Unused import removed; Sheet no longer re-subscribes its key listener on every render.

**Not changed on purpose**
- `maximum-scale=1` stays (the keyboard handling relies on it).
- Home "Total saved" still sums all goals across years.
- Firestore rules: see the comment in `firestore.rules` to lock them to your own user id.

---
# Money tab + Home, per cutoff (Dec 1 2026)

- **Money tab:** month stepper → Income (15th | 30th) → Total expense (15th | 30th) → Remaining balance (15th | 30th), then one panel per cutoff. No stand-alone Add expense button any more.
- **Adding an expense** happens inside the cutoff panel ("Add expense" line → category + amount → Add). The panel you are in is the payday, so there is nothing else to choose, and it stays open to add several in a row. No pop-up.
- **Everything paid is one switch, synced everywhere:** each loan item (e.g. SPayLater · Arrears), each savings contribution and each expense has a tick box in its cutoff panel. Ticking a loan in Money = ticking it in Loans; ticking savings in Money = ticking it in Savings (and the other way round). Ticking never changes any total.
- **Home:** "Expenses" now shows 15th and 30th separately, and the Year at a glance has a "15th cutoff expenses" and a "30th cutoff expenses" bar (each against that payday's income).
- Moving an expense to the other cutoff, editing and deleting are inside its edit sheet; savings: a goal's usual payday is in the Savings form and a single month can be moved from its line.
- The combined month totals next to the headings, the extra totals bar and the repeated "remaining" lines were removed.
