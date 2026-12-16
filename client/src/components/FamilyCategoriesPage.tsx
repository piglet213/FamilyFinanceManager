import { useState, type FormEvent } from "react";
import { useFamilyCategories, type FamilyCategory, type FamilySubcategory } from "@/contexts/FamilyCategoriesContext";

const buttonClass = "rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const inputClass = "h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 text-sm";

function errorMessage(reason: unknown, fallback: string): string {
  if (typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string") return reason.message;
  return fallback;
}

function NameForm({ label, initial = "", saving, onSave, onCancel }: {
  label: string;
  initial?: string;
  saving: boolean;
  onSave: (name: string) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial);
  const [validationError, setValidationError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setValidationError("이름을 입력해 주세요."); return; }
    setValidationError("");
    if (await onSave(trimmed)) setName(onCancel ? trimmed : "");
  };
  return <form onSubmit={(event) => void submit(event)} className="space-y-2">
    <label className="block text-sm font-medium">{label}<input className={`${inputClass} mt-2`} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} disabled={saving} /></label>
    {validationError && <p role="alert" className="text-sm text-rose-600">{validationError}</p>}
    <div className="flex flex-wrap gap-2"><button disabled={saving} className={buttonClass} type="submit">{onCancel ? "변경 확인" : "추가"}</button>{onCancel && <button disabled={saving} className={buttonClass} type="button" onClick={onCancel}>취소</button>}</div>
  </form>;
}

function CategoryItem({ category, subcategories, saving, updateCategory, addSubcategory, updateSubcategory }: {
  category: FamilyCategory;
  subcategories: FamilySubcategory[];
  saving: boolean;
  updateCategory: (id: string, name: string) => Promise<boolean>;
  addSubcategory: (categoryId: string, name: string) => Promise<boolean>;
  updateSubcategory: (id: string, name: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return <li className="min-w-0 rounded-2xl border border-border p-4">
    {editing ? <NameForm label="대분류 이름" initial={category.name} saving={saving} onCancel={() => setEditing(false)} onSave={async (name) => { const success = await updateCategory(category.id, name); if (success) setEditing(false); return success; }} /> :
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="min-w-0 break-words font-semibold">{category.name}</h3><button disabled={saving} className={buttonClass} onClick={() => setEditing(true)}>대분류 수정</button></div>}
    <ul className="mt-4 space-y-3">{subcategories.map((subcategory) => <li key={subcategory.id} className="rounded-xl bg-muted p-3">
      {editingSubcategory === subcategory.id ? <NameForm label="소분류 이름" initial={subcategory.name} saving={saving} onCancel={() => setEditingSubcategory(null)} onSave={async (name) => { const success = await updateSubcategory(subcategory.id, name); if (success) setEditingSubcategory(null); return success; }} /> :
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words text-sm">{subcategory.name}</span><button disabled={saving} className={buttonClass} onClick={() => setEditingSubcategory(subcategory.id)}>소분류 수정</button></div>}
    </li>)}</ul>
    {adding ? <div className="mt-4"><NameForm label={`${category.name} 소분류 추가`} saving={saving} onCancel={() => setAdding(false)} onSave={async (name) => { const success = await addSubcategory(category.id, name); if (success) setAdding(false); return success; }} /></div> :
      <button disabled={saving} className={`${buttonClass} mt-4`} onClick={() => setAdding(true)}>소분류 추가</button>}
  </li>;
}

export function FamilyCategoriesPage() {
  const { client, configError, session, authLoading, authError, families, familyId, setFamilyId, familiesLoading, familiesError, categories, subcategories, categoriesLoading, categoriesError, refresh } = useFamilyCategories();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const perform = async (operation: () => Promise<void>): Promise<boolean> => {
    setSaving(true); setError(null); setNotice(null);
    try {
      await operation();
      await refresh();
      setNotice("가족 카테고리를 저장했습니다.");
      return true;
    } catch (reason) {
      setError(errorMessage(reason, "카테고리를 저장하지 못했습니다."));
      return false;
    } finally { setSaving(false); }
  };

  const signIn = async () => {
    if (!client) return;
    setError(null); setSaving(true);
    try {
      const { error: authFailure } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/categories` } });
      if (authFailure) throw authFailure;
    } catch (reason) {
      setError(errorMessage(reason, "Google 로그인을 시작하지 못했습니다."));
    } finally { setSaving(false); }
  };

  return <section className="rounded-3xl border border-border bg-card p-5 shadow-card sm:p-6">
    <h2 className="text-xl font-semibold">가족 생활비 카테고리</h2>
    <p className="mt-2 text-sm text-muted-foreground">가족이 공유하는 대분류와 소분류를 저장합니다. 다른 거래와 대시보드는 아직 데모입니다.</p>
    {configError && <p role="alert" className="mt-4 break-words rounded-xl bg-orange-500/10 p-3 text-sm">{configError}</p>}
    {authError && <p role="alert" className="mt-4 break-words text-sm text-rose-600">{authError}</p>}
    {error && <p role="alert" className="mt-4 break-words rounded-xl bg-rose-500/10 p-3 text-sm">{error}</p>}
    {notice && <p role="status" className="mt-4 text-sm text-primary">{notice}</p>}
    {authLoading && <p className="mt-4 text-sm">로그인 상태를 확인하는 중입니다.</p>}
    {!authLoading && client && !session && <button disabled={saving} onClick={() => void signIn()} className={`${buttonClass} mt-4`}>Google로 로그인</button>}
    {session && client && <div className="mt-4">
      <button disabled={saving} className={buttonClass} onClick={() => void (async () => {
        setError(null);
        setSaving(true);
        try {
          const { error: signOutError } = await client.auth.signOut();
          if (signOutError) throw signOutError;
        } catch (reason) {
          setError(errorMessage(reason, "로그아웃하지 못했습니다."));
        } finally { setSaving(false); }
      })()}>로그아웃</button>
      {familiesLoading && <p className="mt-4 text-sm">가족 정보를 불러오는 중입니다.</p>}
      {familiesError && <p role="alert" className="mt-4 break-words text-sm text-rose-600">{familiesError}</p>}
      {!familiesLoading && !familiesError && families.length === 0 && <p className="mt-4 text-sm">등록된 가족이 없습니다. 관리자에게 가족 구성원 등록을 요청해 주세요.</p>}
      {families.length > 0 && <>
        <label className="mt-4 block text-sm font-medium">가족<select className={`${inputClass} mt-2`} value={familyId} disabled={saving} onChange={(event) => { setFamilyId(event.target.value); setNotice(null); setError(null); }}>{families.map((family) => <option value={family.id} key={family.id}>{family.name}</option>)}</select></label>
        <p className="mt-3 text-xs text-muted-foreground">가족 구성원이 함께 수정할 수 있습니다. 이름 변경은 기존 데모 거래나 임시 분류 규칙을 자동으로 변경하지 않습니다.</p>
        {categoriesLoading && <p className="mt-4 text-sm">카테고리를 불러오는 중입니다.</p>}
        {categoriesError && <p role="alert" className="mt-4 break-words text-sm text-rose-600">{categoriesError}</p>}
        {!categoriesLoading && !categoriesError && <>
          <div className="mt-5 rounded-2xl bg-muted p-4"><NameForm label="새 대분류" saving={saving} onSave={(name) => perform(async () => {
            const { error: failure } = await client.from("categories").insert({ family_id: familyId, name }).select("id").single();
            if (failure) throw failure;
          })} /></div>
          {categories.length === 0 && <p className="mt-5 text-sm text-muted-foreground">아직 등록된 카테고리가 없습니다.</p>}
          <ul className="mt-5 space-y-3">{categories.map((category) => <CategoryItem key={category.id} category={category} subcategories={subcategories.filter((item) => item.category_id === category.id)} saving={saving}
            updateCategory={(id, name) => perform(async () => { const { error: failure } = await client.from("categories").update({ name }).eq("family_id", familyId).eq("id", id).select("id").single(); if (failure) throw failure; })}
            addSubcategory={(categoryId, name) => perform(async () => { const { error: failure } = await client.from("subcategories").insert({ family_id: familyId, category_id: categoryId, name }).select("id").single(); if (failure) throw failure; })}
            updateSubcategory={(id, name) => perform(async () => { const { error: failure } = await client.from("subcategories").update({ name }).eq("family_id", familyId).eq("id", id).select("id").single(); if (failure) throw failure; })}
          />)}</ul>
        </>}
      </>}
    </div>}
  </section>;
}
