# Family Finance Manager — Phase 1 UI architecture

## Product posture
A Korean-first family-finance dashboard for a household in Germany. This phase is a frontend-only prototype using synthetic demo data; no authentication, database, bank connection, CSV persistence, or production financial data is included.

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
- A step-based Sparkasse CSV import flow with duplicate review before the prototype import confirmation.
- Rental-property cards with rent, Betriebskosten, property costs, loan repayment, and net cash flow.
- Budget threshold bars with explicit text labels: 안전, 주의, 초과.

## Interaction philosophy
Controls are direct and reversible. Navigation changes the visible view without backend assumptions. Search and filters update the demo list immediately. The transaction editor changes the local prototype state and confirms that the corrected classification would be remembered on the next CSV import. CSV actions move through preview/review/success states without saving a file. Property detail cards expand in place. Theme preference persists locally.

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
