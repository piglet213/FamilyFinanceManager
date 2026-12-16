import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useTheme } from "@/contexts/ThemeContext";
import { decodeSparkasseCsv, parseAndClassifySparkasseCsv, SPARKASSE_FAMILY_EXPENSE_RULES, type SparkasseImportResult } from "@/lib/sparkasseImport";
import { CsvReviewCard } from "@/components/CsvReviewCard";
import { CsvRuleManager } from "@/components/CsvRuleManager";
import { FamilyCategoriesPage } from "@/components/FamilyCategoriesPage";
import { confirmClassification, createReviewRows, createUserRule, sameUserRule, summarizeReview, type ReviewRow, type UserClassificationRule } from "@/lib/sparkasseReview";
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowRightLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  FileCheck2,
  FileUp,
  Filter,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
  UploadCloud,
  Wallet,
  X,
} from "lucide-react";

const euro = (value: number) =>
  `${value.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const signedEuro = (value: number) => `${value >= 0 ? "+" : "-"}${euro(Math.abs(value))}`;

type FinancialArea = "family" | "rental" | "finance";
type TransactionKind = "income" | "expense" | "transfer";
type Classification = "auto" | "review";

type Transaction = {
  id: number;
  date: string;
  merchant: string;
  detail: string;
  amount: number;
  kind: TransactionKind;
  area: FinancialArea;
  category: string;
  subcategory: string;
  property?: string;
  classification: Classification;
};

type Property = {
  id: number;
  name: string;
  address: string;
  units: string;
  rent: number;
  expenses: number;
  loan: number;
  status: string;
  nextDue: string;
  breakdown: { label: string; value: number; tone: "income" | "expense" | "loan" }[];
};

const transactions: Transaction[] = [
  {
    id: 1,
    date: "14.12.2026",
    merchant: "ADC Automotive Distance Control Systems",
    detail: "Lohn / Gehalt · Sparkasse",
    amount: 5391.54,
    kind: "income",
    area: "family",
    category: "근로소득",
    subcategory: "ADC 급여",
    classification: "auto",
  },
  {
    id: 2,
    date: "12.12.2026",
    merchant: "LIDL SAGT DANKE",
    detail: "Max-Hilsenbeck-Straße 4 · Debitkarte",
    amount: -26.94,
    kind: "expense",
    area: "family",
    category: "식료품",
    subcategory: "생활식품",
    classification: "auto",
  },
  {
    id: 3,
    date: "11.12.2026",
    merchant: "TK MAXX",
    detail: "Apple Pay · Düsseldorf",
    amount: -19.99,
    kind: "expense",
    area: "family",
    category: "쇼핑·온라인 구매",
    subcategory: "의류·생활용품",
    classification: "auto",
  },
  {
    id: 4,
    date: "11.12.2026",
    merchant: "Mol.CBV E DE",
    detail: "VISA Debit · Italia",
    amount: -89,
    kind: "expense",
    area: "family",
    category: "외식·여가",
    subcategory: "해외 결제",
    classification: "review",
  },
  {
    id: 5,
    date: "10.12.2026",
    merchant: "Avarda Bank AB",
    detail: "MasterCard 결제 · 온라인 이체",
    amount: -2592.96,
    kind: "transfer",
    area: "finance",
    category: "카드대금",
    subcategory: "신용카드 상환",
    classification: "auto",
  },
  {
    id: 6,
    date: "07.12.2026",
    merchant: "BHW Bausparkasse AG",
    detail: "Folgelastschrift · 저축",
    amount: -880,
    kind: "transfer",
    area: "finance",
    category: "저축·투자",
    subcategory: "주택저축",
    classification: "auto",
  },
  {
    id: 7,
    date: "05.12.2026",
    merchant: "Celina Theismann",
    detail: "Miete · 임대수입 · Sparkasse",
    amount: 1000,
    kind: "income",
    area: "rental",
    category: "임대수입",
    subcategory: "월세",
    property: "Blaustein · Bahnhofstraße",
    classification: "auto",
  },
  {
    id: 8,
    date: "03.12.2026",
    merchant: "ALDI SE & CO. KG",
    detail: "Blaustein · Apple Pay",
    amount: -42.99,
    kind: "expense",
    area: "family",
    category: "식료품",
    subcategory: "생활식품",
    classification: "auto",
  },
  {
    id: 9,
    date: "03.12.2026",
    merchant: "Familienkasse",
    detail: "Kindergeld · 정기수입",
    amount: 518,
    kind: "income",
    area: "family",
    category: "Kindergeld",
    subcategory: "가족수당",
    classification: "auto",
  },
  {
    id: 10,
    date: "02.12.2026",
    merchant: "Amazon Payments Europe",
    detail: "Online purchase · Lastschrift",
    amount: -39.99,
    kind: "expense",
    area: "family",
    category: "쇼핑·온라인 구매",
    subcategory: "온라인 쇼핑",
    classification: "auto",
  },
  {
    id: 11,
    date: "01.12.2026",
    merchant: "Tanja Gresser",
    detail: "Betriebskosten · 임대수입",
    amount: 240,
    kind: "income",
    area: "rental",
    category: "임대수입",
    subcategory: "Betriebskosten",
    property: "Ulm · Söflinger Straße",
    classification: "auto",
  },
  {
    id: 12,
    date: "28.11.2026",
    merchant: "Hausverwaltung Süd",
    detail: "Instandhaltung · Lastschrift",
    amount: -185,
    kind: "expense",
    area: "rental",
    category: "부동산 비용",
    subcategory: "관리·수선",
    property: "Blaustein · Bahnhofstraße",
    classification: "review",
  },
];

const properties: Property[] = [
  {
    id: 1,
    name: "Blaustein · Bahnhofstraße",
    address: "Bahnhofstraße 18, 89134 Blaustein",
    units: "2세대 임대 · 1세대 확인 필요",
    rent: 2200,
    expenses: 620,
    loan: 880,
    status: "임대 중",
    nextDue: "월세 입금일 05.01.2027",
    breakdown: [
      { label: "월세", value: 2200, tone: "income" },
      { label: "Betriebskosten", value: 320, tone: "income" },
      { label: "관리·보험", value: 620, tone: "expense" },
      { label: "대출 상환", value: 880, tone: "loan" },
    ],
  },
  {
    id: 2,
    name: "Ulm · Söflinger Straße",
    address: "Söflinger Straße 72, 89077 Ulm",
    units: "1세대 임대 · 정상",
    rent: 1200,
    expenses: 310,
    loan: 540,
    status: "임대 중",
    nextDue: "월세 입금일 03.01.2027",
    breakdown: [
      { label: "월세", value: 1200, tone: "income" },
      { label: "Betriebskosten", value: 240, tone: "income" },
      { label: "관리·보험", value: 310, tone: "expense" },
      { label: "대출 상환", value: 540, tone: "loan" },
    ],
  },
];

const cashflow12 = [
  { month: "01월", income: 8620, expense: 5820 },
  { month: "02월", income: 8840, expense: 6150 },
  { month: "03월", income: 9010, expense: 5940 },
  { month: "04월", income: 8760, expense: 6320 },
  { month: "05월", income: 9220, expense: 6480 },
  { month: "06월", income: 9110, expense: 6010 },
  { month: "07월", income: 8950, expense: 6260 },
  { month: "08월", income: 9340, expense: 6550 },
  { month: "09월", income: 9180, expense: 6040 },
  { month: "10월", income: 9410, expense: 6720 },
  { month: "11월", income: 8980, expense: 6210 },
  { month: "12월", income: 8943, expense: 6040 },
];

const navItems = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/transactions", label: "거래내역", icon: ArrowRightLeft },
  { href: "/csv-import", label: "CSV 가져오기", icon: FileUp },
  { href: "/properties", label: "임대 부동산", icon: Building2 },
  { href: "/accounts", label: "계좌", icon: Landmark },
  { href: "/budgets", label: "예산", icon: BarChart3 },
  { href: "/categories", label: "카테고리", icon: Tags },
];
const mobileNavItems = [navItems[0], navItems[1], navItems[2], navItems[3]];

function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-card">
        <BarChart3 className="size-5" />
      </div>
      <div>
        <div className="font-semibold tracking-tight">Family Finance</div>
        <div className="text-xs text-muted-foreground">가족 가계부</div>
      </div>
    </div>
  );
}

function DemoBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
      <Sparkles className="size-3" /> DEMO · 샘플 데이터
    </span>
  );
}

function AppShell({
  children,
  title,
  subtitle,
  onAdd,
}: {
  children: ReactNode;
  title: string;
  subtitle: string;
  onAdd: () => void;
}) {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-[#17212B] text-slate-100 lg:flex">
        <div className="p-6"><Logo /></div>
        <div className="px-4"><DemoBadge /></div>
        <nav className="mt-8 flex-1 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${active ? "bg-white/12 text-white" : "text-slate-400 hover:bg-white/8 hover:text-white"}`}
              >
                <Icon className="size-4" />{item.label}
              </Link>
            );
          })}
        </nav>
        <div className="m-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-xs font-semibold text-white">이번 달 검토 필요</div>
          <div className="mt-2 text-2xl font-semibold">12건</div>
          <div className="mt-1 text-xs leading-5 text-slate-400">거래를 한 번 분류하면 다음부터 자동으로 처리돼요.</div>
          <Link href="/transactions" className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">거래 검토하기</Link>
        </div>
        <div className="border-t border-white/10 p-3">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400 hover:bg-white/8 hover:text-white"><Settings className="size-4" /> 설정</button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
          <div className="flex h-20 items-center justify-between px-4 sm:px-6 lg:px-10">
            <div className="flex items-center gap-3">
              <button aria-label="메뉴" onClick={() => setMobileOpen(true)} className="rounded-xl p-2 hover:bg-muted lg:hidden"><Menu className="size-5" /></button>
              <div>
                <div className="text-xs font-medium text-muted-foreground">MONDAY · 14.12.2026</div>
                <h1 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">{title}</h1>
                <p className="hidden text-xs text-muted-foreground sm:block">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={onAdd} className="hidden items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-card sm:flex"><Plus className="size-4" /> 거래 입력</button>
              <button aria-label="테마 전환" onClick={toggleTheme} className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted">{theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
              <button aria-label="알림" className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted"><Bell className="size-4" /></button>
              <div className="hidden size-10 place-items-center rounded-full bg-foreground text-xs font-semibold text-background sm:grid">MK</div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1480px] px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="메뉴 닫기" className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative flex h-full w-72 flex-col bg-[#17212B] p-5 text-slate-100">
            <div className="flex items-center justify-between"><Logo /><button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><X className="size-5" /></button></div>
            <div className="mt-8"><DemoBadge /></div>
            <nav className="mt-8 space-y-1">
              {navItems.map((item) => { const Icon = item.icon; return <Link onClick={() => setMobileOpen(false)} key={item.href} href={item.href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-300 hover:bg-white/10"><Icon className="size-4" />{item.label}</Link>; })}
            </nav>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-2 py-2 backdrop-blur lg:hidden">
        <div className="grid grid-cols-4 gap-1">
          {mobileNavItems.map((item) => { const Icon = item.icon; const active = location === item.href; return <Link key={item.href} href={item.href} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] ${active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground"}`}><Icon className="size-4" />{item.label}</Link>; })}
        </div>
      </nav>
    </div>
  );
}

function SectionHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return <div className="flex items-start justify-between gap-4"><div>{eyebrow && <div className="text-xs font-semibold uppercase tracking-[.16em] text-primary">{eyebrow}</div>}<h2 className="mt-1 text-base font-semibold tracking-tight sm:text-lg">{title}</h2></div>{action}</div>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-border bg-card p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}

function StatCard({ label, value, detail, tone = "default", icon }: { label: string; value: string; detail: string; tone?: "default" | "positive" | "warning"; icon: ReactNode }) {
  return <Card><div className="flex items-start justify-between"><div className="text-sm text-muted-foreground">{label}</div><div className={`grid size-9 place-items-center rounded-xl ${tone === "positive" ? "bg-primary/10 text-primary" : tone === "warning" ? "bg-orange-500/10 text-orange-600" : "bg-muted text-muted-foreground"}`}>{icon}</div></div><div className="mt-4 break-words text-2xl font-semibold tracking-tight tabular sm:text-3xl">{value}</div><div className="mt-2 text-xs text-muted-foreground">{detail}</div></Card>;
}

function AreaPill({ area }: { area: FinancialArea }) {
  const config = {
    family: { label: "가족 생활비", className: "bg-primary/10 text-primary" },
    rental: { label: "임대 부동산", className: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
    finance: { label: "금융·자산", className: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  }[area];
  return <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${config.className}`}>{config.label}</span>;
}

function ClassificationPill({ classification }: { classification: Classification }) {
  return classification === "review"
    ? <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2 py-1 text-[11px] font-semibold text-orange-700 dark:text-orange-300"><CircleHelp className="size-3" /> 검토 필요</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary"><Sparkles className="size-3" /> 자동 분류</span>;
}

function CashflowChart() {
  const max = Math.max(...cashflow12.flatMap((bar) => [bar.income, bar.expense]));
  return <div className="mt-6 overflow-hidden"><div className="grid h-56 grid-cols-12 items-end gap-1 border-b border-border px-1 sm:gap-2 sm:px-3">{cashflow12.map((bar) => <div key={bar.month} className="group flex min-w-0 flex-col items-center justify-end"><div className="flex h-44 items-end gap-0.5 sm:gap-1"><div aria-label={`${bar.month} 수입 ${euro(bar.income)}`} title={`수입 ${euro(bar.income)}`} className="w-2 rounded-t-md bg-primary/80 transition-colors group-hover:bg-primary sm:w-4" style={{ height: `${(bar.income / max) * 100}%` }} /><div aria-label={`${bar.month} 지출 ${euro(bar.expense)}`} title={`지출 ${euro(bar.expense)}`} className="w-2 rounded-t-md bg-rose-400/80 transition-colors group-hover:bg-rose-500 sm:w-4" style={{ height: `${(bar.expense / max) * 100}%` }} /></div><span className="mt-2 text-[9px] text-muted-foreground sm:text-xs">{bar.month}</span></div>)}</div><div className="mt-5 flex flex-wrap gap-5 text-xs text-muted-foreground"><span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-primary" />수입</span><span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-rose-400" />전체 지출</span><span className="ml-auto hidden sm:inline">단위: 유로 · 최근 12개월</span></div></div>;
}

function SpendingDonut() {
  const segments = [
    { label: "식료품·생활", value: "1.120,20 €", color: "bg-primary" },
    { label: "쇼핑·온라인", value: "620,40 €", color: "bg-rose-400" },
    { label: "외식·여가", value: "260,75 €", color: "bg-sky-500" },
    { label: "현금·기타", value: "138,85 €", color: "bg-orange-400" },
  ];
  return <div className="mt-6 grid items-center gap-6 sm:grid-cols-[150px_1fr]"><div className="mx-auto grid size-36 place-items-center rounded-full" style={{ background: "conic-gradient(#1e7a68 0 52%, #fb7185 52% 81%, #0ea5e9 81% 93%, #fb923c 93% 100%)" }}><div className="grid size-24 place-items-center rounded-full bg-card text-center"><div><div className="text-[11px] text-muted-foreground">가족 생활비</div><div className="mt-1 text-lg font-semibold tabular">2.140 €</div></div></div></div><div className="space-y-3">{segments.map((segment) => <div key={segment.label} className="flex items-center justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><i className={`size-2.5 shrink-0 rounded-full ${segment.color}`} /><span className="truncate">{segment.label}</span></span><span className="shrink-0 font-semibold tabular">{segment.value}</span></div>)}</div></div>;
}

function FamilyLivingCosts() {
  const rows = [{ label: "식료품·생활식품", value: 1120.2, percent: 52 }, { label: "쇼핑·온라인 구매", value: 620.4, percent: 29 }, { label: "외식·여가", value: 260.75, percent: 12 }, { label: "현금·기타", value: 138.85, percent: 7 }];
  return <Card><SectionHeader eyebrow="FAMILY LIVING" title="가족 생활비" action={<Link href="/budgets" className="text-sm font-semibold text-primary">예산 보기</Link>} /><p className="mt-1 text-sm text-muted-foreground">대출 상환·저축·계좌이동을 제외한 실제 소비입니다.</p><div className="mt-5 flex items-end justify-between gap-3"><div><div className="text-3xl font-semibold tabular">2.140,20 €</div><div className="mt-1 text-xs text-muted-foreground">12월 1일–14일 · 예산의 61%</div></div><span className="rounded-full bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-700 dark:text-orange-300">지난달 대비 +4,2%</span></div><div className="mt-6 space-y-4">{rows.map((row) => <div key={row.label}><div className="flex items-center justify-between gap-3 text-sm"><span>{row.label}</span><span className="font-semibold tabular">{euro(row.value)}</span></div><div className="mt-2 h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${row.percent}%` }} /></div></div>)}</div></Card>;
}

function RentalCashflowCard() {
  const totalRent = properties.reduce((sum, property) => sum + property.rent, 0);
  const totalExpenses = properties.reduce((sum, property) => sum + property.expenses, 0);
  const totalLoan = properties.reduce((sum, property) => sum + property.loan, 0);
  const net = totalRent - totalExpenses - totalLoan;
  return <Card><SectionHeader eyebrow="RENTAL PROPERTY" title="임대 부동산 현금흐름" action={<Link href="/properties" className="text-sm font-semibold text-primary">부동산 관리</Link>} /><p className="mt-1 text-sm text-muted-foreground">월세와 Betriebskosten에서 부동산 비용·대출 상환을 제외했어요.</p><div className="mt-5 rounded-2xl bg-primary/10 p-4"><div className="flex items-start justify-between gap-3"><div><div className="text-xs text-muted-foreground">이번 달 순현금흐름</div><div className="mt-1 text-2xl font-semibold text-primary tabular">{signedEuro(net)}</div></div><Building2 className="size-5 text-primary" /></div><div className="mt-4 grid grid-cols-3 gap-2 text-xs"><div><div className="text-muted-foreground">수입</div><div className="mt-1 font-semibold tabular">{euro(totalRent)}</div></div><div><div className="text-muted-foreground">부동산 비용</div><div className="mt-1 font-semibold tabular">{euro(totalExpenses)}</div></div><div><div className="text-muted-foreground">대출 상환</div><div className="mt-1 font-semibold tabular">{euro(totalLoan)}</div></div></div></div><div className="mt-5 space-y-3">{properties.map((property) => <div key={property.id} className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"><div className="min-w-0"><div className="truncate text-sm font-semibold">{property.name}</div><div className="mt-1 text-xs text-muted-foreground">임대수입 {euro(property.rent)} · 대출 {euro(property.loan)}</div></div><div className="shrink-0 text-right"><div className="text-sm font-semibold text-primary tabular">{signedEuro(property.rent - property.expenses - property.loan)}</div><div className="text-[11px] text-muted-foreground">순현금흐름</div></div></div>)}</div></Card>;
}

function TransactionRow({ transaction, onReview }: { transaction: Transaction; onReview: (transaction: Transaction) => void }) {
  const income = transaction.kind === "income";
  const transfer = transaction.kind === "transfer";
  return <div className="flex items-center justify-between gap-3 py-3.5"><div className="flex min-w-0 items-center gap-3"><div className={`grid size-10 shrink-0 place-items-center rounded-2xl ${income ? "bg-primary/10 text-primary" : transfer ? "bg-sky-500/10 text-sky-600" : transaction.classification === "review" ? "bg-orange-500/10 text-orange-600" : "bg-muted text-muted-foreground"}`}>{income ? <ArrowDownLeft className="size-4" /> : transfer ? <ArrowRightLeft className="size-4" /> : transaction.classification === "review" ? <CircleHelp className="size-4" /> : <ArrowUpRight className="size-4" />}</div><div className="min-w-0"><div className="truncate text-sm font-medium">{transaction.merchant}</div><div className="truncate text-xs text-muted-foreground">{transaction.date} · {transaction.detail}</div><div className="mt-1 flex flex-wrap items-center gap-1.5"><AreaPill area={transaction.area} /><span className="text-[11px] text-muted-foreground">{transaction.category} · {transaction.subcategory}</span></div></div></div><div className="shrink-0 text-right"><div className={`text-sm font-semibold tabular ${income ? "text-primary" : transfer ? "text-sky-600" : ""}`}>{signedEuro(transaction.amount)}</div><button onClick={() => onReview(transaction)} className={`mt-1 text-[11px] ${transaction.classification === "review" ? "font-semibold text-orange-600" : "text-muted-foreground"}`}>{transaction.classification === "review" ? "분류 확인" : transaction.category}</button></div></div>;
}

function RecentTransactions({ onReview }: { onReview: (transaction: Transaction) => void }) {
  return <Card><SectionHeader title="최근 거래" action={<Link href="/transactions" className="text-sm font-semibold text-primary">전체 보기</Link>} /><div className="mt-4 divide-y divide-border">{transactions.slice(0, 6).map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} onReview={onReview} />)}</div></Card>;
}

function BudgetPreview() {
  const items = [{ name: "식료품", actual: 1140, limit: 1300, color: "bg-primary" }, { name: "쇼핑·온라인", actual: 720, limit: 500, color: "bg-rose-400" }, { name: "외식·여가", actual: 280, limit: 450, color: "bg-sky-500" }];
  return <Card><SectionHeader title="이번 달 예산" action={<Link href="/budgets" className="text-sm font-semibold text-primary">관리하기</Link>} /><div className="mt-5 space-y-5">{items.map((item) => { const percentage = Math.round(item.actual / item.limit * 100); const over = item.actual > item.limit; return <div key={item.name}><div className="flex items-center justify-between gap-3 text-sm"><span>{item.name}</span><span className="tabular"><b className={over ? "text-rose-500" : ""}>{euro(item.actual)}</b><span className="text-muted-foreground"> / {euro(item.limit)}</span></span></div><div className="mt-2 h-2 rounded-full bg-muted"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, percentage)}%` }} /></div><div className={`mt-1 text-xs ${over ? "font-semibold text-rose-500" : "text-muted-foreground"}`}>{over ? `예산 초과 ${euro(item.actual - item.limit)}` : `남은 금액 ${euro(item.limit - item.actual)} · ${percentage >= 80 ? "주의" : "안전"}`}</div></div>; })}</div></Card>;
}

function AccountPreview({ toast }: { toast: (message: string) => void }) {
  return <Card><SectionHeader title="계좌 잔액" action={<Link href="/accounts" className="text-sm font-semibold text-primary">계좌 관리</Link>} /><div className="mt-5 space-y-3"><div className="flex items-center justify-between rounded-2xl bg-muted p-4"><div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Landmark className="size-5" /></div><div className="min-w-0"><div className="truncate text-sm font-semibold">Sparkasse Girokonto</div><div className="text-xs text-muted-foreground">주거래 계좌 · 확인됨</div></div></div><div className="text-right"><div className="font-semibold tabular">6.240,50 €</div><div className="text-xs text-primary">+2,4%</div></div></div><div className="flex items-center justify-between rounded-2xl border border-border p-4"><div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-sky-600"><Wallet className="size-5" /></div><div className="min-w-0"><div className="truncate text-sm font-semibold">ING-DiBa</div><div className="text-xs text-muted-foreground">보조 계좌 · 추후 지원</div></div></div><div className="text-right"><div className="font-semibold tabular">12.800,00 €</div><div className="text-xs text-muted-foreground">저축</div></div></div></div><button onClick={() => toast("계좌 확인 완료 (데모)")} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"><ShieldCheck className="size-4 text-primary" /> 계좌 확인하기</button></Card>;
}

function Dashboard({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  return <AppShell title="안녕하세요, Minok님" subtitle="이번 달, 가족 생활비와 임대 현금흐름을 함께 보여드려요." onAdd={onAdd}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><button aria-label="이전 달" className="rounded-xl border border-border bg-card p-2 hover:bg-muted"><ChevronLeft className="size-4" /></button><span className="px-2 text-sm font-semibold">2026년 12월</span><button aria-label="다음 달" className="rounded-xl border border-border bg-card p-2 hover:bg-muted"><ChevronRight className="size-4" /></button></div><div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" />모든 금액은 데모 데이터입니다</div></div>
    <div className="mt-6 grid gap-4 xl:grid-cols-[1.35fr_repeat(3,minmax(0,1fr))]"><div className="relative overflow-hidden rounded-3xl bg-foreground p-6 text-background shadow-card sm:p-8"><div className="absolute -right-12 -top-16 size-56 rounded-full bg-primary/40 blur-3xl" /><div className="relative"><div className="flex items-start justify-between gap-4"><div><div className="text-sm text-background/65">이번 달 사용 가능 금액</div><div className="mt-3 break-words text-4xl font-semibold tracking-tight tabular sm:text-5xl">4.280,40 €</div></div><span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold">안정적</span></div><div className="mt-8 border-t border-white/10 pt-4"><div className="flex justify-between text-xs text-background/65"><span>가족 예산 사용률</span><span className="font-semibold text-background">61%</span></div><div className="mt-2 h-2 rounded-full bg-white/10"><div className="h-full w-[61%] rounded-full bg-primary" /></div><div className="mt-3 text-xs text-background/55">정기수입 8.943,39 €에서 고정비와 예정 저축을 제외했어요.</div></div></div></div><StatCard label="가족 생활비" value="2.140,20 €" detail="식료품 · 쇼핑 · 외식 · 기타" tone="warning" icon={<ArrowUpRight className="size-4" />} /><StatCard label="임대 순현금흐름" value="+1.050,00 €" detail="2개 부동산 · 대출 상환 후" tone="positive" icon={<Building2 className="size-4" />} /><StatCard label="전체 금융 현금흐름" value="+2.803,19 €" detail="최근 12월 · 수입 - 전체 지출" tone="positive" icon={<ArrowDownLeft className="size-4" />} /></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]"><Card><SectionHeader eyebrow="CASH FLOW" title="최근 12개월 전체 현금흐름" action={<button onClick={() => toast("최근 12개월 추이를 표시하고 있어요. (데모)")} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">최근 12개월 <ChevronDown className="size-3" /></button>} /><CashflowChart /></Card><Card><SectionHeader eyebrow="FAMILY SPENDING" title="가족 생활비 구조" action={<Link href="/budgets" className="text-sm font-semibold text-primary">상세 보기</Link>} /><p className="mt-1 text-sm text-muted-foreground">임대 부동산·저축·계좌 이동은 제외했어요.</p><SpendingDonut /><div className="mt-5 rounded-2xl bg-muted p-3 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-foreground">인사이트</span> 식료품과 생활식품이 가족 소비의 52%입니다. 다음 CSV에서도 자동 분류돼요.</div></Card></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-2"><FamilyLivingCosts /><RentalCashflowCard /></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-2"><BudgetPreview /><AccountPreview toast={toast} /></div>
    <div className="mt-6"><RecentTransactions onReview={(transaction) => toast(`${transaction.merchant} 거래의 영역·분류를 수정할 수 있어요.`)} /></div>
  </AppShell>;
}

function TransactionEditPanel({ transaction, onCancel, onSave }: { transaction: Transaction; onCancel: () => void; onSave: (transaction: Transaction) => void }) {
  const [draft, setDraft] = useState(transaction);
  const categories = ["근로소득", "임대수입", "Kindergeld", "식료품", "쇼핑·온라인 구매", "외식·여가", ...SPARKASSE_FAMILY_EXPENSE_RULES.map((rule) => rule.category), "카드대금", "저축·투자", "부동산 비용"];
  return <Card className="mt-6 border-primary/30 bg-primary/5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-[.16em] text-primary">CLASSIFICATION EDITOR</div><h3 className="mt-1 text-lg font-semibold">{transaction.merchant} 분류 수정</h3><p className="mt-1 text-sm text-muted-foreground">잘못된 자동 분류를 바로잡으면 다음 CSV부터 같은 거래에 적용되는 프로토타입 흐름입니다.</p></div><button aria-label="분류 수정 닫기" onClick={onCancel} className="rounded-xl p-2 text-muted-foreground hover:bg-muted"><X className="size-4" /></button></div><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-medium">재정 영역<select value={draft.area} onChange={(event) => setDraft({ ...draft, area: event.target.value as FinancialArea })} className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="family">가족 생활비</option><option value="rental">임대 부동산</option><option value="finance">금융·자산</option></select></label><label className="text-sm font-medium">대분류<select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm">{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label className="text-sm font-medium">소분류<input value={draft.subcategory} onChange={(event) => setDraft({ ...draft, subcategory: event.target.value })} className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label><label className="text-sm font-medium">관련 부동산<select value={draft.property ?? ""} onChange={(event) => setDraft({ ...draft, property: event.target.value || undefined })} className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="">해당 없음</option>{properties.map((property) => <option key={property.id}>{property.name}</option>)}</select></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={draft.classification === "auto"} onChange={(event) => setDraft({ ...draft, classification: event.target.checked ? "auto" : "review" })} className="size-4 accent-[var(--primary)]" /> 자동 분류 확인 완료</label><div className="flex gap-2"><button onClick={onCancel} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">취소</button><button onClick={() => onSave(draft)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Check className="size-4" /> 분류 저장</button></div></div></Card>;
}

function TransactionsPage({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  const [items, setItems] = useState(transactions);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const result = useMemo(() => items.filter((transaction) => `${transaction.merchant} ${transaction.detail} ${transaction.category} ${transaction.subcategory} ${transaction.property ?? ""}`.toLowerCase().includes(query.toLowerCase())).filter((transaction) => filter === "all" || transaction.kind === filter || (filter === "review" && transaction.classification === "review")), [filter, items, query]);
  const editing = items.find((transaction) => transaction.id === editingId);
  return <AppShell title="거래내역" subtitle="재정 영역, 부동산, 분류 상태를 한 곳에서 검토하세요." onAdd={onAdd}>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><DemoBadge /><h2 className="mt-4 text-2xl font-semibold tracking-tight">거래를 정리해 보세요</h2><p className="mt-1 text-sm text-muted-foreground">Sparkasse CSV를 매월 올리면 자동 분류 결과를 먼저 확인할 수 있어요.</p></div><div className="flex gap-2"><Link href="/csv-import" className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:bg-muted"><FileUp className="size-4" /> CSV 가져오기</Link><button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="size-4" /> 거래 입력</button></div></div>
    {editing && <TransactionEditPanel transaction={editing} onCancel={() => setEditingId(null)} onSave={(updated) => { setItems((current) => current.map((transaction) => transaction.id === updated.id ? updated : transaction)); setEditingId(null); toast(`${updated.merchant} 분류를 저장했어요. 다음 CSV부터 자동 적용됩니다.`); }} />}
    <Card className="mt-6"><div className="flex flex-col gap-3 lg:flex-row lg:items-center"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="거래처, 부동산, 메모, 카테고리 검색" className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" /></label><div className="flex gap-2 overflow-x-auto">{[{ id: "all", label: "전체" }, { id: "income", label: "수입" }, { id: "expense", label: "지출" }, { id: "transfer", label: "이체" }, { id: "review", label: "검토 필요" }].map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm ${filter === item.id ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:bg-muted"}`}>{item.label}</button>)}</div><button onClick={() => toast("재정 영역과 부동산 조건을 포함한 고급 필터는 데모입니다.")} aria-label="필터" className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground hover:bg-muted"><Filter className="size-4" /></button></div><div className="mt-6 hidden grid-cols-[.8fr_1.5fr_1.45fr_1fr_90px] gap-4 border-b border-border px-3 pb-3 text-xs font-semibold text-muted-foreground md:grid"><span>날짜</span><span>거래처</span><span>재정 영역 · 분류</span><span className="text-right">금액</span><span /></div><div className="divide-y divide-border">{result.map((transaction) => <div key={transaction.id} className="group flex flex-col gap-2 py-4 md:grid md:grid-cols-[.8fr_1.5fr_1.45fr_1fr_90px] md:items-center md:gap-4 md:px-3"><div className="text-xs text-muted-foreground">{transaction.date}</div><div className="flex min-w-0 items-center gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">{transaction.kind === "income" ? <ArrowDownLeft className="size-4 text-primary" /> : transaction.kind === "transfer" ? <ArrowRightLeft className="size-4 text-sky-600" /> : <ArrowUpRight className="size-4" />}</div><div className="min-w-0"><div className="truncate text-sm font-medium">{transaction.merchant}</div><div className="truncate text-xs text-muted-foreground">{transaction.detail}</div></div></div><div className="space-y-1"><div className="flex flex-wrap items-center gap-1.5"><AreaPill area={transaction.area} /><ClassificationPill classification={transaction.classification} /></div><div className="text-xs text-muted-foreground">{transaction.category} · {transaction.subcategory}{transaction.property ? ` · ${transaction.property}` : ""}</div></div><div className={`text-sm font-semibold tabular md:text-right ${transaction.amount > 0 ? "text-primary" : transaction.kind === "transfer" ? "text-sky-600" : ""}`}>{signedEuro(transaction.amount)}</div><div className="flex gap-2 md:justify-end"><button onClick={() => setEditingId(transaction.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted"><Pencil className="size-3" /> 수정</button></div></div>)}{result.length === 0 && <div className="grid place-items-center py-16 text-center"><Search className="size-8 text-muted-foreground/50" /><div className="mt-3 font-semibold">조건에 맞는 거래가 없어요</div><div className="mt-1 text-sm text-muted-foreground">검색어 또는 필터를 바꿔 보세요.</div><button onClick={() => { setQuery(""); setFilter("all"); }} className="mt-4 text-sm font-semibold text-primary">필터 초기화</button></div>}</div></Card>
  </AppShell>;
}

function CsvStepBar({ step }: { step: "upload" | "preview" | "review" | "done" }) {
  const steps = [{ id: "upload", label: "파일 선택" }, { id: "preview", label: "자동 분류 미리보기" }, { id: "review", label: "검토·중복 확인" }, { id: "done", label: "가져오기 완료" }];
  const current = steps.findIndex((item) => item.id === step);
  return <div className="grid grid-cols-4 gap-2">{steps.map((item, index) => <div key={item.id} className="min-w-0"><div className={`flex items-center gap-2 text-xs font-semibold ${index <= current ? "text-primary" : "text-muted-foreground"}`}><span className={`grid size-7 shrink-0 place-items-center rounded-full border ${index < current ? "border-primary bg-primary text-primary-foreground" : index === current ? "border-primary text-primary" : "border-border"}`}>{index < current ? <Check className="size-3.5" /> : index + 1}</span><span className="hidden truncate sm:block">{item.label}</span></div>{index < steps.length - 1 && <div className={`ml-7 mt-2 h-0.5 ${index < current ? "bg-primary" : "bg-muted"}`} />}</div>)}</div>;
}

function CsvImportPage({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  const [step, setStep] = useState<"upload" | "preview" | "review" | "done">("upload");
  const [fileName, setFileName] = useState("");
  const [importResult, setImportResult] = useState<SparkasseImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [rules, setRules] = useState<UserClassificationRule[]>([]);
  const nextRuleId = useRef(1);
  const summary = summarizeReview(rows);
  const previewRows = rows.slice(0, 5).map(({ transaction, classificationConfirmed, manuallyConfirmed, userRuleApplied, duplicateDecision, allocations }, index) => ({
    rowId: index,
    date: transaction.bookingDate.split("-").reverse().join("."),
    merchant: transaction.merchant,
    amount: `${transaction.amountCents >= 0 ? "+" : "-"}${euro(Math.abs(transaction.amountCents) / 100)}`,
    category: allocations.length && classificationConfirmed ? `카드대금 · ${allocations.length}개 지출로 분할` : `${transaction.category} · ${transaction.area === "rental" ? "임대 부동산" : transaction.area === "finance" ? "금융·자산" : "가족 생활비"}`,
    status: duplicateDecision === "exclude" ? "제외됨" : duplicateDecision === "pending" ? "중복 가능" : !classificationConfirmed ? "검토 필요" : manuallyConfirmed ? "직접 확인" : userRuleApplied ? "사용자 규칙 적용" : "자동 분류",
  }));
  const parseImportedText = (text: string, name: string) => {
    try {
      const parsed = parseAndClassifySparkasseCsv(text);
      setImportResult(parsed);
      setRows(createReviewRows(parsed.transactions, rules));
      setImportError(parsed.errors.length > 0 ? `${parsed.errors.length}건을 읽지 못했습니다: ${parsed.errors.join(" / ")}` : null);
      setFileName(name);
      setStep("preview");
      toast(`${name}을(를) 읽었어요. 자동 분류 결과를 확인해 주세요.`);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "CSV 파일을 읽지 못했습니다.");
      setStep("upload");
    }
  };
  const selectFile = async (file?: File) => {
    if (!file) return;
    try {
      parseImportedText(decodeSparkasseCsv(await file.arrayBuffer()), file.name);
    } catch (error) {
      setImportError(error instanceof Error ? `파일을 읽지 못했습니다: ${error.message}` : "파일을 읽지 못했습니다.");
    }
  };
  const useDemoFile = () => {
    const demoCsv = [
      '"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"',
      '"";"14.12.26";"14.12.26";"LOHN  GEHALT";"Lohn/Gehalt";"";"";"demo-adc-1";"";"";"";"ADC Automotive Distance Control Systems GmbH";"";"";"5.391,54";"EUR";"Umsatz gebucht"',
      '"";"12.12.26";"12.12.26";"KARTENZAHLUNG";"";"";"";"demo-lidl-1";"";"";"";"LIDL SAGT DANKE/Ulm/DE";"";"";"-26,94";"EUR";"Umsatz gebucht"',
      '"";"11.12.26";"11.12.26";"KARTENZAHLUNG";"";"";"";"demo-unknown-1";"";"";"";"Unbekannter Händler/Ulm/DE";"";"";"-89,00";"EUR";"Umsatz gebucht"',
      '"";"11.12.26";"11.12.26";"KARTENZAHLUNG";"";"";"";"demo-unknown-1";"";"";"";"Unbekannter Händler/Ulm/DE";"";"";"-89,00";"EUR";"Umsatz gebucht"',
      '"";"01.12.26";"01.12.26";"GUTSCHRIFT UEBERWEISUNG";"Betriebskosten";"";"";"demo-tanja-1";"";"";"";"Tanja Gresser";"";"";"191,00";"EUR";"Umsatz gebucht"',
      '"";"14.12.26";"14.12.26";"ONLINE-UEBERWEISUNG";"MasterCard 12.2026";"";"";"demo-avarda-1";"";"";"";"Avarda Bank AB";"";"";"-2.592,96";"EUR";"Umsatz gebucht"',
    ].join("\n");
    parseImportedText(demoCsv, "Sparkasse_2026-12-demo.csv");
  };
  return <AppShell title="CSV 가져오기" subtitle="매월 Sparkasse 파일을 업로드하고 자동 분류 결과를 확인하세요." onAdd={onAdd}>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><DemoBadge /><h2 className="mt-4 text-2xl font-semibold tracking-tight">Sparkasse CSV 가져오기</h2><p className="mt-1 text-sm text-muted-foreground">실제 파일은 저장하지 않는 UI 프로토타입입니다. 샘플 데이터로 전체 흐름을 확인할 수 있어요.</p></div><div className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">은행 연결 없음 · 데모 전용</div></div>
    <CsvRuleManager rules={rules} onChange={(updated) => setRules((current) => current.map((rule) => rule.id === updated.id ? updated : rule))} onDelete={(id) => setRules((current) => current.filter((rule) => rule.id !== id))} />
    <Card className="mt-6"><CsvStepBar step={step} />
      {step === "upload" && <div className="mt-8"><label htmlFor="sparkasse-file" className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-primary/5 px-6 py-12 text-center transition-colors hover:border-primary/60 hover:bg-primary/10"><div className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><UploadCloud className="size-7" /></div><div className="mt-4 text-lg font-semibold">Sparkasse CSV 파일을 선택하세요</div><div className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">파일을 이 영역에 놓거나 선택 버튼을 눌러 주세요. CSV 열 매핑과 중복 거래를 다음 단계에서 확인합니다.</div><span className="mt-5 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">파일 선택</span><input id="sparkasse-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void selectFile(event.target.files?.[0])} /></label>{importError && <div role="alert" className="mt-4 rounded-2xl border border-orange-300/50 bg-orange-500/5 p-3 text-sm text-orange-700 dark:text-orange-300">{importError}</div>}<div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4"><div><div className="text-sm font-semibold">파일 없이 흐름 먼저 보기</div><div className="mt-1 text-xs text-muted-foreground">합성 Sparkasse CSV로 실제 파싱·분류 흐름을 확인합니다.</div></div><button onClick={useDemoFile} className="rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">샘플 CSV 사용</button></div></div>}
      {step === "preview" && <div className="mt-8"><div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><div className="text-sm text-muted-foreground">선택한 파일</div><div className="mt-1 flex items-center gap-2 break-all font-semibold"><FileCheck2 className="size-4 shrink-0 text-primary" />{fileName}</div></div><button onClick={() => setStep("upload")} className="rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">다른 파일 선택</button></div>{importError && <p role="alert" className="mt-4 break-words text-sm text-orange-700 dark:text-orange-300">{importError}</p>}<div className="mt-5 grid gap-3 sm:grid-cols-4"><StatCard label="총 거래" value={`${importResult?.summary.total ?? 0}건`} detail="읽은 행 및 오류 포함" icon={<FileUp className="size-4" />} /><StatCard label="완료 가능" value={`${summary.ready}건`} detail="자동 또는 직접 분류" tone="positive" icon={<Sparkles className="size-4" />} /><StatCard label="보류" value={`${summary.pending}건`} detail="분류 또는 중복 결정 필요" tone="warning" icon={<CircleHelp className="size-4" />} /><StatCard label="제외" value={`${summary.excluded}건`} detail="중복으로 제외" icon={<ArrowRightLeft className="size-4" />} /></div><ImportPreviewTable rows={previewRows} /><div className="mt-5 flex justify-end"><button onClick={() => setStep("review")} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">검토 화면으로 이동 <ChevronRight className="size-4" /></button></div></div>}
      {step === "review" && <div className="mt-8">
        <div className="rounded-2xl border border-orange-300/50 bg-orange-500/5 p-4" aria-live="polite">
          <div className="font-semibold">완료 가능 {summary.ready}건 · 보류 {summary.pending}건 · 제외 {summary.excluded}건</div>
          <p className="mt-1 text-sm text-muted-foreground">모든 거래의 추천과 이유를 확인하고 수정할 수 있습니다. 미분류와 중복 미결정 거래는 보류됩니다.</p>
        </div>
        {importError && <p role="alert" className="mt-4 break-words text-sm text-orange-700 dark:text-orange-300">{importError}</p>}
        <div className="mt-5 space-y-3">{rows.map((row, index) => <CsvReviewCard
          key={index}
          row={row}
          matchingRows={row.transaction.isDuplicate ? rows.slice(0, index).filter((other) => other.transaction.fingerprint === row.transaction.fingerprint) : []}
          onChange={(updated) => setRows((current) => current.map((item, itemIndex) => itemIndex === index ? updated : item))}
          onConfirm={(currentRow, draft, scope) => {
            const updated = confirmClassification(currentRow, draft);
            if (scope !== "once") {
              const rule = createUserRule(nextRuleId.current, currentRow.transaction, scope, draft);
              if (rules.some((existing) => sameUserRule(existing, rule))) {
                toast("같은 규칙이 이미 있습니다. 이번 거래만 확인했어요.");
              } else {
                nextRuleId.current += 1;
                const nextRules = [...rules, rule];
                setRules(nextRules);
                toast(createReviewRows([currentRow.transaction], nextRules)[0]?.conflictingRules.length ? "규칙이 추가되었지만 다른 규칙과 충돌합니다. 다음 CSV에서 검토해 주세요." : "임시 규칙을 추가했습니다. 다음 CSV부터 적용됩니다.");
              }
            }
            setRows((current) => current.map((item, itemIndex) => itemIndex === index ? updated : item));
          }}
        />)}</div>
        {rows.length === 0 && <p className="mt-5 text-sm text-muted-foreground">검토할 거래가 없습니다.</p>}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted p-4">
          <p className="text-sm">자동 또는 직접 분류한 {summary.ready}건만 데모 완료에 포함됩니다. 실제 저장은 하지 않습니다.</p>
          <div className="flex flex-wrap gap-2"><button onClick={() => setStep("preview")} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-background">미리보기로 돌아가기</button><button disabled={summary.ready === 0} onClick={() => setStep("done")} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Check className="size-4" /> {summary.ready}건 데모 확인</button></div>
        </div>
      </div>}
      {step === "done" && <div className="mt-8 grid place-items-center rounded-3xl bg-primary/5 px-6 py-14 text-center"><div className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-8" /></div><div className="mt-5 text-xl font-semibold">데모 검토를 완료했어요</div><div className="mt-2 max-w-md text-center text-sm leading-6 text-muted-foreground">완료 가능 {summary.ready}건 · 보류 {summary.pending}건 · 제외 {summary.excluded}건. 실제 거래와 분류 규칙은 저장되지 않으며 거래내역에도 추가되지 않습니다.</div><div className="mt-6 flex flex-wrap justify-center gap-2"><button onClick={() => setStep("review")} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">검토로 돌아가기</button><button onClick={() => { setStep("upload"); setFileName(""); setImportResult(null); setRows([]); setImportError(null); }} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">새 CSV 업로드</button></div></div>}
    </Card>
  </AppShell>;
}

function ImportPreviewTable({ rows }: { rows: { rowId: number; date: string; merchant: string; amount: string; category: string; status: string }[] }) {
  return <div className="mt-6 overflow-hidden rounded-2xl border border-border"><div className="border-b border-border bg-muted/60 px-4 py-3 text-sm font-semibold">분류 미리보기 <span className="ml-1 text-xs font-normal text-muted-foreground">최대 5건 표시</span></div><div className="divide-y divide-border">{rows.map((row) => <div key={row.rowId} className="grid gap-2 px-4 py-3 sm:grid-cols-[100px_1.2fr_1fr_130px]"><div className="text-xs text-muted-foreground">{row.date}</div><div className="min-w-0"><div className="truncate text-sm font-medium">{row.merchant}</div><div className="text-xs text-muted-foreground">{row.amount}</div></div><div className="break-words text-sm text-muted-foreground">{row.category}</div><div><span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${row.status === "검토 필요" ? "bg-orange-500/10 text-orange-700 dark:text-orange-300" : row.status === "중복 가능" ? "bg-sky-500/10 text-sky-700 dark:text-sky-300" : "bg-primary/10 text-primary"}`}>{row.status}</span></div></div>)}</div></div>;
}

function AccountsPage({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  const accounts = [{ name: "Sparkasse Girokonto", sub: "주거래 계좌 · DE•• 0044", value: 6240.5, icon: Landmark, color: "bg-primary/10 text-primary" }, { name: "ING-DiBa Tagesgeld", sub: "보조 계좌 · DE•• 8192", value: 12800, icon: Wallet, color: "bg-sky-500/10 text-sky-600" }, { name: "MasterCard Debit", sub: "카드 계정 · •••• 3190", value: -420.8, icon: CreditCard, color: "bg-orange-500/10 text-orange-600" }];
  return <AppShell title="계좌" subtitle="현재는 Sparkasse를 주거래 계좌로 보고 ING는 보조 계좌로 준비합니다." onAdd={onAdd}><div className="flex flex-wrap items-end justify-between gap-4"><div><DemoBadge /><h2 className="mt-4 text-2xl font-semibold tracking-tight">계좌 한눈에 보기</h2><p className="mt-1 text-sm text-muted-foreground">모든 값은 프로토타입용 합성 데이터입니다.</p></div><button onClick={() => toast("새 계좌 추가는 프로토타입 상태예요.")} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:bg-muted"><Plus className="size-4" /> 계좌 추가</button></div><div className="mt-6 grid gap-4 md:grid-cols-3"><StatCard label="전체 잔액" value="18.619,70 €" detail="3개 계좌 · 데모 합계" tone="positive" icon={<Wallet className="size-4" />} /><StatCard label="이번 달 변동" value="+1.240,20 €" detail="지난달 대비" tone="positive" icon={<ArrowDownLeft className="size-4" />} /><StatCard label="확인 필요" value="1건" detail="MasterCard 마지막 확인 12일 전" tone="warning" icon={<CircleHelp className="size-4" />} /></div><Card className="mt-6"><SectionHeader title="연결된 계좌" action={<button onClick={() => toast("모든 계좌가 최신 상태입니다. (데모)")} className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><ShieldCheck className="size-4" /> 모두 확인</button>} /><div className="mt-5 grid gap-4 lg:grid-cols-3">{accounts.map((account) => { const Icon = account.icon; return <div key={account.name} className="rounded-2xl border border-border p-5"><div className="flex items-start justify-between"><div className={`grid size-11 place-items-center rounded-2xl ${account.color}`}><Icon className="size-5" /></div><button onClick={() => toast(`${account.name} 설정 메뉴를 열었습니다.`)} aria-label="계좌 메뉴" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"><MoreHorizontal className="size-4" /></button></div><div className="mt-5 text-sm font-semibold">{account.name}</div><div className="mt-1 text-xs text-muted-foreground">{account.sub}</div><div className={`mt-6 text-2xl font-semibold tabular ${account.value < 0 ? "text-rose-500" : ""}`}>{signedEuro(account.value)}</div><div className="mt-5 flex items-center gap-2 text-xs text-primary"><Check className="size-3.5" /> 마지막 확인 14.12.2026</div></div>; })}</div></Card><Card className="mt-6"><div className="flex flex-wrap items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><FileUp className="size-5" /></div><div><div className="font-semibold">Sparkasse CSV 가져오기</div><div className="mt-1 text-sm text-muted-foreground">월별 은행 파일을 올려 거래 분류와 현금흐름을 업데이트합니다.</div></div><Link href="/csv-import" className="ml-auto rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">파일 선택</Link></div></Card></AppShell>;
}

function BudgetsPage({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  const rows = [{ name: "식료품·생활식품", actual: 3816.17, limit: 4200, note: "안전", tone: "primary" }, { name: "쇼핑·온라인 구매", actual: 3363.4, limit: 2800, note: "초과", tone: "rose" }, { name: "외식·여가식비", actual: 902.75, limit: 1200, note: "안전", tone: "sky" }, { name: "현금·기타", actual: 1167.09, limit: 1000, note: "주의", tone: "orange" }];
  return <AppShell title="예산" subtitle="가족 생활비의 80%·100% 기준과 임대 비용을 분리해서 봅니다." onAdd={onAdd}><div className="flex flex-wrap items-end justify-between gap-4"><div><DemoBadge /><h2 className="mt-4 text-2xl font-semibold tracking-tight">카테고리별 예산</h2><p className="mt-1 text-sm text-muted-foreground">실제 소비만 가족 생활비 예산에 반영하고 자산 이동은 제외합니다.</p></div><button onClick={() => toast("새 예산 카테고리 추가는 데모입니다.")} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="size-4" /> 예산 추가</button></div><div className="mt-6 grid gap-4 md:grid-cols-3"><StatCard label="이번 달 한도" value="9.200,00 €" detail="4개 카테고리" icon={<Tags className="size-4" />} /><StatCard label="현재 사용" value="9.249,41 €" detail="100%를 조금 넘었어요" tone="warning" icon={<ArrowUpRight className="size-4" />} /><StatCard label="남은 한도" value="-49,41 €" detail="쇼핑 예산 재조정 권장" tone="warning" icon={<CircleHelp className="size-4" />} /></div><Card className="mt-6"><div className="flex items-center justify-between"><div><h3 className="font-semibold">진행 현황</h3><p className="mt-1 text-sm text-muted-foreground">카테고리별 실제 지출과 계획</p></div><button onClick={() => toast("예산 기준은 다음 단계에서 저장합니다.")} className="rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">기준 편집</button></div><div className="mt-6 space-y-7">{rows.map((row) => { const percentage = Math.round(row.actual / row.limit * 100); const color = row.tone === "rose" ? "bg-rose-400" : row.tone === "orange" ? "bg-orange-400" : row.tone === "sky" ? "bg-sky-500" : "bg-primary"; return <div key={row.name}><div className="flex flex-wrap items-center justify-between gap-2"><div className="font-medium">{row.name}</div><div className="text-sm tabular"><b>{euro(row.actual)}</b><span className="text-muted-foreground"> / {euro(row.limit)}</span></div></div><div className="mt-3 h-3 rounded-full bg-muted"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, percentage)}%` }} /></div><div className="mt-2 flex items-center justify-between text-xs"><span className={percentage >= 100 ? "font-semibold text-rose-500" : percentage >= 80 ? "font-semibold text-orange-600" : "text-primary"}>{row.note} · {percentage}% 사용</span><span className="text-muted-foreground">{percentage >= 100 ? `초과 ${euro(row.actual - row.limit)}` : `남은 금액 ${euro(row.limit - row.actual)}`}</span></div></div>; })}</div></Card></AppShell>;
}

function PropertiesPage({ toast, onAdd }: { toast: (message: string) => void; onAdd: () => void }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const totalRent = properties.reduce((sum, property) => sum + property.rent, 0);
  const totalExpenses = properties.reduce((sum, property) => sum + property.expenses, 0);
  const totalLoan = properties.reduce((sum, property) => sum + property.loan, 0);
  const net = totalRent - totalExpenses - totalLoan;
  return <AppShell title="임대 부동산" subtitle="부동산별 임대수입, Betriebskosten, 비용과 대출 상환을 분리해 보세요." onAdd={onAdd}><div className="flex flex-wrap items-end justify-between gap-4"><div><DemoBadge /><h2 className="mt-4 text-2xl font-semibold tracking-tight">임대 부동산 관리</h2><p className="mt-1 text-sm text-muted-foreground">실제 등기·대출 연결 없이 부동산별 현금흐름을 설계하는 화면입니다.</p></div><button onClick={() => toast("새 임대 부동산 등록은 다음 단계에서 연결됩니다.")} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="size-4" /> 부동산 추가</button></div><div className="mt-6 grid gap-4 md:grid-cols-4"><StatCard label="월 임대수입" value={euro(totalRent)} detail="월세 + Betriebskosten" tone="positive" icon={<ArrowDownLeft className="size-4" />} /><StatCard label="부동산 비용" value={euro(totalExpenses)} detail="관리·보험·수선" tone="warning" icon={<ArrowUpRight className="size-4" />} /><StatCard label="대출 상환" value={euro(totalLoan)} detail="2개 대출 · 월 상환액" icon={<CreditCard className="size-4" />} /><StatCard label="순현금흐름" value={signedEuro(net)} detail="비용·대출 상환 후" tone="positive" icon={<Building2 className="size-4" />} /></div><div className="mt-6 grid gap-5 lg:grid-cols-2">{properties.map((property) => { const propertyNet = property.rent - property.expenses - property.loan; const selected = selectedId === property.id; return <Card key={property.id} className={selected ? "border-primary/50 ring-2 ring-primary/10" : ""}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-500/10 text-violet-700 dark:text-violet-300"><Building2 className="size-5" /></div><div className="min-w-0"><div className="truncate font-semibold">{property.name}</div><div className="mt-1 truncate text-xs text-muted-foreground">{property.address}</div></div></div><span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">{property.status}</span></div><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-2xl bg-muted p-3"><div className="text-xs text-muted-foreground">임대수입</div><div className="mt-1 text-sm font-semibold text-primary tabular">{euro(property.rent)}</div></div><div className="rounded-2xl bg-muted p-3"><div className="text-xs text-muted-foreground">부동산 비용</div><div className="mt-1 text-sm font-semibold tabular">-{euro(property.expenses)}</div></div><div className="rounded-2xl bg-muted p-3"><div className="text-xs text-muted-foreground">대출 상환</div><div className="mt-1 text-sm font-semibold tabular">-{euro(property.loan)}</div></div><div className="rounded-2xl bg-primary/10 p-3"><div className="text-xs text-muted-foreground">순현금흐름</div><div className="mt-1 text-sm font-semibold text-primary tabular">{signedEuro(propertyNet)}</div></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="text-xs text-muted-foreground">{property.units} · {property.nextDue}</div><div className="flex gap-2"><Link href="/transactions" className="rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">거래내역</Link><button onClick={() => setSelectedId(selected ? null : property.id)} className="rounded-xl bg-foreground px-3 py-2 text-xs font-semibold text-background">{selected ? "상세 닫기" : "상세 보기"}</button></div></div>{selected && <div className="mt-5 border-t border-border pt-5"><div className="text-sm font-semibold">최근 월별 구성</div><div className="mt-3 space-y-3">{property.breakdown.map((row) => <div key={row.label} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><i className={`size-2.5 rounded-full ${row.tone === "income" ? "bg-primary" : row.tone === "loan" ? "bg-sky-500" : "bg-orange-400"}`} />{row.label}</span><span className={`font-semibold tabular ${row.tone === "income" ? "text-primary" : ""}`}>{row.tone === "income" ? "+" : "-"}{euro(row.value)}</span></div>)}</div><div className="mt-4 rounded-2xl bg-muted p-3 text-xs leading-5 text-muted-foreground">이 화면의 수입·비용·대출 데이터는 샘플이며, 실제 은행·대출 계정과 연결되지 않습니다.</div></div>}</Card>; })}</div></AppShell>;
}

export default function Home() {
  const [location] = useLocation();
  const { theme } = useTheme();
  const [toastText, setToastText] = useState<string | null>(null);
  const toast = (message: string) => { setToastText(message); window.setTimeout(() => setToastText(null), 2400); };
  const onAdd = () => toast("거래 입력 모달은 프로토타입 상태입니다.");
  const page = location === "/transactions" ? <TransactionsPage toast={toast} onAdd={onAdd} /> : location === "/csv-import" ? <CsvImportPage toast={toast} onAdd={onAdd} /> : location === "/properties" ? <PropertiesPage toast={toast} onAdd={onAdd} /> : location === "/accounts" ? <AccountsPage toast={toast} onAdd={onAdd} /> : location === "/budgets" ? <BudgetsPage toast={toast} onAdd={onAdd} /> : location === "/categories" ? <AppShell title="카테고리" subtitle="가족 생활비 분류를 관리합니다." onAdd={onAdd}><FamilyCategoriesPage /></AppShell> : <Dashboard toast={toast} onAdd={onAdd} />;
  return <>{page}{toastText && <div role="status" className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-medium text-background shadow-card lg:bottom-8"><Check className="size-4 text-primary" />{toastText}</div>}<div className="sr-only">테마: {theme}</div></>;
}
