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

---
# Loans: sub tabs as a drop-down (Dec 1 2026)

- The row of sub-tab buttons is now one drop-down ("Loan  SPayLater ⌄"). Each row shows what is still to pay in that sub tab this month (₱ amount, ✓ Paid, or –).
- The last row, always visible, is **Add a new loan sub tab**: type a name (duplicates and blanks are refused), it is selected right away and its Items sheet opens so the first item can be added.
- New sub tabs are counted everywhere: Loans totals, the Money cutoff panels (with their tick boxes), Home.
- Fixed a clash I introduced earlier: my Money "add" button style also changed the footer of the Loans "Items" sheet (class renamed).

---
# Loans: archive instead of delete (Dec 1 2026)

- **Archive** (pencil button in a sub tab's header): hides a finished sub tab from the everyday list. It moves under a folded "Archived (n)" group in the drop-down; opening it shows an Archived tag and a Restore button. Every amount stays in the past months, in Loans, Money and Home, so history never changes.
- **Built-in sub tabs can be archived too** (hide only). They still can't be renamed or deleted.
- **Sub tabs you added:** rename, archive, or delete, but delete is only offered when nothing was ever recorded in it (typo / accidental add). With history it says "archive it instead".
- **Items** work the same way: an item with amounts gets an Archive button (the sheet shows what is recorded); an item with nothing recorded gets Delete. Archived items disappear from months where they hold no amount, still show (tagged "archived") in months where they do, and are listed under "Archived items" with Restore. Re-adding an archived item's name tells you to restore it.
- The store itself refuses a delete that would erase recorded amounts.

---
# Stress test fixes (Dec 1 2026)

- **A damaged record can no longer blank the app.** Anything coming from the cloud or the phone is repaired to the shape the app expects (`src/sanitize.js`); valid data is never altered (checked on 800 random datasets). Before: one sub tab without `columns`, an expense month that was not a list, or a savings goal without a schedule crashed Loans / Home.
- **Safety net:** if a screen ever breaks anyway, a calm "Oops!" card with a Reload button shows instead of a blank page (`ErrorBoundary`).
- **Drop-down:** a tap outside the list now only closes it; it no longer also presses whatever was underneath (a tick box, the month title...).
- Tested: random "monkey" runs of ~1,000 taps (data checked against Home, Money and the cloud copy), 365 items + 32 sub tabs + 15 goals (tabs open in ~0.1-0.25 s), double-taps, leap year (Feb 29, 2028) and year change, updates arriving from another phone.

---
# Undo instead of confirm + recent category chips (Dec 1 2026)

- **Undo:** deleting an expense, a savings goal, an empty loan sub tab or an empty loan item no longer asks "are you sure?". It is deleted at once and a toast shows **Undo** for 5 seconds. Undo puts it back exactly as it was (same place in the list, same schedule / paid ticks / payday) and never twice; the cloud copy ends up identical to before. Undo keeps working if you switch tabs; two quick deletes get two Undo buttons. While a sheet is open the toast moves to the top so it never covers the sheet's buttons. Sign out still asks (it is not a delete), and so does the savings date change that would drop paid months.
- **Recent category chips:** adding an expense shows up to 8 chips with your latest category names (from every month, newest first, one per name). Tap one to fill the category and jump to the amount; typing narrows the chips. If you type a name again in other letters ("groceries") it is saved with the existing spelling ("Groceries"), so totals by name stay together. The blank default name "Expense" is not offered.
