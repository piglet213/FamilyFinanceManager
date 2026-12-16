# Family Finance Manager — Phase 1 UI architecture

## Product posture
A Korean-first family-finance dashboard for a household in Germany. Financial screens remain a frontend-only prototype using synthetic data, with no bank connection or CSV persistence. The family category manager is an approved exception and uses Supabase Auth and PostgreSQL for family-scoped category names.

The primary source assumption is one Sparkasse Girokonto where salary, family living costs, rental income, property expenses, and loan repayments are mixed together. ING-DiBa is visible as a secondary account for future support. The user flow is monthly CSV upload and review, not daily manual entry.

## Design movement
Quiet European fintech: restrained, editorial, and calm rather than flashy or gamified. The dashboard starts with the decision the user needs most—what is available for family living costs—then separates rental-property cash flow and total financial cash flow so transfers, savings, and loan repayments are not mistaken for consumption.

## Core principles
- Make available-to-spend clearer than raw account balance.
- Separate family living costs, rental-property cash flow, fixed obligations, and asset movement.
- Use progressive disclosure: overview first, drill down only when needed.
- Make the monthly Sparkasse CSV workflow explicit: select, preview, review, confirm.
- Show classification confidence and related-property context at the transaction level.
- Every data-dependent area has a visible demo, empty, review, success, or prototype state.

## Screen map
The prototype includes Dashboard, Transactions, CSV Import, Rental Properties, Accounts, and Budgets. The desktop rail exposes all six areas. On mobile, Dashboard, Transactions, CSV Import, and Rental Properties are primary bottom-dock destinations while Accounts and Budgets remain available through the menu drawer.

## Color philosophy
Deep navy anchors trust and navigation. Emerald marks healthy positive flow, coral marks outflow, amber marks review/threshold states, violet marks rental-property context, and sky blue marks transfers or asset movement. Labels and icons accompany color so meaning is not color-only.

## Layout paradigm
A persistent desktop rail and a compact mobile bottom dock frame an asymmetric editorial dashboard: one dominant available-to-spend insight, then supporting cash-flow cards, a twelve-month trend, family spending, rental properties, budgets, accounts, and recent transactions. Tables become stacked transaction rows on narrow screens, while CSV previews use compact responsive rows rather than a fixed-width table.

## Signature elements
- A slim `DEMO · 샘플 데이터` banner so synthetic values are never mistaken for real balances.
- A three-part dashboard summary for family living costs, rental net cash flow, and total financial cash flow.
- A twelve-month income/outflow chart with explicit labels and a text legend.
- Transaction rows that pair financial area, major/subcategory, related property, and automatic/review status.
- A step-based Sparkasse CSV import flow with per-row classification, recommendation reasons, and explicit duplicate decisions before the prototype confirmation.
- Card settlement review can allocate the charge to multiple manually entered expense categories; positive cent amounts must add up exactly to the original debit. Allocations apply only to the current in-memory preview, not recurring rules or persisted transactions.
- Family members can add or rename shared spending categories and subcategories through Supabase. Row-level security limits access to manually registered family memberships; these names are suggestions in the CSV editor and do not change the static dashboard or existing demo transactions.
- Rental-property cards with rent, Betriebskosten, property costs, loan repayment, and net cash flow.
- Budget threshold bars with explicit text labels: 안전, 주의, 초과.

## Interaction philosophy
Controls are direct and reversible. Navigation changes the visible view without backend assumptions. Search and filters update the demo list immediately. The CSV review editor changes only the current in-memory preview; undecided duplicates and unclassified transactions remain on hold. Users can create, edit, or delete temporary classification rules, which are applied on subsequent CSV reads while the import screen stays open. Matching uses the full original merchant, optional exact purpose, and amount direction; conflicting rules require review. The completion screen does not save transactions or rules, and leaving or refreshing the screen clears the temporary rules. Property detail cards expand in place. Theme preference persists locally.

For split card settlements, expense categories belong to the allocations; the parent payment is not itself counted as family spending. A future real import and reporting implementation must avoid double counting these allocations against separately imported card transactions.

## Animation
Use short 150–220ms opacity/transform transitions only for view changes, menus, and feedback. Respect `prefers-reduced-motion`; do not animate financial values or charts continuously.

## Typography system
Use Inter with Korean system fallbacks (`Pretendard`, `Noto Sans KR`, sans-serif). Large numeric values are semibold with tabular figures; labels are compact and high contrast. German-style EUR formatting is `8.943,39 €`; dates are `DD.MM.YYYY`. Long merchant and property names truncate safely on compact layouts.

## Brand
Positioning: a calm shared money cockpit for Korean-speaking families living in Germany. Personality: clear, grounded, considerate.

Brand voice examples:
- “이번 달, 가족 생활비와 임대 현금흐름을 함께 보여드려요.”
- “거래를 한 번 분류하면 다음 CSV부터 자동으로 적용돼요.”
- “가져오기 전에 중복 거래와 검토 필요 거래를 확인해 주세요.”

Wordmark/mark: a compact ledger mark built from two aligned vertical strokes and a rounded baseline, suggesting both a bar chart and a family table.

Signature brand color: Pine Emerald `#1E7A68`.
