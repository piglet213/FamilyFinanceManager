import { useId } from "react";
import type { ClassificationFlow, FinancialArea } from "@/lib/sparkasseImport";
import type { ClassificationDraft } from "@/lib/sparkasseReview";
import { useFamilyCategories } from "@/contexts/FamilyCategoriesContext";

const fieldClass = "mt-2 h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm";

export function ClassificationFields({ draft, onChange, expenseOnly = false }: { draft: ClassificationDraft; onChange: (draft: ClassificationDraft) => void; expenseOnly?: boolean }) {
  const { categories, subcategories } = useFamilyCategories();
  const listId = useId();
  const category = categories.find((item) => item.name === draft.category);
  const familyCategories = draft.area === "family" ? categories : [];
  const familySubcategories = draft.area === "family" && category ? subcategories.filter((item) => item.category_id === category.id) : [];
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      {!expenseOnly && <label className="min-w-0 text-sm font-medium">거래 유형<select className={fieldClass} value={draft.flow} onChange={(event) => onChange({ ...draft, flow: event.target.value as ClassificationFlow })}><option value="expense">지출</option><option value="income">수입</option><option value="transfer">계좌이동·상환</option><option value="excluded">집계 제외</option></select></label>}
      <label className="min-w-0 text-sm font-medium">재정 영역<select className={fieldClass} value={draft.area} onChange={(event) => onChange({ ...draft, area: event.target.value as FinancialArea })}><option value="family">가족 생활비</option><option value="rental">임대 부동산</option><option value="finance">금융·자산</option></select></label>
      <label className="min-w-0 text-sm font-medium">대분류<input className={fieldClass} list={`${listId}-categories`} placeholder={expenseOnly ? "예: 여행" : undefined} value={draft.category} onChange={(event) => onChange({ ...draft, category: event.target.value })} /></label>
      <datalist id={`${listId}-categories`}>{familyCategories.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <label className="min-w-0 text-sm font-medium">소분류<input className={fieldClass} list={`${listId}-subcategories`} placeholder={expenseOnly ? "예: 항공권" : undefined} value={draft.subcategory} onChange={(event) => onChange({ ...draft, subcategory: event.target.value })} /></label>
      <datalist id={`${listId}-subcategories`}>{familySubcategories.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      {draft.area === "rental" && <label className="min-w-0 text-sm font-medium sm:col-span-2">관련 부동산<input className={fieldClass} value={draft.property} onChange={(event) => onChange({ ...draft, property: event.target.value })} /></label>}
    </div>
    {draft.flow === "income" && <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.countsAsRegularIncome} onChange={(event) => onChange({ ...draft, countsAsRegularIncome: event.target.checked })} className="size-4 accent-[var(--primary)]" /> 정기수입으로 분류</label>}
  </>;
}
