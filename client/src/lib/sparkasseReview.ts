import type { ClassifiedSparkasseTransaction, ClassificationFlow, FinancialArea } from "./sparkasseImport";

export type ClassificationDraft = {
  flow: ClassificationFlow;
  area: FinancialArea;
  category: string;
  subcategory: string;
  property: string;
  countsAsRegularIncome: boolean;
};

export type SplitDraft = { amount: string; classification: ClassificationDraft };
export type SplitAllocation = { amountCents: number; classification: ClassificationDraft };

export type RuleScope = "once" | "merchant" | "merchant-purpose";
export type UserClassificationRule = {
  id: number;
  merchant: string;
  purpose?: string;
  direction: "in" | "out" | "zero";
  classification: ClassificationDraft;
};

export type ReviewRow = {
  transaction: ClassifiedSparkasseTransaction;
  recommendation: { category: string; subcategory: string; reason: string };
  classificationConfirmed: boolean;
  manuallyConfirmed: boolean;
  userRuleApplied: boolean;
  conflictingRules: UserClassificationRule[];
  duplicateDecision: "pending" | "include" | "exclude";
  isCardSettlement: boolean;
  allocations: SplitAllocation[];
};

const normalizeMatch = (text: string) => text.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");
const directionOf = (amount: number): UserClassificationRule["direction"] => amount > 0 ? "in" : amount < 0 ? "out" : "zero";

export function describeClassification(draft: ClassificationDraft): string {
  const flows = { income: "수입", expense: "지출", transfer: "계좌이동·상환", excluded: "집계 제외" };
  const areas = { family: "가족 생활비", rental: "임대 부동산", finance: "금융·자산" };
  return [flows[draft.flow], areas[draft.area], draft.category, draft.subcategory, draft.property, draft.countsAsRegularIncome ? "정기수입" : ""].filter(Boolean).join(" · ");
}

export function normalizeClassification(draft: ClassificationDraft): ClassificationDraft {
  const category = draft.category.trim();
  const subcategory = draft.subcategory.trim();
  const property = draft.area === "rental" ? draft.property.trim() : "";
  if (!category || !subcategory) throw new Error("대분류와 소분류를 입력해 주세요.");
  if (draft.area === "rental" && !property) throw new Error("임대 부동산을 입력해 주세요.");
  return { ...draft, category, subcategory, property, countsAsRegularIncome: draft.flow === "income" && draft.countsAsRegularIncome };
}

export function createUserRule(id: number, transaction: ClassifiedSparkasseTransaction, scope: Exclude<RuleScope, "once">, draft: ClassificationDraft): UserClassificationRule {
  const merchant = transaction.ruleMerchant.trim();
  const purpose = transaction.purpose.trim();
  if (!normalizeMatch(merchant)) throw new Error("원본 거래처가 없어 반복 규칙을 만들 수 없습니다. 이번 거래만 선택해 주세요.");
  if (scope === "merchant-purpose" && !normalizeMatch(purpose)) throw new Error("거래 내용이 비어 있어 거래처·거래 내용 규칙을 만들 수 없습니다.");
  return { id, merchant, purpose: scope === "merchant-purpose" ? purpose : undefined, direction: directionOf(transaction.amountCents), classification: normalizeClassification(draft) };
}

function sameClassification(a: ClassificationDraft, b: ClassificationDraft): boolean {
  return a.flow === b.flow && a.area === b.area && a.category === b.category && a.subcategory === b.subcategory && a.property === b.property && a.countsAsRegularIncome === b.countsAsRegularIncome;
}

export function sameUserRule(a: UserClassificationRule, b: UserClassificationRule): boolean {
  return normalizeMatch(a.merchant) === normalizeMatch(b.merchant)
    && (a.purpose === undefined ? b.purpose === undefined : b.purpose !== undefined && normalizeMatch(a.purpose) === normalizeMatch(b.purpose))
    && a.direction === b.direction && sameClassification(a.classification, b.classification);
}

export function createReviewRows(transactions: ClassifiedSparkasseTransaction[], rules: UserClassificationRule[] = []): ReviewRow[] {
  return transactions.map((transaction) => {
    const base: ReviewRow = {
      transaction,
      recommendation: { category: transaction.category, subcategory: transaction.subcategory, reason: transaction.recommendationReason },
      classificationConfirmed: transaction.classificationStatus === "auto",
      manuallyConfirmed: false,
      userRuleApplied: false,
      conflictingRules: [],
      duplicateDecision: transaction.isDuplicate ? "pending" : "include",
      isCardSettlement: transaction.category === "카드대금",
      allocations: [],
    };
    const merchant = normalizeMatch(transaction.ruleMerchant);
    if (!merchant) return base;
    const matches = rules.filter((rule) => normalizeMatch(rule.merchant) === merchant
      && rule.direction === directionOf(transaction.amountCents)
      && (rule.purpose === undefined || normalizeMatch(rule.purpose) === normalizeMatch(transaction.purpose)));
    if (matches.length === 0) return base;
    const first = matches[0]!;
    if (matches.some((rule) => !sameClassification(first.classification, rule.classification))) {
      return { ...base, classificationConfirmed: false, conflictingRules: matches, recommendation: { ...base.recommendation, reason: "사용자 규칙이 서로 충돌합니다. 이 거래의 분류를 직접 선택해 주세요." } };
    }
    return {
      ...confirmClassification(base, first.classification),
      manuallyConfirmed: false,
      userRuleApplied: true,
      recommendation: { category: first.classification.category, subcategory: first.classification.subcategory, reason: `사용자 규칙 ${matches.map((rule) => rule.id).join(", ")}의 조건(거래처${matches.some((rule) => rule.purpose !== undefined) ? "·거래 내용" : ""}, 입출금 방향)이 일치합니다.` },
    };
  });
}

export function confirmClassification(row: ReviewRow, draft: ClassificationDraft): ReviewRow {
  const { category, subcategory, property, flow, area, countsAsRegularIncome } = normalizeClassification(draft);
  return {
    ...row,
    classificationConfirmed: true,
    manuallyConfirmed: true,
    userRuleApplied: false,
    allocations: [],
    transaction: {
      ...row.transaction,
      flow,
      area,
      category,
      subcategory,
      property: property || undefined,
      countsTowardFamilySpending: flow === "expense" && area === "family",
      countsAsRegularIncome,
    },
  };
}

export function parseSplitAmount(value: string): number {
  if (value.length > 32) throw new Error("분할 금액이 너무 큽니다.");
  const match = value.trim().match(/^(\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{1,2}))?$/);
  if (!match) throw new Error("금액은 1.234,56 또는 1234,56 형식의 양수로 입력해 주세요.");
  const cents = BigInt(match[1].replace(/\./g, "")) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  if (cents <= 0n || cents > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("분할 금액은 0보다 큰 유효한 금액이어야 합니다.");
  return Number(cents);
}

export function confirmSplit(row: ReviewRow, drafts: SplitDraft[]): ReviewRow {
  if (!row.isCardSettlement || !Number.isSafeInteger(row.transaction.amountCents) || row.transaction.amountCents >= 0) throw new Error("분할 분류는 유효한 카드대금 출금 거래에만 사용할 수 있습니다.");
  if (drafts.length < 2) throw new Error("분할 항목을 두 개 이상 입력해 주세요.");
  const allocations = drafts.map((draft, index) => {
    try {
      if (draft.classification.flow !== "expense") throw new Error("분할 항목은 지출로 분류해 주세요.");
      return { amountCents: parseSplitAmount(draft.amount), classification: normalizeClassification(draft.classification) };
    } catch (reason) {
      throw new Error(`항목 ${index + 1}: ${reason instanceof Error ? reason.message : "입력값을 확인해 주세요."}`);
    }
  });
  const total = allocations.reduce((sum, allocation) => sum + BigInt(allocation.amountCents), 0n);
  if (total !== BigInt(-row.transaction.amountCents)) throw new Error("분할 금액의 합계가 카드 청구 금액과 일치해야 합니다.");
  return {
    ...row,
    classificationConfirmed: true,
    manuallyConfirmed: true,
    userRuleApplied: false,
    allocations,
    transaction: { ...row.transaction, flow: "transfer", area: "finance", category: "카드대금", subcategory: "분할 분류", property: undefined, countsTowardFamilySpending: false, countsAsRegularIncome: false },
  };
}

export function summarizeReview(rows: ReviewRow[]) {
  const excluded = rows.filter((row) => row.duplicateDecision === "exclude").length;
  const ready = rows.filter((row) => row.duplicateDecision === "include" && row.classificationConfirmed).length;
  return { ready, excluded, pending: rows.length - ready - excluded };
}
