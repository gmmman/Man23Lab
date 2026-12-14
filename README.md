# Trading Journal Pro

A static GitHub Pages app for a shared, authenticated paper-trading journal.

## Features
- Email/password sign-up and login via Supabase Auth
- Shared trade log for authenticated members
- Dashboard: trade count, win rate, net R, max drawdown and equity curve
- Simulated trade entry with Entry, Stop Loss and automatic 1.5R target
- LinReg confirmation checkbox, 1% maximum risk rule, weekend restriction
- Blocks new trades after 3 consecutive closed losses
- Close paper trades by entering an exit price; P/L is recorded in R
- CSV export and realtime refresh across members

## 1. Create Supabase project
1. Create a project at https://supabase.com/
2. Open **SQL Editor**, paste `supabase-schema.sql`, and run it.
3. In **Project Settings → API**, copy the Project URL and `anon` / publishable public key.
4. Paste them into `config.js`. Never use the `service_role` key in this browser app.
5. In **Authentication → Providers**, enable Email.
6. In **Authentication → URL Configuration**, set Site URL to your GitHub Pages URL and add that URL to Redirect URLs.

## 2. Upload to GitHub
1. Create a new GitHub repository (for example `trading-journal-pro`).
2. Upload all files in this folder to the repository root. Keep `index.html`, `app.js`, `config.js`, and `styles.css` at the root.
3. Open repository **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish. Your site will be `https://YOUR_GITHUB_USERNAME.github.io/trading-journal-pro/`.

## 3. First use
1. Open the published site.
2. Register an account with email/password. If email confirmation is enabled, confirm your email first.
3. Log in. All authenticated members share the same trade table.
4. Use the form to record a paper trade. The app requires a weekend-free entry date, LinReg confirmation, and risk no greater than 1%.
5. Close open trades by entering the simulated exit price. Export CSV for a local copy.

## Strategy rules implemented
1. Buy/Sell direction is recorded for every simulated trade.
2. Require LinReg confirmation checkbox before entry.
3. Entry is recorded at the entered candle close price.
4. Target is calculated automatically at 1.5R.
5. Stop Loss is simulated; risk is capped at 1% of portfolio per trade.
6. Block new entries after 3 consecutive closed losses.
7. Block new entries on Saturday and Sunday (based on the selected entry date's local timezone).
8. Dashboard tracks Win Rate, Drawdown, and simulated P/L.

## Important limitations
- This is a journal and manual paper-trade simulator, not a live signal engine or automated backtester. It does not connect to TradingView, OKX, exchange APIs, or place orders.
- The LinReg check is a user confirmation, not a calculation from candle data.
- Closing a trade uses the exit price entered by the member; this version does not automatically trigger TP/SL from a live market feed.
- Shared workspace means all signed-in members can read and update shared trades. Do not store private information in notes.
- Browser code contains the Supabase anon/public key, which is designed for client use; database access is controlled by Row Level Security. Never expose the service_role key.
- Before using with a larger group, add stricter database-side validation and role-based permissions if required.
