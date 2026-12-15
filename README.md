# My Money 💰 — a cute personal money dashboard

A private, local dashboard for tracking how much you have across bank accounts and cash.
No logins, no fees, no cloud — everything is saved right in your own browser on this Mac.

## Run it

**Easiest:** double-click **`start.command`**. It launches a small local server and opens
the dashboard in your browser. Leave that little terminal window open while you use it; close
it (or press Ctrl+C) when you're done.

**Or from a terminal:**

```bash
cd path/to/MoneyDashboard
python3 -m http.server 8777
# then open http://localhost:8777
```

> A local server is used (instead of just opening the file) so live exchange rates load correctly.

**Checking nothing broke:** `node tests/suite.mjs` runs 167 checks over every page — accounts,
balances, splits, CDs, recurring, goals, budgets, reconciling, storage and dates. It needs only
Node, loads the real app code, and prints `167 passed, 0 failed`.

**Or use the hosted copy:** https://vonne-9.github.io/MoneyDashboard/ works on any device (phone
included). Note each browser keeps its **own** separate data — move data between devices with
💾 Backup / 📥 Restore.

## Getting around

A **side menu** (left on desktop, a ☰ drawer on mobile) switches between five pages:

- **🏠 Overview** — net worth, a **per-type totals strip** (how much sits in banks, savings, CDs, …),
  your accounts & cards (**tap any account to see all its transactions**; reorder tiles with the
  **◀ ▶** buttons that appear on hover, or **↩️ Reset order** to group them by type), and the
  net-worth trend chart.
- **🤝 Owed** — everyone who owes you money, grouped by person (see below).
- **💸 Spending** — log expenses/income/transfers, monthly budgets, upcoming recurring items, recent
  activity, and Excel export:
  - **📊 Export Excel** — downloads a real `.xlsx` workbook of your expenses, with an **All expenses**
    sheet plus **one tab per month**. Each sheet has a **styled header** (bold, coloured), a **TOTAL**
    row for that tab's spending, and a **Budget vs actual** table per category (Budget, Spent,
    Difference, and an **OK / OVER** status). The tables are styled for readability: **zebra-striped**
    rows, and the **Difference** column is green when under budget / red when over.
- **📅 Monthly** — one month at a time, for the end-of-month look back (or a mid-month check):
  - **What it cost** — the month's total, how many entries it took, and how it compares with the
    month before (**▲ $325.00 (22%) vs September**).
  - **Month by month 📊** — a bar chart of every month's spending with the **selected month
    highlighted**; tap any bar to jump to that month.
  - **By category 🏷️** — what you spent per category against its budget, with a fill bar, an
    **OVER** flag, and the exact gap either way ("$190.00 over · 138% of budget", or "$100.00 left ·
    90% used"). Categories are sorted biggest-first and totalled at the bottom.
  - **The expenses themselves**, with a **category filter** and a **sort** (newest, oldest, biggest
    or smallest first). Filtering shows how many of the month's entries match and what they come
    to — "3 of 6 entries · $690.00 counted" — while the headline above keeps reporting the whole
    month.

  Months are measured against the budgets you have set **today**, and split expenses count only
  **your share** — the same rule the budget bars use, so the two pages always agree.
- **🎯 Goals** — your savings goals.
- **💡 Insights** — financial-literacy health checks computed from your own numbers, plus an
  optional AI deep-dive.

Settings, Backup, and Restore live at the bottom of the menu.

## What it does

**Accounts & net worth (Phase 1)**
- **Add accounts, cash & credit cards** — name, type, an emoji, currency, and balance.
- **Net worth** — shown as **what you have − what you owe**, converted into your base currency.
- **Multi-currency** — each account can be in a different currency. Live exchange rates are
  fetched automatically and cached; if you're offline, it uses the last saved rates, and you can
  always set your own **manual rates** in Settings. (Only currency codes are ever sent online —
  never your balances.)
- **Net worth over time** — press **📸 Snapshot** now and then to build a trend chart.
- **Backup & restore** — **💾 Backup** downloads all your data as a JSON file; **📥 Restore**
  loads it back. Do this occasionally so you never lose anything.

**Spending, credit cards & reconciling (Phase 2)**
- **Guided logging** — the form asks one thing at a time: **which account → how much → what for**,
  each answer unlocking the next (the cursor jumps along for you). Name it and the **category fills
  itself in** — it recognises common places (ramen, uber, rent, pharmacy…) and, better, **learns from
  your own history**: file "Thai Spoon" under Groceries once and it stays Groceries. The guess is
  marked **AUTO**; pick a category yourself and it stops guessing for that entry. The date defaults to
  today, and nothing is locked — every field stays editable before you save. Works for expenses,
  income and transfers; **editing** an entry opens with everything unlocked at once.
  The same one-at-a-time flow is used for **recurring items** (where the name does the category
  guessing, so "Netflix" lands in Fun), **Mark received 🤝**, **new accounts** and **new goals**.
- **"This repeats" — log it once, keep it forever** — tick **🔁 This repeats** while logging and the
  same entry is also added to your **recurring payments**, carrying the account, amount, category and
  split across. Pick weekly/monthly/yearly and it tells you when the next one is due. The entry you
  just logged counts as this period's, so the reminder starts **one cadence later** — no nagging about
  a bill you've already paid. Log the same thing twice and it keeps the one reminder you have.
- **Credit cards done right** — a card is a **debt** account. Charging it **raises what you owe
  and does NOT touch your bank**. Your net worth drops right away, but the bank only moves when
  you **Pay bill** (a transfer from a bank account that lowers both the bank and the card). Cards
  can track a **credit limit** with an availability/utilization bar.
- **Categories & monthly budgets** — tag spending, set monthly limits per category (in **🎯 Budgets**),
  and watch the bars fill — they flag when you go **over**.
- **Find anything** — the Recent activity list has a **🔍 search box** (matches notes, categories,
  account names, amounts and dates) plus **account** and **category** dropdowns. Filters combine, and
  a line shows how many entries match and what they total. **Show more** loads older entries.
  Tapping an account on the Overview page lands you here, already filtered to it.
- **Running balance** — like a bank statement, each entry shows the account's balance right after it,
  in small grey text under the amount (cards show what you *owed* at that point). Filter to one
  account to read its history top-to-bottom; transfers show whichever account you're looking at.
- **Split expenses 🤝** — when you cover a bill for others, tick **Split with others** and enter
  **your share** (or tap ÷2 ÷3 ÷4 for an even split). The **full amount** still leaves the account,
  but **only your share counts toward budgets** — so a $100 dinner where $40 is yours charges the card
  $100 and adds $40 to Food. The rest shows as **owed to you**, with a **⭐ Mark received** button that
  logs the money into whichever account it lands in (it never counts as income — it's your money
  returning). Works on **recurring items** too, so split rent repeats every month automatically.
  The Overview shows a **🤝 Owed to you** pill — tap it to jump straight to the Owed page. That money
  isn't counted in net worth until it arrives.
- **🤝 Owed — who owes you what** — a split bill can be shared among **as many people as you like**:
  add them under "Who else is in on this?" (past names suggested), give each one an amount, or tap
  **Split evenly ÷N** to divide it between you and everyone listed. A live line keeps you honest —
  what's shared out, what's still unnamed, and a warning if the shares add up to more than the bill.
  The Owed page then keeps a **tab per person**: their total, every outstanding slice behind it
  (oldest first), and what you originally paid. One $120 dinner split three ways shows on two tabs
  at $40 each, and each row says who else was on it.
  - **Settle up** records one repayment against everything that person owes, **clearing the oldest
    debt first** — so a part payment actually closes something instead of shaving a little off each
    one. Pick the account it landed in and their full outstanding is filled in for you; overpaying is
    capped at what they owe. Repayments **remember who handed the money over**, so paying off your
    slice of a shared bill never touches anyone else's. **⭐ Mark received** on a single row settles
    just that person's slice.
  - **＋ Someone owes me** logs money you simply **lent out**, with no shared bill behind it. It leaves
    your account like an expense but **counts as $0 of your spending**, so budgets and the Monthly
    page ignore it while the whole amount sits outstanding until it comes back.
  - Any part of a bill nobody's name is on shows under **Not assigned yet**, where a name box on the
    row moves **just that part** onto someone's tab — anyone already on the bill is left alone.
  - Everything here is **worked out from your entries**, never stored separately: edit, settle or
    delete an expense and the totals follow along by themselves.
- **Your own categories** — **🏷️ Categories** (on the Spending page) lets you add new categories
  (name + emoji), rename them (all logged history, recurring items, and budgets follow along), or
  delete them (logged items move to "Other"). Income and Adjustment are built-in and stay put.
- **Close a CD 🏁** — when a CD matures, **🏁 Close CD** on its tile cashes it out: pick where the
  money goes, confirm **how much actually landed** (pre-filled with the CD's value), and it empties
  into that account as a transfer. Anything **above** the recorded value is logged as **interest
  income**; anything **below** it as an **early withdrawal penalty** — so the receiving account
  matches real life either way. Closing before maturity asks first.
  The CD then moves to **🗄️ Closed accounts**: out of your net worth, type strip, pickers and
  insights, but **nothing is deleted** — every entry it was part of keeps its name, 📜 **History**
  jumps to its activity, and ↩️ **Reopen** undoes the whole thing if you close one by mistake.
- **Reconcile / verify** — each account keeps a running balance from what you log. Now and then hit
  **Reconcile ▸**, type in the *real* balance from your bank/card app, and it flags & logs any
  difference so you catch anything you forgot to record.

**Goals & recurring (Phase 3)**
- **Savings goals** — cute goal cards (e.g. "Vacation $2,000") with fill-up progress bars. A goal is
  **funded from an account**: adding to it *reserves* part of that account's balance, so the tile shows
  how much is **reserved** vs still **free**. It never moves money or changes your net worth — it just
  earmarks what you already have.
- **Recurring items** — mark salary, rent, subscriptions, etc. with a cadence (weekly/monthly/yearly),
  either from **＋ Recurring** or by ticking **🔁 This repeats** as you log the first one.
  The **Upcoming 🔔** panel shows what's due ("due today", "in 3 days", "overdue"). One tap on **Log ✓**
  records the real transaction and rolls it to the next date — you stay in control, nothing posts silently.

**Savings, CDs, investments & retirement**
- **Savings** 🐷 — set an **APY** and the tile shows ≈ interest earned per year.
- **CD** ⏳ — APY plus a **maturity date**: the tile counts down ("matures in 180d"), shows the
  **≈ projected payout at maturity**, and the money is treated as **🔒 locked** until then.
- **Investment** 📈 — update the value like any balance; optionally record what you **contributed**
  (cost basis) to see your **gain/loss** in green/red ($ and %).
- **Retirement** 🧓 — locked until an **unlock age** (default 59½). Set your **birth date** in
  ⚙️ Settings (stays on your device) and the tile counts down to the exact unlock date.
- **Locked money** still counts in your net worth (it's yours!) but shows in a **🔒 Locked** pill on
  the Overview, can't fund savings goals, and spending/transferring out of a locked account asks
  for confirmation first (early withdrawals usually mean penalties).
- The Overview also totals **✨ ≈ interest you're earning per year** across savings & CDs. Interest
  isn't auto-posted — when the bank actually credits it, **Reconcile ▸** picks it up honestly.

**Insights & AI 💡**
- **Rules engine (always on, offline, private):** cute cards computed locally from your data —
  emergency-fund coverage, credit utilization vs the 30% guideline, budget overruns, savings rate
  (50/30/20), idle cash at 0%, CDs about to mature, cards carrying a balance (interest cost),
  subscription totals, net-worth trend, goal cheers, retirement check, stale reconciles. Each card
  has a "Why this matters 🎓" explainer. **Educational observations, not financial advice.**
- **AI deep-dive (optional):** the **🤖 Analyze with AI** button sends your full data from your
  browser straight to an AI provider *you* configure and returns strengths / watch-outs / suggested
  next steps. Works with any OpenAI-compatible API — presets included:
  - **Google Gemini** (recommended: free tier, ~1,500 requests/day, no card) — get a key at
    **aistudio.google.com/apikey**, then ⚙️ Settings → AI insights → paste it. Done.
  - OpenRouter, Groq, OpenAI, or **Ollama** running on your own computer (fully private; local runs only).
  - Your key is stored only in this browser (and inside your JSON backups). Nothing is sent anywhere
    until you click the button.

## Your data & backups

Your data lives in this browser's `localStorage` for this site. That means:

- Saving is **automatic** — every change is written immediately, no save button.
- It stays on this computer and is not sent anywhere.
- **Clearing your browser data / site data will erase it** — so use **💾 Backup** regularly and
  keep the JSON file somewhere safe.
- The app shows a gentle **"your last backup was N days ago"** reminder at the top once it's been a
  week (or if you've never backed up), with a one-click **Back up now** or **Later** (snoozes 3 days).

