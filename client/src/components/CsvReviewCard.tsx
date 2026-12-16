import { useId, useState } from "react";
import { ClassificationFields } from "@/components/ClassificationFields";
import { CsvSplitEditor } from "@/components/CsvSplitEditor";
import { confirmClassification, describeClassification, type ClassificationDraft, type ReviewRow, type RuleScope } from "@/lib/sparkasseReview";

const buttonClass = "rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted";

export function CsvReviewCard({ row, matchingRows, onChange, onConfirm }: {
  row: ReviewRow;
  matchingRows: ReviewRow[];
  onChange: (row: ReviewRow) => void;
  onConfirm: (row: ReviewRow, draft: ClassificationDraft, scope: RuleScope) => void;
}) {
  const { transaction } = row;
  const scopeName = useId();
  const [editing, setEditing] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [draft, setDraft] = useState<ClassificationDraft>(() => ({
    flow: transaction.flow,
    area: transaction.area,
    category: transaction.category.startsWith("미분류") ? "" : transaction.category,
    subcategory: transaction.category.startsWith("미분류") ? "" : transaction.subcategory,
    property: transaction.property ?? "",
    countsAsRegularIncome: transaction.countsAsRegularIncome,
  }));
  const [error, setError] = useState("");
  const [scope, setScope] = useState<RuleScope>("once");
  const amount = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(transaction.amountCents / 100);
  return <article className="min-w-0 rounded-2xl border border-border p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="break-words font-semibold">{transaction.merchant}</h3>
        <p className="mt-1 break-words text-sm text-muted-foreground">{transaction.bookingDate.split("-").reverse().join(".")} · {amount} · {transaction.purpose || transaction.bookingText}</p>
        <p className="mt-2 break-words text-sm">현재 분류: {row.classificationConfirmed ? row.allocations.length ? `카드대금 · ${row.allocations.length}개 지출로 분할` : `${transaction.category} · ${transaction.subcategory}${transaction.property ? ` · ${transaction.property}` : ""}` : "확인 전 · 보류"}</p>
        <p className="mt-1 break-words text-xs text-muted-foreground">추천: {row.recommendation.category} · {row.recommendation.subcategory} — {row.recommendation.reason}</p>
      </div>
      <span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold">{!row.classificationConfirmed ? "검토 필요" : row.manuallyConfirmed ? "직접 확인" : row.userRuleApplied ? "사용자 규칙 적용" : "자동 분류"}</span>
    </div>
    {row.classificationConfirmed && row.allocations.length > 0 && <div className="mt-3 rounded-xl bg-muted p-3">
      <p className="text-sm font-semibold">카드 사용 내역 · 이번 거래만</p>
      <ul className="mt-2 space-y-2">{row.allocations.map((item, index) => <li key={index} className="flex flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-words">{describeClassification(item.classification)}</span><span className="tabular">{new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(item.amountCents / 100)}</span></li>)}</ul>
      <p className="mt-2 text-xs text-muted-foreground">청구 총액은 별도 소비로 중복 집계하지 않습니다. 데모에서는 실제 거래를 저장하거나 집계하지 않습니다.</p>
    </div>}
    {row.conflictingRules.length > 0 && <div className="mt-4 rounded-xl border border-orange-300/50 bg-orange-500/5 p-3">
      <p className="font-semibold">사용자 규칙 충돌</p>
      <p className="mt-1 text-xs text-muted-foreground">서로 다른 분류가 일치했습니다. 후보를 선택하거나 직접 수정하세요. 이 거래를 확인해도 규칙 충돌은 유지되며 규칙 관리에서 수정하거나 삭제할 수 있습니다.</p>
      <div className="mt-3 space-y-2">{row.conflictingRules.map((rule) => <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background p-3">
        <span className="min-w-0 break-words text-sm">규칙 {rule.id} · {rule.purpose === undefined ? "거래처" : "거래처와 거래 내용"} · {describeClassification(rule.classification)}</span>
        <button type="button" className={buttonClass} onClick={() => { onChange(confirmClassification(row, rule.classification)); setEditing(false); setSplitting(false); setError(""); }}>이 분류 선택</button>
      </div>)}</div>
    </div>}
    {transaction.isDuplicate && <div className="mt-4 rounded-xl bg-sky-500/10 p-3 text-sm">
      <p className="font-semibold">중복 가능 거래 · {row.duplicateDecision === "pending" ? "결정 필요" : row.duplicateDecision === "include" ? "별도 거래로 포함" : "중복으로 제외"}</p>
      <p className="mt-1 text-xs text-muted-foreground">같은 참조값 또는 비교 정보가 감지되었습니다. 실제 중복인지 확인하세요.</p>
      {matchingRows.map((match, index) => <p key={index} className="mt-1 break-words text-xs">비교 거래: {match.transaction.bookingDate.split("-").reverse().join(".")} · {match.transaction.merchant} · {new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(match.transaction.amountCents / 100)}</p>)}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-pressed={row.duplicateDecision === "exclude"} onClick={() => onChange({ ...row, duplicateDecision: "exclude" })} className={buttonClass}>중복으로 제외</button>
        <button type="button" aria-pressed={row.duplicateDecision === "include"} onClick={() => onChange({ ...row, duplicateDecision: "include" })} className={buttonClass}>별도 거래로 포함</button>
        {row.duplicateDecision !== "pending" && <button type="button" onClick={() => onChange({ ...row, duplicateDecision: "pending" })} className={buttonClass}>결정 취소</button>}
      </div>
    </div>}
    {splitting ? <CsvSplitEditor row={row} onCancel={() => setSplitting(false)} onSave={(updated) => { onChange(updated); setSplitting(false); }} /> : editing ? <form className="mt-4" onSubmit={(event) => {
      event.preventDefault();
      try {
        onConfirm(row, draft, scope);
        setError("");
        setEditing(false);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "분류를 확인하지 못했습니다.");
      }
    }}>
      <ClassificationFields draft={draft} onChange={setDraft} />
      {row.allocations.length > 0 && <p className="mt-3 text-sm text-orange-700 dark:text-orange-300">단일 분류를 확인하면 기존 분할 내역이 삭제됩니다.</p>}
      <fieldset className="mt-4 space-y-2 text-sm">
        <legend className="mb-2 font-semibold">적용 범위</legend>
        <label className="flex items-start gap-2"><input type="radio" name={scopeName} checked={scope === "once"} onChange={() => setScope("once")} /> 이번 거래만</label>
        <label className="flex items-start gap-2"><input type="radio" name={scopeName} checked={scope === "merchant"} onChange={() => setScope("merchant")} disabled={!transaction.ruleMerchant.trim()} /> 같은 거래처와 입출금 방향의 다음 CSV 거래</label>
        <label className="flex items-start gap-2"><input type="radio" name={scopeName} checked={scope === "merchant-purpose"} onChange={() => setScope("merchant-purpose")} disabled={!transaction.ruleMerchant.trim() || !transaction.purpose.trim()} /> 같은 거래처·거래 내용과 입출금 방향의 다음 CSV 거래</label>
        <p className="text-xs text-muted-foreground">거래처·거래 내용은 원본과 일치해야 합니다. 규칙은 화면을 벗어나거나 새로고침하면 사라집니다.</p>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2"><button type="submit" className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">이번 거래 분류 확인</button>{row.isCardSettlement && transaction.amountCents < 0 && <button type="button" className={buttonClass} onClick={() => { setEditing(false); setSplitting(true); setError(""); }}>카드 사용 내역 분할</button>}<button type="button" className={buttonClass} onClick={() => { setEditing(false); setError(""); }}>취소</button></div>
    </form> : <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className={buttonClass} onClick={() => {
        const unclassified = transaction.category.startsWith("미분류");
        setDraft({ flow: transaction.flow, area: transaction.area, category: unclassified ? "" : transaction.category, subcategory: unclassified ? "" : transaction.subcategory, property: transaction.property ?? "", countsAsRegularIncome: transaction.countsAsRegularIncome });
        setScope("once");
        setEditing(true);
      }}>{row.allocations.length ? "단일 분류로 변경" : "분류 수정"}</button>
      {row.isCardSettlement && transaction.amountCents < 0 && <button type="button" className={buttonClass} onClick={() => setSplitting(true)}>{row.allocations.length ? "카드 사용 내역 분할 수정" : "카드 사용 내역 분할"}</button>}
      {row.classificationConfirmed && <button type="button" className={buttonClass} onClick={() => onChange({ ...row, classificationConfirmed: false, manuallyConfirmed: false })}>미분류로 보류</button>}
    </div>}
  </article>;
}
