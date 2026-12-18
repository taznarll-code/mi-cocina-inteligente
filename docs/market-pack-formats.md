# Reviewed branch pack optimization

The branch basket uses only current, branch-scoped reviewed EUR observations from the official chain domains. Existing observations with no purchase mode remain indivisible whole packs. Stock is not confirmed. No review-only commercial artifact is imported into the published catalog.

Optional metadata on a reviewed observation:
- `purchaseMode: "fixed_pack"`: advertised price applies to the whole fixed quantity.
- `formatGroup`: reviewer-assigned stable identifier for mutually compatible formats of the **same food and variant**. Keep distinct ingredients/preparations separate.
- `formatEvidence`: documented reason the formats may be combined; minimum ten characters, not an automatic product-name guess.
- `conditionalPrice: false`: optional explicit unconditional price marker; conditional values are excluded.

The optimizer evaluates repeated single formats and bounded integer combinations within a reviewed group, minimizing cents, then excess quantity, then package count. The amounts are represented in whole grams, millilitres or units. A combination that exceeds the search bound falls back to single-format choices and marks the result limited. Different stores are not mixed within one ingredient; the existing store-and-travel planner selects the store. Bulk and conditional purchase modes are deferred; missing or contradictory prices cannot complete the basket.

Synthetic test fixtures are not commercial prices. Branch prices currently remain empty until explicit review.
