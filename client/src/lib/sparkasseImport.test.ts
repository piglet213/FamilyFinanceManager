import { describe, expect, it } from "vitest";
import {
  classifySparkasseRows,
  parseAndClassifySparkasseCsv,
  parseGermanAmountToCents,
  parseGermanDate,
  parseSparkasseCsv,
  SPARKASSE_FAMILY_EXPENSE_RULES,
} from "./sparkasseImport";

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
});
