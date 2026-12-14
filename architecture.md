# Family Finance Manager — Phase 1 UI architecture

## Product posture
A Korean-first family finance dashboard for a household in Germany. This phase is a frontend-only prototype using synthetic demo data; no authentication, database, bank connection, or production financial data.

## Design movement
Quiet European fintech: restrained, editorial, and calm rather than flashy or gamified.

## Core principles
- Make available-to-spend clearer than raw account balance.
- Separate real consumption, fixed obligations, and asset movement.
- Use progressive disclosure: overview first, drill down only when needed.
- Every data-dependent area has a visible demo, empty, review, or success state.

## Color philosophy
Deep navy anchors trust and navigation. Emerald marks healthy positive flow, coral marks outflow, amber marks review/threshold states, and sky blue marks transfers or asset movement. Labels and icons accompany color so meaning is not color-only.

## Layout paradigm
A persistent desktop rail and a compact mobile bottom dock frame an asymmetric editorial dashboard: one dominant balance insight, then supporting cards and lists. Tables become stacked transaction rows on narrow screens.

## Signature elements
- A slim `DEMO · 샘플 데이터` banner so synthetic values are never mistaken for real balances.
- Rounded account tiles with a small reconciliation/status signal.
- Budget threshold bars with explicit text labels: 안전, 주의, 초과.

## Interaction philosophy
Controls are direct and reversible. Navigation changes the visible view without backend assumptions. Search and filters update the demo list immediately; add/edit actions show a prototype confirmation state. Theme preference persists locally.

## Animation
Use short 150–220ms opacity/transform transitions only for view changes, menus, and feedback. Respect `prefers-reduced-motion`; do not animate financial values or charts continuously.

## Typography system
Use Inter with Korean system fallbacks (`Pretendard`, `Noto Sans KR`, sans-serif). Large numeric values are semibold with tabular figures; labels are compact and high contrast. German-style EUR formatting is `8.943,39 €`; dates are `DD.MM.YYYY`.

## Brand
Positioning: a calm shared money cockpit for Korean-speaking families living in Germany. Personality: clear, grounded, considerate.

Brand voice examples:
- “이번 달, 실제로 쓸 수 있는 돈을 먼저 보여드려요.”
- “거래를 한 번 분류하면 다음부터 더 빨라져요.”

Wordmark/mark: a compact ledger mark built from two aligned vertical strokes and a rounded baseline, suggesting both a bar chart and a family table.

Signature brand color: Pine Emerald `#1E7A68`.
