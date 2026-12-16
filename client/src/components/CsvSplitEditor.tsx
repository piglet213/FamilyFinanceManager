import { useState } from "react";
import { ClassificationFields } from "@/components/ClassificationFields";
import { confirmSplit, type ReviewRow, type SplitDraft } from "@/lib/sparkasseReview";

const buttonClass = "rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted";
const newItem = (): SplitDraft => ({
  amount: "",
  classification: { flow: "expense", area: "family", category: "", subcategory: "", property: "", countsAsRegularIncome: false },
});

export function CsvSplitEditor({ row, onSave, onCancel }: {
  row: ReviewRow;
  onSave: (row: ReviewRow) => void;
  onCancel: () => void;
}) {
  const [items, setItems] = useState<SplitDraft[]>(() => row.allocations.length
    ? row.allocations.map((item) => ({
      amount: `${Math.floor(item.amountCents / 100)},${String(item.amountCents % 100).padStart(2, "0")}`,
      classification: item.classification,
    }))
    : [newItem(), newItem()]);
  const [error, setError] = useState("");
  const amount = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(Math.abs(row.transaction.amountCents) / 100);
  return <form className="mt-4 space-y-4" onSubmit={(event) => {
    event.preventDefault();
    try {
      onSave(confirmSplit(row, items));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "분할 내용을 확인하지 못했습니다.");
    }
  }}>
    <div className="rounded-xl bg-muted p-3 text-sm">
      <p className="font-semibold">카드 청구 총액 {amount}</p>
      <p className="mt-1 text-xs text-muted-foreground">항공권·호텔 등 사용 내역과 금액을 직접 입력하세요. 항목 합계가 청구액과 정확히 일치해야 합니다.</p>
      <p className="mt-1 text-xs text-muted-foreground">개별 카드 내역을 따로 가져오면 이중 집계될 수 있습니다. 이 분할은 이번 거래에만 적용되며 저장되지 않고 기존 규칙도 바꾸지 않습니다.</p>
    </div>
    {items.map((item, index) => <fieldset key={index} className="min-w-0 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-semibold">지출 항목 {index + 1}</legend>
      <label className="block text-sm font-medium">금액 (€)<input className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" inputMode="decimal" maxLength={32} placeholder="예: 1.234,56" value={item.amount} onChange={(event) => setItems((current) => current.map((value, i) => i === index ? { ...value, amount: event.target.value } : value))} /></label>
      <div className="mt-3"><ClassificationFields expenseOnly draft={item.classification} onChange={(classification) => setItems((current) => current.map((value, i) => i === index ? { ...value, classification } : value))} /></div>
      {items.length > 2 && <button type="button" className={`${buttonClass} mt-3`} onClick={() => setItems((current) => current.filter((_, i) => i !== index))}>항목 {index + 1} 삭제</button>}
    </fieldset>)}
    <button type="button" className={buttonClass} onClick={() => setItems((current) => [...current, newItem()])}>지출 항목 추가</button>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <div className="flex flex-wrap gap-2"><button type="submit" className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">분할 분류 확인</button><button type="button" className={buttonClass} onClick={onCancel}>취소</button></div>
  </form>;
}
