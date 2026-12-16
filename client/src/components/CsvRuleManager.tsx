import { useState } from "react";
import { ClassificationFields } from "@/components/ClassificationFields";
import { describeClassification, normalizeClassification, type UserClassificationRule } from "@/lib/sparkasseReview";

const buttonClass = "rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted";

function RuleItem({ rule, onChange, onDelete }: {
  rule: UserClassificationRule;
  onChange: (rule: UserClassificationRule) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rule.classification);
  const [error, setError] = useState("");
  return <li className="min-w-0 rounded-2xl border border-border p-3">
    <p className="break-words text-sm font-semibold">규칙 {rule.id} · {rule.merchant}</p>
    <p className="mt-1 break-words text-xs text-muted-foreground">{rule.direction === "in" ? "입금" : rule.direction === "out" ? "출금" : "금액 0"} · {rule.purpose === undefined ? "거래처 일치" : `거래처와 거래 내용 일치: ${rule.purpose}`}</p>
    <p className="mt-2 break-words text-sm">{describeClassification(rule.classification)}</p>
    {editing ? <form className="mt-4" onSubmit={(event) => {
      event.preventDefault();
      try {
        onChange({ ...rule, classification: normalizeClassification(draft) });
        setEditing(false);
        setError("");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "규칙을 수정하지 못했습니다.");
      }
    }}>
      <ClassificationFields draft={draft} onChange={setDraft} />
      {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2"><button type="submit" className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">규칙 수정 확인</button><button type="button" className={buttonClass} onClick={() => { setEditing(false); setError(""); }}>취소</button></div>
    </form> : <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={buttonClass} onClick={() => { setDraft(rule.classification); setEditing(true); }}>규칙 수정</button>
      <button type="button" className={buttonClass} onClick={onDelete}>규칙 삭제</button>
    </div>}
  </li>;
}

export function CsvRuleManager({ rules, onChange, onDelete }: {
  rules: UserClassificationRule[];
  onChange: (rule: UserClassificationRule) => void;
  onDelete: (id: number) => void;
}) {
  return <details className="mt-6 rounded-2xl border border-border bg-card p-4">
    <summary className="cursor-pointer font-semibold">사용자 분류 규칙 {rules.length}개 · 데모</summary>
    <p className="mt-3 text-sm text-muted-foreground">규칙은 이 화면에만 임시로 유지됩니다. 새 CSV를 읽을 때 적용되며 현재 검토 중인 거래에는 다시 적용되지 않습니다. 새로고침하거나 화면을 벗어나면 사라집니다.</p>
    {rules.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">아직 규칙이 없습니다. 거래 분류를 확인할 때 적용 범위를 선택해 주세요.</p> :
      <ul className="mt-4 space-y-3">{rules.map((rule) => <RuleItem key={rule.id} rule={rule} onChange={onChange} onDelete={() => onDelete(rule.id)} />)}</ul>}
  </details>;
}
