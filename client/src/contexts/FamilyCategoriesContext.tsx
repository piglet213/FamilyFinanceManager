import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";

type Family = { id: string; name: string };
export type FamilyCategory = { id: string; name: string; family_id: string };
export type FamilySubcategory = { id: string; name: string; family_id: string; category_id: string };

function configureClient(): { client: SupabaseClient | null; error: string | null } {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { client: null, error: "Supabase URL과 공개 키가 설정되지 않았습니다. 설정 안내를 확인해 주세요." };
  try {
    return { client: createClient(url, key, { auth: { flowType: "pkce" } }), error: null };
  } catch (error) {
    return { client: null, error: error instanceof Error ? `Supabase 설정 오류: ${error.message}` : "Supabase 설정이 올바르지 않습니다." };
  }
}

type FamilyCategoriesContextValue = {
  client: SupabaseClient | null;
  configError: string | null;
  session: Session | null;
  authLoading: boolean;
  authError: string | null;
  families: Family[];
  familyId: string;
  setFamilyId: (id: string) => void;
  familiesLoading: boolean;
  familiesError: string | null;
  categories: FamilyCategory[];
  subcategories: FamilySubcategory[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  refresh: () => Promise<unknown>;
};

const FamilyCategoriesContext = createContext<FamilyCategoriesContextValue | null>(null);

export function FamilyCategoriesProvider({ children }: { children: ReactNode }) {
  const { client, error: configError } = useMemo(configureClient, []);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(!!client);
  const [authError, setAuthError] = useState<string | null>(null);
  const [selectedFamilyId, setFamilyId] = useState("");

  useEffect(() => {
    if (!client) return;
    let active = true;
    let receivedAuthEvent = false;
    const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
      if (active) {
        receivedAuthEvent = true;
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") setAuthError(null);
        setSession(nextSession);
      }
    });
    void (async () => {
      const { error: initializationError } = await client.auth.initialize();
      const { data, error } = await client.auth.getSession();
      if (!active) return;
      if (initializationError) setAuthError(`로그인을 완료하지 못했습니다: ${initializationError.message}`);
      else if (error) setAuthError(error.message);
      else if (!data.session && new URLSearchParams(window.location.search).has("code")) {
        setAuthError("로그인 정보를 확인하지 못했습니다. 같은 브라우저와 주소에서 다시 로그인해 주세요.");
      }
      if (!error && !receivedAuthEvent) setSession(data.session);
      setAuthLoading(false);
    })().catch((error: unknown) => {
      if (active) { setAuthError(error instanceof Error ? error.message : "로그인 상태를 확인하지 못했습니다."); setAuthLoading(false); }
    });
    return () => { active = false; subscription.subscription.unsubscribe(); };
  }, [client]);

  const userId = session?.user.id;
  const familiesQuery = useQuery({
    queryKey: ["family-categories", "families", userId],
    enabled: !!client && !!userId,
    queryFn: async (): Promise<Family[]> => {
      if (!client) throw new Error("Supabase 연결이 설정되지 않았습니다.");
      const { data, error } = await client.from("families").select("id,name").order("name");
      if (error) throw error;
      return data;
    },
  });
  const families = familiesQuery.data ?? [];
  const familyId = families.some((family) => family.id === selectedFamilyId) ? selectedFamilyId : families[0]?.id ?? "";
  const categoriesQuery = useQuery({
    queryKey: ["family-categories", "categories", userId, familyId],
    enabled: !!client && !!userId && !!familyId,
    queryFn: async (): Promise<{ categories: FamilyCategory[]; subcategories: FamilySubcategory[] }> => {
      if (!client) throw new Error("Supabase 연결이 설정되지 않았습니다.");
      const [categories, subcategories] = await Promise.all([
        client.from("categories").select("id,name,family_id").eq("family_id", familyId).order("name"),
        client.from("subcategories").select("id,name,family_id,category_id").eq("family_id", familyId).order("name"),
      ]);
      if (categories.error) throw categories.error;
      if (subcategories.error) throw subcategories.error;
      return { categories: categories.data, subcategories: subcategories.data };
    },
  });

  return <FamilyCategoriesContext.Provider value={{
    client, configError, session, authLoading, authError,
    families, familyId, setFamilyId,
    familiesLoading: !!userId && familiesQuery.isLoading,
    familiesError: familiesQuery.error instanceof Error ? familiesQuery.error.message : familiesQuery.error ? "가족 정보를 불러오지 못했습니다." : null,
    categories: categoriesQuery.data?.categories ?? [],
    subcategories: categoriesQuery.data?.subcategories ?? [],
    categoriesLoading: !!familyId && categoriesQuery.isLoading,
    categoriesError: categoriesQuery.error instanceof Error ? categoriesQuery.error.message : categoriesQuery.error ? "카테고리를 불러오지 못했습니다." : null,
    refresh: () => categoriesQuery.refetch({ throwOnError: true }),
  }}>{children}</FamilyCategoriesContext.Provider>;
}

export function useFamilyCategories(): FamilyCategoriesContextValue {
  const context = useContext(FamilyCategoriesContext);
  if (!context) throw new Error("FamilyCategoriesProvider가 필요합니다.");
  return context;
}
