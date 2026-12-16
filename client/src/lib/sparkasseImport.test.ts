import { describe, expect, it } from "vitest";
import {
  classifySparkasseRows,
  parseAndClassifySparkasseCsv,
  parseGermanAmountToCents,
  parseGermanDate,
  parseSparkasseCsv,
  SPARKASSE_FAMILY_EXPENSE_RULES,
} from "./sparkasseImport";
import { confirmClassification, confirmSplit, createReviewRows, createUserRule, parseSplitAmount, sameUserRule, summarizeReview } from "./sparkasseReview";

type Fixture = {
  bookingDate: string;
  bookingText: string;
  purpose: string;
  merchant: string;
  amount: string;
  reference?: string;
};

const headers = [
  "Auftragskonto",
  "Buchungstag",
  "Valutadatum",
  "Buchungstext",
  "Verwendungszweck",
  "Glaeubiger ID",
  "Mandatsreferenz",
  "Kundenreferenz (End-to-End)",
  "Sammlerreferenz",
  "Lastschrift Ursprungsbetrag",
  "Auslagenersatz Ruecklastschrift",
  "Beguenstigter/Zahlungspflichtiger",
  "Kontonummer/IBAN",
  "BIC (SWIFT-Code)",
  "Betrag",
  "Waehrung",
  "Info",
];

function row(fixture: Fixture): Record<string, string> {
  return {
    Auftragskonto: "",
    Buchungstag: fixture.bookingDate,
    Valutadatum: fixture.bookingDate,
    Buchungstext: fixture.bookingText,
    Verwendungszweck: fixture.purpose,
    "Glaeubiger ID": "",
    Mandatsreferenz: "",
    "Kundenreferenz (End-to-End)": fixture.reference ?? "",
    Sammlerreferenz: "",
    "Lastschrift Ursprungsbetrag": "",
    "Auslagenersatz Ruecklastschrift": "",
    "Beguenstigter/Zahlungspflichtiger": fixture.merchant,
    "Kontonummer/IBAN": "",
    "BIC (SWIFT-Code)": "",
    Betrag: fixture.amount,
    Waehrung: "EUR",
    Info: "Umsatz gebucht",
  };
}

function csvRow(fixture: Fixture): string {
  return [
    "",
    fixture.bookingDate,
    fixture.bookingDate,
    fixture.bookingText,
    fixture.purpose,
    "",
    "",
    fixture.reference ?? "",
    "",
    "",
    "",
    fixture.merchant,
    "",
    "",
    fixture.amount,
    "EUR",
    "Umsatz gebucht",
  ].map((value) => `"${value.replaceAll('"', '""')}"`).join(";");
}

describe("Sparkasse CSV import engine", () => {
  it("parses the CAMT 5.2 semicolon structure and German money/date values", () => {
    const text = `${headers.map((header) => `"${header}"`).join(";")}\n${csvRow({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "REWE SAGT DANKE/Ulm/DE", amount: "-1.234,56", reference: "stable-1" })}`;
    const rows = parseSparkasseCsv(text);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.Betrag).toBe("-1.234,56");
    expect(parseGermanAmountToCents(rows[0]?.Betrag ?? "")).toBe(-123456);
    expect(parseGermanDate(rows[0]?.Buchungstag ?? "")).toBe("2026-12-14");
  });

  it("applies the user-specific income and exclusion rules", () => {
    const result = classifySparkasseRows([
      row({ bookingDate: "25.11.26", bookingText: "LOHN  GEHALT", purpose: "Lohn/Gehalt", merchant: "ADC Automotive Distance Control Systems GmbH", amount: "5.391,54" }),
      row({ bookingDate: "01.12.26", bookingText: "GUTSCHRIFT UEBERWEISUNG", purpose: "Betriebskosten", merchant: "Tanja Gresser", amount: "191,00" }),
      row({ bookingDate: "16.11.26", bookingText: "GUTSCHRIFT UEBERWEISUNG DAUERAUFTRAG", purpose: "income", merchant: "Suk Lae Cho", amount: "700,00" }),
      row({ bookingDate: "02.11.26", bookingText: "GUTSCHRIFT UEBERWEISUNG", purpose: ". AliExpress, Ihr Einkauf bei PayPal", merchant: "PayPal Europe S.a.r.l.", amount: "49,50" }),
      row({ bookingDate: "09.11.26", bookingText: "GUTSCHRIFT UEBERWEISUNG", purpose: "Seoyeon Cho Rueckzahlung Kaution", merchant: "Jonas Ehlert", amount: "850,00" }),
    ]);

    expect(result.errors).toEqual([]);
    expect(result.transactions.map((transaction) => [transaction.category, transaction.subcategory])).toEqual([
      ["근로소득", "ADC 급여"],
      ["임대수입", "Betriebskosten"],
      ["제외·계좌이동", "ING 유지비 목적 입금·환급"],
      ["환급·취소", "구매 취소 환급"],
      ["일회성 수입", "보증금 반환"],
    ]);
    expect(result.transactions[2]?.flow).toBe("excluded");
    expect(result.transactions[3]?.countsAsRegularIncome).toBe(false);
    expect(result.transactions[4]?.countsAsRegularIncome).toBe(false);
  });

  it("classifies transfers and marks unknown merchants for review", () => {
    const result = classifySparkasseRows([
      row({ bookingDate: "14.12.26", bookingText: "ONLINE-UEBERWEISUNG", purpose: "MasterCard 12.2026", merchant: "Avarda Bank AB", amount: "-2.592,96" }),
      row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "Unbekannter Händler", amount: "-18,20" }),
    ]);
    expect(result.transactions[0]?.flow).toBe("transfer");
    expect(result.transactions[0]?.countsTowardFamilySpending).toBe(false);
    expect(result.transactions[1]?.status).toBe("review");
    expect(result.transactions[1]?.reviewReason).toContain("거래처 규칙");
  });

  it("classifies expandable household expense categories", () => {
    const result = classifySparkasseRows([
      row({ bookingDate: "01.12.26", bookingText: "LASTSCHRIFT", purpose: "Stadtwerke Ulm Strom", merchant: "Stadtwerke Ulm", amount: "-120,00" }),
      row({ bookingDate: "02.12.26", bookingText: "LASTSCHRIFT", purpose: "Mobilfunk Vertrag", merchant: "Vodafone GmbH", amount: "-39,99" }),
      row({ bookingDate: "03.12.26", bookingText: "LASTSCHRIFT", purpose: "Kfz Versicherung", merchant: "HUK Coburg", amount: "-82,50" }),
      row({ bookingDate: "04.12.26", bookingText: "KARTENZAHLUNG", purpose: "Tankstelle", merchant: "Shell Station", amount: "-75,00" }),
      row({ bookingDate: "05.12.26", bookingText: "KARTENZAHLUNG", purpose: "Rezept", merchant: "Apotheke am Markt", amount: "-18,40" }),
    ]);

    expect(result.transactions.map((transaction) => transaction.category)).toEqual(["공과금", "통신비", "보험", "교통", "의료"]);
    expect(result.transactions.every((transaction) => transaction.status === "auto")).toBe(true);
    expect(SPARKASSE_FAMILY_EXPENSE_RULES.map((rule) => rule.id)).toEqual(["utilities", "telecom", "insurance", "transport", "medical"]);
  });

  it("uses stable bank references and composite fingerprints to detect duplicates", () => {
    const duplicate = row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "REWE SAGT DANKE/Ulm/DE", amount: "-12,34", reference: "same-bank-id" });
    const result = classifySparkasseRows([duplicate, duplicate]);
    expect(result.summary.duplicates).toBe(1);
    expect(result.transactions[0]?.isDuplicate).toBe(false);
    expect(result.transactions[1]?.isDuplicate).toBe(true);
    expect(result.transactions[1]?.status).toBe("review");
  });

  it("rejects unsupported currencies instead of silently importing them", () => {
    const text = `${headers.map((header) => `"${header}"`).join(";")}\n${csvRow({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "REWE SAGT DANKE", amount: "-12,34", reference: "currency-1" }).replace('"EUR"', '"USD"')}`;
    const result = parseAndClassifySparkasseCsv(text);
    expect(result.transactions).toHaveLength(0);
    expect(result.summary.rejected).toBe(1);
    expect(result.errors[0]).toContain("지원하지 않는 통화");
  });

  it("explains the matched rule and keeps duplicate and classification review separate", () => {
    const known = row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "LIDL", amount: "-12,34", reference: "duplicate" });
    const result = classifySparkasseRows([known, known]);
    const review = createReviewRows(result.transactions);
    expect(result.transactions[0]?.recommendationReason).toContain("lidl");
    expect(result.transactions[1]?.status).toBe("review");
    expect(review[1]?.classificationConfirmed).toBe(true);
    expect(review[1]?.duplicateDecision).toBe("pending");
    expect(summarizeReview(review)).toEqual({ ready: 1, pending: 1, excluded: 0 });
    expect(summarizeReview([review[0]!, { ...review[1]!, duplicateDecision: "exclude" }])).toEqual({ ready: 1, pending: 0, excluded: 1 });
    expect(summarizeReview([review[0]!, { ...review[1]!, duplicateDecision: "include" }])).toEqual({ ready: 2, pending: 0, excluded: 0 });
  });

  it("requires a complete classification and keeps an unresolved duplicate on hold", () => {
    const unknown = row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "Unbekannt", amount: "-18,20", reference: "unknown" });
    const review = createReviewRows(classifySparkasseRows([unknown, unknown]).transactions);
    const draft = { flow: "expense" as const, area: "rental" as const, category: "수선", subcategory: "수리", property: "", countsAsRegularIncome: false };
    expect(() => confirmClassification(review[1]!, draft)).toThrow("임대 부동산");
    expect(() => confirmClassification(review[1]!, { ...draft, category: " " })).toThrow("대분류");
    const confirmed = confirmClassification(review[1]!, { ...draft, property: "건물 A" });
    expect(confirmed.transaction.property).toBe("건물 A");
    expect(confirmed.transaction.countsTowardFamilySpending).toBe(false);
    expect(confirmed.recommendation.reason).toBe(review[1]?.recommendation.reason);
    expect(summarizeReview([review[0]!, confirmed])).toEqual({ ready: 0, pending: 2, excluded: 0 });
    expect(summarizeReview([review[0]!, { ...confirmed, duplicateDecision: "include" }])).toEqual({ ready: 1, pending: 1, excluded: 0 });
  });

  it("holds ambiguous merchants, cash, card payments and property expenses for review", () => {
    const result = classifySparkasseRows([
      row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "Amazon", amount: "-20,00" }),
      row({ bookingDate: "14.12.26", bookingText: "BARGELDAUSZAHLUNG", purpose: "", merchant: "Geldautomat", amount: "-100,00" }),
      row({ bookingDate: "14.12.26", bookingText: "UEBERWEISUNG", purpose: "MasterCard", merchant: "Avarda Bank", amount: "-80,00" }),
      row({ bookingDate: "14.12.26", bookingText: "LASTSCHRIFT", purpose: "Hausverwaltung", merchant: "Verwaltung", amount: "-50,00" }),
      row({ bookingDate: "14.12.26", bookingText: "GUTSCHRIFT", purpose: "PayPal", merchant: "PayPal", amount: "20,00" }),
    ]);
    expect(result.transactions.map((transaction) => transaction.status)).toEqual(["review", "review", "review", "review", "review"]);
    expect(result.transactions[0]?.recommendationReason).toContain("구매 내용");
    expect(result.transactions[3]?.recommendationReason).toContain("부동산");
    expect(summarizeReview(createReviewRows(result.transactions))).toEqual({ ready: 0, pending: 5, excluded: 0 });
  });

  it("applies a confirmed merchant rule on the next import without affecting opposite-direction payments", () => {
    const transactions = classifySparkasseRows([
      row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "Kauf", merchant: "Demo Shop", amount: "-20,00" }),
      row({ bookingDate: "15.12.26", bookingText: "GUTSCHRIFT", purpose: "Kauf", merchant: "Demo Shop", amount: "20,00" }),
    ]).transactions;
    const draft = { flow: "expense" as const, area: "family" as const, category: "식료품", subcategory: "식품", property: "", countsAsRegularIncome: false };
    const rule = createUserRule(1, transactions[0]!, "merchant", draft);
    const reviewed = createReviewRows(transactions, [rule]);
    expect(reviewed[0]?.userRuleApplied).toBe(true);
    expect(reviewed[0]?.transaction.category).toBe("식료품");
    expect(reviewed[0]?.transaction.countsTowardFamilySpending).toBe(true);
    expect(reviewed[1]?.userRuleApplied).toBe(false);
    expect(reviewed[1]?.classificationConfirmed).toBe(false);
    expect(createReviewRows(transactions)[0]?.classificationConfirmed).toBe(false);
  });

  it("matches full merchant and purpose conservatively and rejects incomplete rule criteria", () => {
    const transactions = classifySparkasseRows([
      row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "Bestellung 1", merchant: "Demo Shop/Berlin", amount: "-20,00" }),
      row({ bookingDate: "15.12.26", bookingText: "KARTENZAHLUNG", purpose: "Bestellung 2", merchant: "Demo Shop/Berlin", amount: "-20,00" }),
      row({ bookingDate: "16.12.26", bookingText: "KARTENZAHLUNG", purpose: "Bestellung 1", merchant: "Demo Shop/Hamburg", amount: "-20,00" }),
      row({ bookingDate: "17.12.26", bookingText: "KARTENZAHLUNG", purpose: "", merchant: "", amount: "-20,00" }),
    ]).transactions;
    const draft = { flow: "expense" as const, area: "family" as const, category: "생활", subcategory: "기타", property: "", countsAsRegularIncome: false };
    const rule = createUserRule(1, transactions[0]!, "merchant-purpose", draft);
    expect(createReviewRows(transactions, [rule]).map((item) => item.userRuleApplied)).toEqual([true, false, false, false]);
    expect(() => createUserRule(2, transactions[3]!, "merchant", draft)).toThrow("원본 거래처");
    expect(() => createUserRule(2, { ...transactions[0]!, purpose: " " }, "merchant-purpose", draft)).toThrow("거래 내용");
    expect(sameUserRule(rule, { ...rule, id: 2, merchant: " demo shop/berlin ", purpose: "BESTELLUNG 1" })).toBe(true);
  });

  it("holds conflicting rules, preserves duplicate decisions and applies the edited rule on reimport", () => {
    const item = row({ bookingDate: "14.12.26", bookingText: "KARTENZAHLUNG", purpose: "Kauf", merchant: "Demo Shop", amount: "-20,00" });
    const transactions = classifySparkasseRows([item, item]).transactions;
    const first = { flow: "expense" as const, area: "family" as const, category: "식료품", subcategory: "식품", property: "", countsAsRegularIncome: false };
    const second = { ...first, category: "쇼핑" };
    const broadRule = createUserRule(1, transactions[0]!, "merchant", first);
    const specificRule = createUserRule(2, transactions[0]!, "merchant-purpose", second);
    const conflict = createReviewRows(transactions, [broadRule, specificRule]);
    expect(conflict[0]?.classificationConfirmed).toBe(false);
    expect(conflict[0]?.conflictingRules).toHaveLength(2);
    expect(conflict[1]?.duplicateDecision).toBe("pending");
    expect(confirmClassification(conflict[1]!, second).duplicateDecision).toBe("pending");
    const resolved = createReviewRows(transactions, [broadRule, { ...specificRule, classification: first }]);
    expect(resolved[0]?.userRuleApplied).toBe(true);
    expect(resolved[1]?.duplicateDecision).toBe("pending");
    expect(summarizeReview(resolved)).toEqual({ ready: 1, pending: 1, excluded: 0 });
  });

  it("splits a card settlement into exact expense allocations without counting the parent as spending", () => {
    const transaction = row({ bookingDate: "14.12.26", bookingText: "UEBERWEISUNG", purpose: "MasterCard", merchant: "Avarda Bank", amount: "-2.592,96" });
    const review = createReviewRows(classifySparkasseRows([transaction, transaction]).transactions);
    const classification = { flow: "expense" as const, area: "family" as const, category: "여행", subcategory: "항공권", property: "", countsAsRegularIncome: false };
    const items = [
      { amount: "1.592,96", classification },
      { amount: "1.000,00", classification: { ...classification, subcategory: "호텔" } },
    ];
    const result = confirmSplit(review[1]!, items);
    expect(result.allocations.map((item) => item.amountCents)).toEqual([159296, 100000]);
    expect(result.allocations.map((item) => item.classification.subcategory)).toEqual(["항공권", "호텔"]);
    expect(result.transaction.countsTowardFamilySpending).toBe(false);
    expect(result.duplicateDecision).toBe("pending");
    expect(summarizeReview([result]).pending).toBe(1);
    expect(confirmClassification(result, classification).allocations).toEqual([]);
    expect(review[1]?.allocations).toEqual([]);
  });

  it("rejects invalid split amounts, non-expenses and totals that differ from the card charge", () => {
    const transaction = row({ bookingDate: "14.12.26", bookingText: "UEBERWEISUNG", purpose: "MasterCard", merchant: "Avarda Bank", amount: "-100,00" });
    const review = createReviewRows(classifySparkasseRows([transaction]).transactions)[0]!;
    const classification = { flow: "expense" as const, area: "family" as const, category: "여행", subcategory: "호텔", property: "", countsAsRegularIncome: false };
    expect(parseSplitAmount("1.234,56")).toBe(123456);
    expect(parseSplitAmount("0,01")).toBe(1);
    for (const invalid of ["", "0", "-1", "1.25", "1,234", "1.00,00", "9007199254740992"]) {
      expect(() => parseSplitAmount(invalid)).toThrow();
    }
    expect(() => confirmSplit(review, [{ amount: "50,00", classification }])).toThrow("두 개");
    expect(() => confirmSplit(review, [{ amount: "50,00", classification }, { amount: "49,99", classification }])).toThrow("합계");
    expect(() => confirmSplit(review, [{ amount: "50,00", classification }, { amount: "50,01", classification }])).toThrow("합계");
    expect(() => confirmSplit(review, [{ amount: "50,00", classification }, { amount: "50,00", classification: { ...classification, flow: "transfer" } }])).toThrow("지출");
    expect(() => confirmSplit({ ...review, isCardSettlement: false }, [{ amount: "50,00", classification }, { amount: "50,00", classification }])).toThrow("카드대금");
  });
});
