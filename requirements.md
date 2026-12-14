# Family Finance Manager — Phase 1 requirements

## Scope
Build a frontend-only UI prototype with synthetic financial data. Do not implement backend, database, authentication, CSV persistence, bank connections, or production data in this phase.

## Screens
- Dashboard: monthly income, expenses, net cash flow, demo account balances, category spending chart, recent transactions, budget utilization.
- Transactions: searchable/filterable demo list, income/expense/transfer distinctions, prototype add/edit interactions, empty/review feedback.
- Accounts: demo German bank accounts with EUR balances, account type, and reconciliation status.
- Budgets: category limits, planned versus actual, 80% warning and 100% over-budget states with text labels.

## Design and locale
- Korean is the primary interface language.
- EUR currency with German number formatting (`de-DE`) and dates in `DD.MM.YYYY`.
- Modern restrained European fintech visual language, inspired by clarity and not copied proprietary assets.
- Responsive at mobile, tablet, and desktop widths.
- Light and dark theme switching with accessible contrast and visible focus states.
- Clearly show `DEMO · 샘플 데이터` on every screen or shared shell.

## Interactions
- Working navigation between the four screens.
- Transactions search, type/category filters, and review-only filter.
- Prototype add transaction button and edit action with confirmation feedback.
- Theme toggle.
- Account “reconcile” prototype action.
- Budget edit prototype feedback.
- Empty state is available for filtered transaction results.

## Acceptance
- No horizontal overflow at 320px mobile width.
- Long merchants truncate safely.
- Positive, negative, and transfer amounts are distinct in text and styling.
- Transfers and savings are visibly excluded from real consumption on the dashboard.
- No live financial data is presented as real.
