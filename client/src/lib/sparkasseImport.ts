export type SparkasseRawRow = Record<string, string>;

export type ClassificationFlow = "income" | "expense" | "transfer" | "excluded";
export type FinancialArea = "family" | "rental" | "finance";
export type ClassificationStatus = "auto" | "review";

export type ClassifiedSparkasseTransaction = {
  id: string;
  bookingDate: string;
  valueDate: string | null;
  amountCents: number;
  currency: string;
  bookingText: string;
  merchant: string;
  ruleMerchant: string;
  purpose: string;
  flow: ClassificationFlow;
  area: FinancialArea;
  category: string;
  subcategory: string;
  property?: string;
  status: ClassificationStatus;
  classificationStatus: ClassificationStatus;
  confidence: number;
  recommendationReason: string;
  reviewReason?: string;
  fingerprint: string;
  isDuplicate: boolean;
  countsTowardFamilySpending: boolean;
  countsAsRegularIncome: boolean;
};

export type SparkasseImportResult = {
  transactions: ClassifiedSparkasseTransaction[];
  summary: {
    total: number;
    autoClassified: number;
    reviewNeeded: number;
    duplicates: number;
    rejected: number;
  };
  errors: string[];
};

export type SparkasseCategorizationRule = {
  id: string;
  keywords: readonly string[];
  category: string;
  subcategory: string;
  confidence: number;
};

/**
 * Add new merchant keywords here instead of expanding classifyRow with more conditionals.
 * Keywords are normalized before matching, so German umlauts and punctuation are ignored.
 */
export const SPARKASSE_FAMILY_EXPENSE_RULES: readonly SparkasseCategorizationRule[] = [
  {
    id: "utilities",
    keywords: ["stadtwerke", "strom", "gas", "wasser", "heizung", "fernwaerme", "fernwarme", "energie", "enbw", "swu", "vattenfall", "eon"],
    category: "공과금",
    subcategory: "전기·가스·수도·난방",
    confidence: 0.9,
  },
  {
    id: "telecom",
    keywords: ["telekom", "vodafone", "o2", "telefonica", "1und1", "mobilfunk", "internet", "telefon"],
    category: "통신비",
    subcategory: "휴대폰·인터넷",
    confidence: 0.94,
  },
  {
    id: "insurance",
    keywords: ["versicherung", "allianz", "huk", "debeka", "axa", "ergo", "signal iduna", "wgv"],
    category: "보험",
    subcategory: "가정·자동차 보험",
    confidence: 0.9,
  },
  {
    id: "transport",
    keywords: ["tankstelle", "shell", "aral", "esso", "total energies", "totalenergies", "deutsche bahn", "bahn", "uber", "taxi", "parkhaus", "apcoa", "ticket"],
    category: "교통",
    subcategory: "주유·대중교통·주차",
    confidence: 0.87,
  },
  {
    id: "medical",
    keywords: ["apotheke", "arzt", "zahnarzt", "klinik", "krankenhaus", "sanitaetshaus", "praxis"],
    category: "의료",
    subcategory: "병원·약국",
    confidence: 0.89,
  },
];

const REQUIRED_COLUMNS = [
  "Buchungstag",
  "Valutadatum",
  "Buchungstext",
  "Verwendungszweck",
  "Beguenstigter/Zahlungspflichtiger",
  "Kundenreferenz (End-to-End)",
  "Sammlerreferenz",
  "Betrag",
  "Waehrung",
  "Info",
];

const column = (row: SparkasseRawRow, name: string) => row[name]?.trim() ?? "";

export function decodeSparkasseCsv(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8.replace(/^\uFEFF/, "");
  return new TextDecoder("windows-1252").decode(bytes).replace(/^\uFEFF/, "");
}

/** RFC 4180-style delimiter parser with quoted newlines and escaped quotes. */
export function parseDelimitedCsv(text: string, delimiter = ";"): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"') {
      if (quoted && next === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim() !== "")) rows.push(row);
  }
  if (quoted) throw new Error("CSV 따옴표가 닫히지 않았습니다.");
  return rows;
}

export function parseSparkasseCsv(text: string): SparkasseRawRow[] {
  const rows = parseDelimitedCsv(text);
  if (rows.length < 2) throw new Error("Sparkasse CSV에 거래 행이 없습니다.");
  const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").trim());
  const missing = REQUIRED_COLUMNS.filter((required) => !headers.includes(required));
  if (missing.length > 0) throw new Error(`필수 열이 없습니다: ${missing.join(", ")}`);

  return rows.slice(1).map((values, rowIndex) => {
    if (values.length !== headers.length) throw new Error(`${rowIndex + 2}행의 열 수가 헤더와 다릅니다.`);
    return headers.reduce<SparkasseRawRow>((result, header, index) => {
      result[header] = values[index]?.trim() ?? "";
      return result;
    }, {});
  });
}

export function parseGermanDate(value: string): string {
  const match = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (!match) throw new Error(`날짜 형식을 이해할 수 없습니다: ${value}`);
  const [, day, month, rawYear] = match;
  const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function parseGermanAmountToCents(value: string): number {
  const raw = value.trim().replace(/\s/g, "").replace(/[€]/g, "");
  if (!raw) throw new Error("금액이 비어 있습니다.");
  const sign = raw.startsWith("-") ? -1 : 1;
  const unsigned = raw.replace(/^[+-]/, "");
  const normalized = unsigned.includes(",")
    ? unsigned.replace(/\./g, "").replace(",", ".")
    : unsigned;
  const amount = Number(normalized);
  if (!Number.isFinite(amount)) throw new Error(`금액 형식을 이해할 수 없습니다: ${value}`);
  return sign * Math.round(amount * 100);
}

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, " ")
    .trim();
}

function joinedText(row: SparkasseRawRow): string {
  return normalizeText([column(row, "Buchungstext"), column(row, "Verwendungszweck"), column(row, "Beguenstigter/Zahlungspflichtiger")].join(" "));
}

function merchantName(row: SparkasseRawRow): string {
  const value = column(row, "Beguenstigter/Zahlungspflichtiger") || column(row, "Verwendungszweck");
  return value.split(/[\/,]/)[0].trim() || "알 수 없는 거래처";
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function fingerprintSparkasseRow(row: SparkasseRawRow, amountCents = parseGermanAmountToCents(column(row, "Betrag"))): string {
  const stableReference = column(row, "Kundenreferenz (End-to-End)") || column(row, "Sammlerreferenz");
  if (stableReference) return `bank_${normalizeText(stableReference)}`;
  return stableHash([
    column(row, "Auftragskonto"),
    column(row, "Buchungstag"),
    amountCents,
    normalizeText(merchantName(row)),
    normalizeText(column(row, "Verwendungszweck")),
  ].join("|"));
}

type RuleResult = Omit<ClassifiedSparkasseTransaction, "id" | "bookingDate" | "valueDate" | "amountCents" | "currency" | "bookingText" | "merchant" | "ruleMerchant" | "purpose" | "fingerprint" | "isDuplicate" | "classificationStatus">;

function autoRule(result: Omit<RuleResult, "status" | "confidence" | "reviewReason" | "recommendationReason">, confidence = 0.95): RuleResult {
  return { ...result, status: "auto", confidence, recommendationReason: "", countsTowardFamilySpending: result.countsTowardFamilySpending, countsAsRegularIncome: result.countsAsRegularIncome };
}

function reviewRule(base: Omit<RuleResult, "status" | "confidence" | "reviewReason" | "recommendationReason">, reason: string): RuleResult {
  return { ...base, status: "review", confidence: 0.35, reviewReason: reason, recommendationReason: reason, countsTowardFamilySpending: base.countsTowardFamilySpending, countsAsRegularIncome: base.countsAsRegularIncome };
}

function needsReview(result: RuleResult, reason: string): RuleResult {
  return { ...result, status: "review", reviewReason: reason, recommendationReason: `${result.recommendationReason} · ${reason}` };
}

const familyExpense = (category: string, subcategory: string, confidence = 0.92) => autoRule({ flow: "expense", area: "family", category, subcategory, countsTowardFamilySpending: true, countsAsRegularIncome: false }, confidence);
const rentalExpense = (subcategory: string, property = "Blaustein · Bahnhofstraße") => autoRule({ flow: "expense", area: "rental", category: "부동산 비용", subcategory, property, countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.88);
const financeTransfer = (category: string, subcategory: string) => autoRule({ flow: "transfer", area: "finance", category, subcategory, countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.97);

function matchesKeywordRule(text: string, rule: SparkasseCategorizationRule): boolean {
  return rule.keywords.some((keyword) => text.includes(normalizeText(keyword)));
}

function classifyRow(row: SparkasseRawRow, amountCents: number): RuleResult {
  const text = joinedText(row);
  const purpose = normalizeText(column(row, "Verwendungszweck"));
  const positive = amountCents > 0;
  const explain = (result: RuleResult, keywords: string[], extra = ""): RuleResult => {
    const matched = keywords.filter((keyword) => text.includes(normalizeText(keyword)));
    return { ...result, recommendationReason: `거래 내용에서 '${matched.join("', '")}' 일치 · ${positive ? "입금" : "출금"}${extra}` };
  };

  if (positive && (text.includes("adc automotive") || text.includes("adc salary"))) return explain(autoRule({ flow: "income", area: "family", category: "근로소득", subcategory: "ADC 급여", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.99), ["adc automotive", "adc salary"]);
  if (positive && (text.includes("mueller gmbh") || text.includes("mueller sag t danke"))) return explain(autoRule({ flow: "income", area: "family", category: "근로소득", subcategory: "배우자 미니잡", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.98), ["mueller gmbh", "mueller sag t danke"]);
  if (positive && (text.includes("familienkasse") || text.includes("bundesagentur fuer arbeit"))) return explain(autoRule({ flow: "income", area: "family", category: "Kindergeld", subcategory: "가족수당", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.99), ["familienkasse", "bundesagentur fuer arbeit"]);
  if (positive && text.includes("celina theismann")) return explain(autoRule({ flow: "income", area: "rental", category: "임대수입", subcategory: "월세", property: "Blaustein · Bahnhofstraße", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.99), ["celina theismann"]);
  if (positive && text.includes("tanja gresser") && purpose.includes("betriebskosten")) return explain(autoRule({ flow: "income", area: "rental", category: "임대수입", subcategory: "Betriebskosten", property: "Ulm · Söflinger Straße", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.99), ["tanja gresser", "betriebskosten"]);
  if (positive && text.includes("tanja gresser")) return explain(autoRule({ flow: "income", area: "rental", category: "임대수입", subcategory: "상가 임대료", property: "Ulm · Söflinger Straße", countsTowardFamilySpending: false, countsAsRegularIncome: true }, 0.98), ["tanja gresser"]);
  if (positive && text.includes("suk lae cho") && amountCents === 70000) return explain(autoRule({ flow: "excluded", area: "finance", category: "제외·계좌이동", subcategory: "ING 유지비 목적 입금·환급", countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.99), ["suk lae cho"], " · 금액 700,00 €");
  if (positive && text.includes("jonas ehlert") && amountCents === 85000) return explain(autoRule({ flow: "income", area: "finance", category: "일회성 수입", subcategory: "보증금 반환", countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.99), ["jonas ehlert"], " · 금액 850,00 €");
  if (positive && text.includes("juergen thormann")) return explain(autoRule({ flow: "income", area: "finance", category: "일회성 수입", subcategory: "대여금 회수", countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.96), ["juergen thormann"]);
  if (positive && text.includes("paypal") && (purpose.includes("paypal") || purpose.includes("aliexpress") || text.includes("rueckerstattung"))) return needsReview(explain(autoRule({ flow: "income", area: "family", category: "환급·취소", subcategory: "구매 취소 환급", countsTowardFamilySpending: false, countsAsRegularIncome: false }, 0.96), ["paypal", "aliexpress", "rueckerstattung"]), "환불 여부와 원래 거래를 확인해 주세요.");

  if (!positive && (text.includes("avarda bank") || purpose.includes("mastercard"))) return needsReview(explain(financeTransfer("카드대금", "카드 사용 내역 확인"), ["avarda bank", "mastercard"]), "청구액의 사용 내역을 확인하고, 개별 카드 내역과 중복되지 않도록 분류해 주세요.");
  if (!positive && (text.includes("bhw bausparkasse") || text.includes("rate annuita") || text.includes("bauspar"))) return explain(financeTransfer("저축·투자", "주택저축·대출 상환"), ["bhw bausparkasse", "rate annuita", "bauspar"]);
  if (!positive && (text.includes("hausverwaltung") || text.includes("weg ") || text.includes("instandhaltung") || text.includes("grundsteuer") || text.includes("wohngebaeudeversicherung"))) return needsReview(explain(rentalExpense("관리·수선"), ["hausverwaltung", "weg ", "instandhaltung", "grundsteuer", "wohngebaeudeversicherung"], " · 부동산은 기존 규칙에 지정됨"), "관련 부동산을 확인해 주세요.");
  if (!positive) {
    const matchedRule = SPARKASSE_FAMILY_EXPENSE_RULES.find((rule) => matchesKeywordRule(text, rule));
    if (matchedRule) {
      const keyword = matchedRule.keywords.find((value) => text.includes(normalizeText(value)));
      return { ...familyExpense(matchedRule.category, matchedRule.subcategory, matchedRule.confidence), recommendationReason: `거래처 또는 거래 내용에서 '${keyword}' 규칙이 일치했습니다.` };
    }
  }
  if (!positive && (text.includes("lidl") || text.includes("aldi") || text.includes("rewe") || text.includes("mueller sag t danke") || text.includes("ulmer fleisch") || text.includes("bofrost"))) return explain(familyExpense("식료품", "생활식품"), ["lidl", "aldi", "rewe", "mueller sag t danke", "ulmer fleisch", "bofrost"]);
  if (!positive && (text.includes("bauhaus") || text.includes("h m ") || text.includes("h m 020"))) return explain(familyExpense("주거·생활용품", "집수리·생활용품", 0.84), ["bauhaus", "h m ", "h m 020"]);
  if (!positive && text.includes("amazon")) return needsReview(explain(familyExpense("쇼핑·온라인 구매", "의류·온라인 쇼핑"), ["amazon"]), "거래처만으로 구매 내용을 알 수 없습니다.");
  if (!positive && (text.includes("tkmaxx") || text.includes("zara") || text.includes("zalando") || text.includes("decathlon") || text.includes("douglas"))) return explain(familyExpense("쇼핑·온라인 구매", "의류·온라인 쇼핑"), ["tkmaxx", "zara", "zalando", "decathlon", "douglas"]);
  if (!positive && (text.includes("mol cbv") || text.includes("cafe") || text.includes("baeck") || text.includes("siegel backkultur"))) return explain(familyExpense("외식·여가", "외식·카페", 0.82), ["mol cbv", "cafe", "baeck", "siegel backkultur"]);
  if (!positive && text.includes("bargeldauszahlung")) return needsReview(explain(familyExpense("현금·기타", "현금 인출", 0.98), ["bargeldauszahlung"]), "현금 인출은 실제 소비 내역이 아닙니다. 집계 방식을 확인해 주세요.");
  if (!positive && text.includes("entgeltabschluss")) return explain(financeTransfer("은행 수수료", "계좌 유지·거래 수수료"), ["entgeltabschluss"]);

  if (positive) return reviewRule({ flow: "income", area: "family", category: "미분류 수입", subcategory: "확인 필요", countsTowardFamilySpending: false, countsAsRegularIncome: false }, "수입처와 수입 유형을 확인해 주세요.");
  if (amountCents < 0) return reviewRule({ flow: "expense", area: "family", category: "미분류 지출", subcategory: "확인 필요", countsTowardFamilySpending: true, countsAsRegularIncome: false }, "거래처 규칙이 없어 지출 분류를 확인해 주세요.");
  return reviewRule({ flow: "excluded", area: "finance", category: "금액 없음", subcategory: "확인 필요", countsTowardFamilySpending: false, countsAsRegularIncome: false }, "금액이 0이므로 거래 유형을 확인해 주세요.");
}

export function classifySparkasseRows(rows: SparkasseRawRow[], existingFingerprints = new Set<string>()): SparkasseImportResult {
  const transactions: ClassifiedSparkasseTransaction[] = [];
  const seen = new Set(existingFingerprints);
  const errors: string[] = [];

  rows.forEach((row, index) => {
    try {
      const amountCents = parseGermanAmountToCents(column(row, "Betrag"));
      const currency = column(row, "Waehrung") || "EUR";
      if (currency !== "EUR") throw new Error(`지원하지 않는 통화: ${currency}`);
      const fingerprint = fingerprintSparkasseRow(row, amountCents);
      const isDuplicate = seen.has(fingerprint);
      seen.add(fingerprint);
      const rule = classifyRow(row, amountCents);
      const recommendationReason = rule.recommendationReason || `거래처·거래 내용과 금액 방향이 '${rule.category} · ${rule.subcategory}' 분류 규칙과 일치했습니다.`;
      const status: ClassificationStatus = isDuplicate || rule.status === "review" ? "review" : "auto";
      const reviewReason = isDuplicate ? "기존 거래 또는 같은 파일 안의 거래와 중복 가능성이 있습니다." : rule.reviewReason;
      transactions.push({
        id: fingerprint,
        bookingDate: parseGermanDate(column(row, "Buchungstag")),
        valueDate: column(row, "Valutadatum") ? parseGermanDate(column(row, "Valutadatum")) : null,
        amountCents,
        currency,
        bookingText: column(row, "Buchungstext"),
        merchant: merchantName(row),
        ruleMerchant: column(row, "Beguenstigter/Zahlungspflichtiger"),
        purpose: column(row, "Verwendungszweck"),
        ...rule,
        classificationStatus: rule.status,
        recommendationReason,
        status,
        reviewReason,
        fingerprint,
        isDuplicate,
      });
    } catch (error) {
      errors.push(`${index + 2}행: ${error instanceof Error ? error.message : "거래를 읽지 못했습니다."}`);
    }
  });

  return {
    transactions,
    summary: {
      total: rows.length,
      autoClassified: transactions.filter((transaction) => transaction.status === "auto").length,
      reviewNeeded: transactions.filter((transaction) => transaction.status === "review").length,
      duplicates: transactions.filter((transaction) => transaction.isDuplicate).length,
      rejected: errors.length,
    },
    errors,
  };
}

export function parseAndClassifySparkasseCsv(text: string, existingFingerprints = new Set<string>()): SparkasseImportResult {
  return classifySparkasseRows(parseSparkasseCsv(text), existingFingerprints);
}
