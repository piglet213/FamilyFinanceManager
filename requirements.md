# Family Finance Manager — Phase 1 UI prototype requirements

## Scope
Build a frontend UI prototype with synthetic financial data. The family category manager is an approved exception: it uses Supabase authentication and database storage for shared category names. Other screens remain demo-only; do not persist CSV transactions or implement bank connections or production financial data in this phase.

## Screens
- Dashboard: family living costs, rental-property cash flow, total financial cash flow, recent 12-month trend, budget utilization, demo account balances, category spending and recent transactions.
- Transactions: searchable/filterable demo list with financial area, major/subcategory, related property, auto-classification/review state, and an inline classification editor.
- CSV Import: Sparkasse CSV file selection, sample-file path, automatic classification preview, unresolved transactions, possible duplicates, review step, and prototype import-complete state.
- Rental Properties: multiple rental properties, rent and Betriebskosten income, property expenses, loan repayment, per-property net cash flow, and expandable monthly breakdown.
- Accounts: demo German bank accounts with EUR balances, account type, reconciliation status, and Sparkasse CSV entry point. ING-DiBa is shown as a secondary account for future support.
- Budgets: family-living-cost category limits, planned versus actual, 80% warning and 100% over-budget states with text labels.

## Product assumptions
- Sparkasse Girokonto is the primary source for current household transactions.
- Salary, family living costs, rental income, property expenses, loan repayments, savings, and transfers can coexist in the same account.
- ING-DiBa is represented as a secondary account only; no live bank connection is implemented.
- The user uploads a Sparkasse CSV monthly rather than entering transactions every day.

## Design and locale
- Korean is the primary interface language.
- EUR currency with German number formatting (`de-DE`) and dates in `DD.MM.YYYY`.
- Modern restrained European fintech visual language, inspired by clarity and not copied proprietary assets.
- Responsive at mobile, tablet, and desktop widths.
- Light and dark theme switching with accessible contrast and visible focus states.
- Clearly show `DEMO · 샘플 데이터` on every screen or shared shell.

## Interactions
- Working navigation between six prototype areas: Dashboard, Transactions, CSV Import, Rental Properties, Accounts, and Budgets.
- Transactions search, type filters, review-only filter, and empty state.
- Inline transaction classification editing for financial area, major category, subcategory, related property, and review confirmation.
- CSV prototype workflow: upload/sample file → preview → review duplicates/unclassified rows → import-complete state.
- Rental property expand/collapse details and transaction deep link.
- Prototype add transaction/property/account/budget actions with visible feedback.
- Theme toggle.
- Account “reconcile” prototype action.

## Acceptance
- No horizontal overflow at 320px mobile width.
- Long merchants and property names truncate safely.
- Positive, negative, and transfer amounts are distinct in text and styling.
- Transfers, savings, and loan repayment are visibly excluded from family real consumption.
- Every CSV and financial value is clearly synthetic/demo data.
- Only family category names are persisted, with authenticated family-scoped access. CSV transactions and financial data remain demo-only; no live bank connection is included.
