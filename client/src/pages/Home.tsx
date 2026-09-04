import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CreditCard,
  FileSearch,
  Fuel,
  Gift,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Target,
  TrainFront,
  Trash2,
  UtensilsCrossed,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import type { LandingDestination } from "./Landing";

const categoryLabels: Record<string, string> = {
  subscription: "정기결제",
  utility: "공과금",
  grocery: "마트·배달",
  transport: "교통·모빌리티",
  dining: "외식·카페",
  shopping: "쇼핑",
  other: "기타",
};

const cardData = [
  { id: "mr-life", name: "Mr.Life", issuer: "신한카드", last: "4582", target: 300000, current: 382000, cap: 25000, used: 11700, art: "", tags: ["공과금 10%", "주유 5%", "쇼핑 5%"], categories: ["공과금", "주유", "쇼핑"], theme: "navy" },
  { id: "the-more", name: "the More", issuer: "현대카드", last: "1027", target: 500000, current: 468000, cap: 37000, used: 17100, art: "purple", tags: ["쇼핑 5%", "식음료 5%", "교통 3%"], categories: ["쇼핑", "식음료", "교통"], theme: "purple" },
  { id: "toss-everyday", name: "toss Everyday", issuer: "토스뱅크", last: "7391", target: 200000, current: 234000, cap: 17000, used: 7100, art: "dark", tags: ["정기결제 7%", "쇼핑 3%", "식음료 10%"], categories: ["정기결제", "쇼핑", "식음료"], theme: "mint" },
];
type CardData = (typeof cardData)[number];

const initialPlanned = [
  { id: "p1", merchant: "Netflix", category: "subscription" as const, amount: 17000, dueDate: "9/05" },
  { id: "p2", merchant: "이마트 왕십리점", category: "grocery" as const, amount: 68000, dueDate: "9/07" },
  { id: "p3", merchant: "서울도시가스", category: "utility" as const, amount: 45000, dueDate: "9/09" },
  { id: "p4", merchant: "배달의민족", category: "grocery" as const, amount: 32000, dueDate: "9/11" },
];

type PolicyAnalysis = {
  cardName: string;
  issuer: string;
  monthlySpendMinimum: number;
  spendPeriod: string;
  exclusions: string[];
  benefits: Array<{
    category: string;
    label: string;
    discountRate: string;
    monthlyCap: string;
    condition: string;
  }>;
  validity: string;
  caution: string;
};

const sampleTerms = `현대카드 the More 이용 안내\n전월 이용금액 50만원 이상 시 혜택이 제공됩니다.\n국내외 가맹점 이용 시 기본 1% 적립, 마트·배달·외식 업종에서는 5% 적립됩니다. 해당 업종 적립은 월 최대 15,000원이며 모빌리티 업종은 3%, 월 7,000원까지 적립됩니다.\n상품권 구매, 세금, 아파트 관리비, 대학등록금, 무이자할부 이용금액은 전월 실적 및 적립 대상에서 제외됩니다.\n카드 발급월 포함 2개월은 실적 조건 없이 혜택이 제공됩니다.`;

function won(value: number) {
  return `${value.toLocaleString("ko-KR")}원`;
}

function CardDetailModal({ card, onClose }: { card: CardData; onClose: () => void }) {
  const performance = Math.min(100, Math.round(card.current / card.target * 100));
  const isMet = card.current >= card.target;
  const remainingToTarget = Math.max(card.target - card.current, 0);
  const remainingLimit = card.cap - card.used;
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal card-detail-modal" onMouseDown={event => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">MY CARD</p><h2>{card.name}</h2><p>{card.issuer} · 카드 끝자리 {card.last}</p></div><button className="close" onClick={onClose} aria-label="카드 상세 닫기"><X size={16} /></button></div><div className="modal-body"><div className="modal-card-visual"><div className={`credit-art ${card.art}`}><span className="card-word">{card.name}</span><span className="card-chip" /><span className="card-last">•• {card.last}</span></div></div><section className="spend-status"><div className="detail-section-title"><div><h3>전월 실적</h3><p>이번 달 혜택을 받기 위한 기준이에요.</p></div><span className={`status-pill ${isMet ? "met" : "pending"}`}>{isMet ? "조건 충족" : "조금 더 필요"}</span></div><div className="spend-numbers"><strong>{won(card.current)}</strong><span>/ {won(card.target)}</span></div><div className="detail-progress"><span style={{ width: `${performance}%` }} /></div><div className="detail-progress-copy"><span>{isMet ? "혜택을 받을 수 있어요." : `${won(remainingToTarget)} 더 쓰면 혜택을 받을 수 있어요.`}</span><b>{performance}%</b></div></section><div className="detail-stats"><div><span>남은 혜택 한도</span><strong>{won(remainingLimit)}</strong></div><div><span>이번 달 사용</span><strong>{won(card.current)}</strong></div><div><span>혜택 카테고리</span><strong>{card.categories.length}개</strong></div></div><section className="benefit-detail"><div className="detail-section-title"><div><h3>받을 수 있는 혜택</h3><p>카드 약관 기준으로 정리했어요.</p></div></div><div className="benefit-detail-list">{card.tags.map((tag, index) => <div className="benefit-detail-row" key={tag}><span className="benefit-detail-icon"><BenefitIcon category={card.categories[index] ?? "기타"} /></span><strong>{tag}</strong><span>적용 중</span></div>)}</div></section></div></div></div>;
}

function MerchantIcon({ category }: { category: string }) {
  const props = { size: 16, strokeWidth: 1.8 };
  if (category === "subscription") return <Wifi {...props} />;
  if (category === "utility") return <Zap {...props} />;
  if (category === "grocery") return <ShoppingCart {...props} />;
  if (category === "transport") return <TrainFront {...props} />;
  if (category === "dining") return <UtensilsCrossed {...props} />;
  return <ShoppingBag {...props} />;
}

function BenefitIcon({ category }: { category: string }) {
  const props = { size: 14, strokeWidth: 2 };
  if (category === "쇼핑") return <ShoppingBag {...props} />;
  if (category === "주유") return <Fuel {...props} />;
  if (category === "식음료") return <UtensilsCrossed {...props} />;
  if (category === "교통") return <TrainFront {...props} />;
  if (category === "공과금") return <Zap {...props} />;
  if (category === "정기결제") return <RefreshCw {...props} />;
  return <Gift {...props} />;
}

function Sidebar({ active, setActive, mobileOpen, closeMobile }: { active: string; setActive: (tab: string) => void; mobileOpen: boolean; closeMobile: () => void }) {
  const nav = [
    { id: "overview", label: "홈", icon: LayoutDashboard },
    { id: "cards", label: "내 카드", icon: CreditCard },
    { id: "optimizer", label: "결제 추천", icon: Target },
    { id: "insights", label: "지금 할 일", icon: Sparkles },
  ];
  return (
    <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
      <div className="brand"><span className="brand-mark"><img src="/cardive-logo.png" alt="" /></span><span>Cardive</span></div>
      <p className="sidebar-copy">놓치기 쉬운 카드 혜택을<br />간단하게 챙겨보세요.</p>
      <nav className="nav-group">
        {nav.map(item => (
          <button key={item.id} className={`nav-item ${active === item.id ? "active" : ""}`} onClick={() => { setActive(item.id); closeMobile(); }}>
            <item.icon size={17} strokeWidth={1.8} />{item.label}
          </button>
        ))}
      </nav>
      <nav className="nav-group nav-secondary">
        <button className={`nav-item ${active === "connect" ? "active" : ""}`} onClick={() => { setActive("connect"); closeMobile(); }}><Landmark size={17} strokeWidth={1.8} />카드 연결</button>
        <button className="nav-item" onClick={() => { setActive("cards"); closeMobile(); }}><ListChecks size={17} strokeWidth={1.8} />약관 분석</button>
      </nav>
    </aside>
  );
}

function Metric({ label, value, sub, hero, icon }: { label: string; value: string; sub: React.ReactNode; hero?: boolean; icon: React.ReactNode }) {
  return <div className={`kpi ${hero ? "hero" : ""}`}><div className="kpi-label">{icon}{label}</div><div className="kpi-value">{value}</div><div className="kpi-sub">{sub}</div></div>;
}

function BenefitChart() {
  return <section className="panel benefit-chart-panel">
    <div className="panel-head chart-head"><div><h2 className="panel-title">카드별 혜택 한눈에 보기</h2><p className="panel-description">원형 숫자만 보면 카드 상태를 바로 알 수 있어요.</p></div><span className="chart-month">2026년 9월</span></div>
    <div className="visual-chart-grid">{cardData.map(card => { const performance = Math.min(100, Math.round(card.current / card.target * 100)); const limit = Math.round((card.cap - card.used) / card.cap * 100); return <article key={card.id} className="visual-card"><div className="visual-card-title"><strong>{card.name}</strong><span className="visual-card-status">{performance >= 100 ? "조건 충족" : "확인 필요"}</span></div><div className="visual-card-metrics"><div className="gauge-wrap"><div className="gauge" style={{ background: `conic-gradient(#4f9be8 ${performance}%, #e7eff6 0)` }}><span>{performance}%</span></div><small>실적 달성</small></div><div className="gauge-wrap"><div className="gauge" style={{ background: `conic-gradient(#9bc9eb ${limit}%, #e7eff6 0)` }}><span>{limit}%</span></div><small>남은 한도</small></div></div><div className="visual-card-caption"><b>{won(card.current)} / {won(card.target)}</b><span>{won(card.cap - card.used)} 남음</span></div></article>; })}</div>
  </section>;
}

function CardSummaries({ setActive }: { setActive: (tab: string) => void }) {
  const [selectedCard, setSelectedCard] = useState<CardData | null>(null);
  return <>
    <div className="section-top"><h2>내 카드 현황</h2><button className="button secondary-action" onClick={() => setActive("cards")}>카드별 혜택 보기 <ChevronRight size={13} /></button></div>
    <div className="cards-grid">
      {cardData.map(card => {
        const ratio = Math.min(100, Math.round(card.current / card.target * 100));
        return <button className="card-summary" key={card.id} onClick={() => setSelectedCard(card)} aria-label={`${card.name} 상세 혜택 보기`}>
          <div className={`credit-art ${card.art}`}><span className="card-word">{card.name}</span><span className="card-chip" /><span className="card-last">•• {card.last}</span></div>
          <div className="card-info"><b>{card.issuer}</b><span>이번 달</span></div>
          <div className="performance"><div className="performance-line"><span>전월 실적</span><strong>{won(card.current)} / {won(card.target)}</strong></div><div className="progress-track"><div className={`progress-fill ${card.art === "dark" ? "mint" : ""}`} style={{ width: `${ratio}%` }} /></div></div>
          <div className="card-benefit">남은 혜택 한도 <b>{won(card.cap - card.used)}</b></div>
        </button>;
      })}
    </div>
    {selectedCard && <CardDetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />}
  </>;
}

function Overview({ setActive }: { setActive: (tab: string) => void }) {
  const [weeklyPlanOpen, setWeeklyPlanOpen] = useState(false);
  return <>
    <div className="page-head home-page-head"><div><p className="eyebrow">2026년 9월</p><h1>지윤님, 이번 주 혜택을<br />더 챙겨볼까요?</h1><p className="page-copy">이미 예정된 결제만 바꿔도 받을 수 있는 혜택을 찾았어요.</p></div></div>
    <section className="home-value-card">
      <div className="home-value-copy"><span>이번 주 더 받을 수 있는 혜택</span><strong>9,990원</strong><p>예정된 결제 4건에 가장 잘 맞는 카드를 골랐어요.</p><div className="home-value-actions"><button className="button mint" onClick={() => setWeeklyPlanOpen(true)}><CalendarDays size={17} />이번 주 계획 보기</button><button className="button ghost" onClick={() => setActive("optimizer")}>결제 추천 확인 <ChevronRight size={16} /></button></div></div>
      <div className="home-next-action"><span>가장 먼저 해보세요</span><div className="home-action-icon"><Zap size={20} /></div><h2>서울도시가스는<br /><b>Mr.Life</b>로 결제하세요</h2><p>공과금 할인 한도를 가장 효율적으로 쓸 수 있어요.</p><strong>+3,800원</strong></div>
    </section>
    <div className="home-summary-grid">
      <Metric label="이번 달 받은 혜택" value="35,900원" icon={<Gift size={16} />} sub="할인과 적립을 합한 금액이에요" />
      <Metric label="아직 받을 수 있는 혜택" value="43,300원" icon={<BarChart3 size={16} />} sub="등록된 카드 3장의 남은 한도예요" />
    </div>
    <BenefitChart />
    <CardSummaries setActive={setActive} />
    {weeklyPlanOpen && <WeeklyPlanModal onClose={() => setWeeklyPlanOpen(false)} />}
  </>;
}

function CardLibrary({ openPolicy }: { openPolicy: () => void }) {
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [selectedCard, setSelectedCard] = useState<CardData | null>(null);
  const categories = ["전체", "쇼핑", "주유", "식음료", "교통", "공과금", "정기결제"];
  const filteredCards = selectedCategory === "전체" ? cardData : cardData.filter(card => card.categories.includes(selectedCategory));
  return <>
    <div className="page-head"><div><p className="eyebrow">MY CARDS</p><h1>내 카드 혜택을 한눈에 보세요.</h1><p className="page-copy">카드를 고르면 받을 수 있는 혜택을 쉽게 확인할 수 있어요.</p></div><button className="button mint" onClick={openPolicy}><Plus size={16} />카드 추가</button></div>
    <section className="category-filter-panel" aria-label="혜택 카테고리 필터"><div><h2>혜택별로 보기</h2><p>원하는 혜택을 고르면 해당 카드를 모아 보여드려요.</p></div><div className="category-filters" role="group" aria-label="혜택 카테고리 선택">{categories.map(category => <button key={category} className={`category-filter ${selectedCategory === category ? "active" : ""}`} onClick={() => setSelectedCategory(category)} aria-pressed={selectedCategory === category}>{category}</button>)}</div></section>
    <div className="filter-result"><strong>{selectedCategory === "전체" ? "내 카드 전체" : `${selectedCategory} 혜택 카드`}</strong><span>{filteredCards.length}개 카드</span></div>
    <div className="card-library">{filteredCards.map(card => <button className="library-card" key={card.id} onClick={() => setSelectedCard(card)} aria-label={`${card.name} 상세 혜택 보기`}><div className="library-head"><span className={`card-mini ${card.theme}`}>{card.name}</span><span className="version">v2026.08</span></div><h3>{card.name}</h3><p>{card.issuer} · 끝자리 {card.last}</p><div className="benefit-tags">{card.tags.map(tag => <span className="benefit-tag" key={tag}>{tag}</span>)}</div><div className="library-bottom"><span>전월 실적 {won(card.target)}</span><strong>혜택 활성</strong></div></button>)}</div>
    {selectedCard && <CardDetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />}
    <details className="policy-history"><summary><span><FileSearch size={18} /><b>분석한 카드 약관</b><small>카드 3장의 약관을 확인했어요</small></span><ChevronDown size={17} /></summary><div className="policy-history-content"><button className="text-link" onClick={openPolicy}>새 약관 분석 <ChevronRight size={13} /></button><div className="table-wrap"><table className="data-table"><thead><tr><th>카드</th><th>마지막 분석</th><th>전월 실적</th><th>주요 제외 항목</th><th>상태</th></tr></thead><tbody><tr><td>Mr.Life</td><td>2026. 8. 29.</td><td>300,000원</td><td>상품권 · 세금 · 관리비</td><td><span className="badge active"><CheckCircle2 size={11} />최신</span></td></tr><tr><td>the More</td><td>2026. 8. 24.</td><td>500,000원</td><td>무이자할부 · 등록금</td><td><span className="badge active"><CheckCircle2 size={11} />최신</span></td></tr><tr><td>toss Everyday</td><td>2026. 7. 04.</td><td>200,000원</td><td>상품권 · 선불충전</td><td><span className="badge watch"><CircleAlert size={11} />재확인 권장</span></td></tr></tbody></table></div></div></details>
  </>;
}

function Optimizer() {
  const [planned, setPlanned] = useState(initialPlanned);
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState("shopping");
  const [amount, setAmount] = useState("");
  const optimize = trpc.card.optimizeSpend.useMutation();
  const recommendations = optimize.data?.recommendations ?? [];
  const total = optimize.data?.expectedSavings ?? 0;
  const extra = optimize.data?.additionalSavings ?? 0;
  const addPlan = () => {
    const parsed = Number(amount.replace(/,/g, ""));
    if (!merchant.trim() || !parsed) return;
    optimize.reset();
    setPlanned(current => [...current, { id: `custom-${Date.now()}`, merchant: merchant.trim(), category: category as typeof initialPlanned[number]["category"], amount: parsed, dueDate: "예정" }]);
    setMerchant(""); setAmount("");
  };
  const removePlan = (id: string) => {
    optimize.reset();
    setPlanned(current => current.filter(row => row.id !== id));
  };
  return <>
    <div className="page-head"><div><p className="eyebrow">결제 추천</p><h1>어떤 카드로 결제하면<br />가장 많이 아낄까요?</h1><p className="page-copy">이미 예정된 결제만 입력하면 가장 잘 맞는 카드를 찾아드려요.</p></div></div>
    <div className="optimizer-layout"><section className="panel input-panel"><h2 className="panel-title">결제할 항목을 알려주세요</h2><p className="panel-description">날짜가 정해진 결제부터 추가하면 더 정확해요.</p><div className="input-row"><input className="field" value={merchant} onChange={e => setMerchant(e.target.value)} placeholder="어디에서 결제하나요?" /><select className="field" value={category} onChange={e => setCategory(e.target.value)}>{Object.entries(categoryLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><input className="field" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9]/g, ""))} placeholder="얼마를 결제하나요?" inputMode="numeric" /><button className="button mint add-button" onClick={addPlan}><Plus size={16} />추가</button></div><div className="planned-mini-list">{planned.map(item => <div className="planned-mini" key={item.id}><div><strong>{item.merchant}</strong><div className="merchant-meta">{categoryLabels[item.category]} · {item.dueDate}</div></div><div className="planned-mini-action"><span>{won(item.amount)}</span><button className="remove" onClick={() => removePlan(item.id)} aria-label={`${item.merchant} 삭제`}><Trash2 size={15} /></button></div></div>)}</div><button className="button optimizer-submit" disabled={optimize.isPending || planned.length === 0} onClick={() => optimize.mutate({ plannedSpends: planned })}>{optimize.isPending ? <><Sparkles size={16} className="spin" />가장 좋은 카드를 찾고 있어요</> : <><Sparkles size={16} />가장 좋은 카드 찾기</>}</button></section>
      <section className="panel optimizer-result"><div className="panel-head"><div><h2 className="panel-title">이 카드가 가장 좋아요</h2><p className="panel-description">받을 수 있는 혜택이 큰 순서예요.</p></div></div>{optimize.data ? <><div className="result-total"><span>이 계획으로 받을 수 있어요<small>지금보다 +{won(extra)}</small></span><b>{won(total)}</b></div><div className="optimized-list">{recommendations.map(item => <div className="optimized-item" key={item.id}><div className="optimized-meta"><div><strong>{item.merchant}</strong><div className="merchant-meta">{categoryLabels[item.category]} · {won(item.amount)}</div></div><div className="optimized-result"><div className="optimized-card">{item.recommendedCard}</div><div className="optimized-savings">+{won(item.expectedBenefit)}</div></div></div><p className="optimized-reason">{item.reason}</p></div>)}</div></> : <div className="optimizer-empty"><span><Sparkles size={25} /></span><h3>결제 계획을 분석해볼까요?</h3><p>왼쪽의 결제 항목을 확인하고<br />‘가장 좋은 카드 찾기’를 눌러주세요.</p></div>}</section></div>
  </>;
}

function WeeklyPlanModal({ onClose }: { onClose: () => void }) {
  const weeklyPlans = [
    { date: "9/05", day: "토", merchant: "Netflix", category: "subscription", card: "toss Everyday", amount: 17000, benefit: 1190 },
    { date: "9/07", day: "월", merchant: "이마트 왕십리점", category: "grocery", card: "the More", amount: 68000, benefit: 3400 },
    { date: "9/09", day: "수", merchant: "서울도시가스", category: "utility", card: "Mr.Life", amount: 45000, benefit: 3800 },
    { date: "9/11", day: "금", merchant: "배달의민족", category: "grocery", card: "the More", amount: 32000, benefit: 1600 },
  ];
  const totalAmount = weeklyPlans.reduce((sum, plan) => sum + plan.amount, 0);
  const totalBenefit = weeklyPlans.reduce((sum, plan) => sum + plan.benefit, 0);

  return <div className="modal-backdrop" onMouseDown={onClose}><section className="modal weekly-plan-modal" role="dialog" aria-modal="true" aria-labelledby="weekly-plan-title" onMouseDown={event => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">WEEKLY PAYMENT PLAN</p><h2 id="weekly-plan-title">9월 첫째 주 결제 계획</h2><p>예정된 결제를 추천 카드로 바꾸면 받을 수 있는 혜택이에요.</p></div><button className="close" onClick={onClose} aria-label="주간 계획 닫기"><X size={16} /></button></div><div className="modal-body"><div className="weekly-plan-summary"><div><span>이번 주 예정 결제</span><strong>{weeklyPlans.length}건 · {won(totalAmount)}</strong></div><div><span>예상 카드 혜택</span><strong>+{won(totalBenefit)}</strong></div></div><div className="weekly-plan-list">{weeklyPlans.map(plan => <article className="weekly-plan-row" key={plan.date}><time><strong>{plan.date}</strong><span>{plan.day}요일</span></time><span className="merchant-icon"><MerchantIcon category={plan.category} /></span><div><h3>{plan.merchant}</h3><p>{categoryLabels[plan.category]} · <b>{plan.card}</b>로 결제</p></div><strong>+{won(plan.benefit)}</strong></article>)}</div><button className="button mint weekly-plan-close" onClick={onClose}>계획 확인했어요 <CheckCircle2 size={16} /></button></div></section></div>;
}

function Insights() {
  const [weeklyPlanOpen, setWeeklyPlanOpen] = useState(false);
  return <>
    <div className="page-head"><div><p className="eyebrow">지금 할 일</p><h1>이번 달 혜택을 더 받으려면<br />이것부터 해보세요.</h1><p className="page-copy">받을 금액이 크고, 사라질 날짜가 가까운 혜택부터 정리했어요.</p></div><button className="button ghost" onClick={() => setWeeklyPlanOpen(true)}><CalendarDays size={16} />이번 주 계획 보기</button></div>
    <div className="insight-grid"><section className="panel"><div className="panel-head"><div><h2 className="panel-title">먼저 해보세요</h2><p className="panel-description">혜택이 큰 순서대로 정리했어요.</p></div></div><div className="insight-feed"><div className="insight-item"><span className="insight-icon"><CheckCircle2 size={18} /></span><div><h3>서울도시가스는 Mr.Life로 결제하세요</h3><p>공과금 10% 혜택의 월간 잔여 한도 3,800원이 남아 있어요. 이번 결제로 한도를 가장 효율적으로 사용합니다.</p></div><span className="insight-value">+3,800원</span></div><div className="insight-item"><span className="insight-icon amber"><Target size={18} /></span><div><h3>the More 실적이 32,000원 부족합니다</h3><p>배달의민족 32,000원을 이 카드로 결제하면 전월 실적 기준을 충족하고, 이후 마트·외식 적립이 계속 적용돼요.</p></div><span className="insight-value amber">실적 달성</span></div><div className="insight-item"><span className="insight-icon"><ReceiptText size={18} /></span><div><h3>Netflix 정기결제 카드를 변경하세요</h3><p>현재 결제 카드 대신 toss Everyday를 적용하면 7% 할인으로 월 1,190원의 혜택을 받을 수 있어요.</p></div><span className="insight-value">+1,190원</span></div><div className="insight-item"><span className="insight-icon rose"><Gift size={18} /></span><div><h3>이달의 이마트 적립 혜택을 활용하세요</h3><p>the More의 마트·배달 카테고리에 7,200원의 혜택 한도가 남아 있습니다. 9월 30일 이후에는 다음 달 조건으로 초기화됩니다.</p></div><span className="insight-value amber">7,200원 남음</span></div></div></section>
    <aside className="panel alert-panel"><div className="panel-head"><div><h2 className="panel-title">놓치기 쉬운 혜택</h2><p className="panel-description">사라지기 전에 확인해 주세요.</p></div><Bell size={18} color="#d37c15" /></div><div className="expiry"><small>D-3 · 혜택 만료 예정</small><b>Mr.Life 공과금 할인 한도</b><span>남은 3,800원 · 9월 7일 전 결제 권장</span></div><div className="expiry"><small style={{ color: "#b65a67" }}>잔여 한도 14% · 관리 필요</small><b>toss Everyday 정기결제 할인</b><span style={{ color: "#ad6570" }}>남은 2,900원 · 구독 서비스 확인</span></div></aside></div>
    {weeklyPlanOpen && <WeeklyPlanModal onClose={() => setWeeklyPlanOpen(false)} />}
  </>;
}

function Connect() {
  return <>
    <div className="page-head"><div><p className="eyebrow">MYDATA CONNECT</p><h1>카드와 소비를 연결하면 분석이 완성돼요.</h1><p className="page-copy">가맹점·업종 분류부터 실적 인정 금액과 받은 혜택까지 하나의 흐름으로 관리합니다.</p></div></div>
    <div className="connect-grid"><section className="panel connect-card connect-hero"><span className="badge" style={{ color: "#c5ddf7", background: "rgba(255,255,255,.11)" }}><ShieldCheck size={11} />안전한 마이데이터</span><h2>내 소비 데이터를<br />혜택 계산에 연결하세요.</h2><p>연결 후에는 카드사별 이용내역을 불러와 전월 실적 인정 여부와 할인 적용 내역을 자동으로 계산합니다.</p><button className="button mint" onClick={() => window.alert("데모에서는 연동 화면을 시뮬레이션합니다. 실제 배포 시 마이데이터 사업자 OAuth 연동을 연결하세요.")}>마이데이터 연결 시작 <ChevronRight size={15} /></button></section><section className="panel connect-card"><h2 className="panel-title">연동 후 자동으로 되는 일</h2><p className="panel-description">내가 직접 입력하지 않아도 혜택 상태가 최신화됩니다.</p><div className="feature-steps"><div className="feature-step"><span className="feature-no">01</span><div><h3>카드 이용내역 수집</h3><p>등록된 카드의 결제 정보를 카드별로 통합합니다.</p></div></div><div className="feature-step"><span className="feature-no">02</span><div><h3>가맹점·업종 AI 분류</h3><p>혜택 약관의 업종 기준에 맞춰 소비를 분류합니다.</p></div></div><div className="feature-step"><span className="feature-no">03</span><div><h3>실적과 할인 한도 계산</h3><p>제외 항목을 반영해 인정 실적과 잔여 혜택을 보여줍니다.</p></div></div></div><div className="privacy"><ShieldCheck size={14} style={{ flex: "0 0 auto" }} />연결 동의 전에는 금융 데이터에 접근하지 않으며, 동의 범위와 보관 기간을 언제든 관리할 수 있습니다.</div></section></div>
  </>;
}

function PolicyModal({ onClose }: { onClose: () => void }) {
  const [terms, setTerms] = useState(sampleTerms);
  const analyze = trpc.card.analyzePolicy.useMutation();
  const result = analyze.data as PolicyAnalysis | undefined;
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={event => event.stopPropagation()}><div className="modal-head"><div><h2>AI 카드 약관 분석</h2><p>카드 이용 안내나 혜택 약관을 붙여 넣으면 실적 조건, 제외 항목, 할인율과 한도를 구조화합니다.</p></div><button className="close" onClick={onClose} aria-label="닫기"><X size={16} /></button></div><div className="modal-body"><textarea className="terms" value={terms} onChange={event => setTerms(event.target.value)} aria-label="카드 약관 입력" /><div className="modal-actions"><span className="helper">카드명 · 전월 실적 · 할인/적립률 · 한도 · 제외 항목 · 적용기간을 분석합니다.<br />AI 분석은 예시이며 실제 혜택은 카드사 약관을 최종 기준으로 확인하세요.</span><button className="button mint" disabled={analyze.isPending || terms.trim().length < 30} onClick={() => analyze.mutate({ rawTerms: terms })}>{analyze.isPending ? <><Sparkles size={15} />구조화 중…</> : <><Sparkles size={15} />JSON으로 분석</>}</button></div>{analyze.error && <div className="expiry" style={{ margin: "15px 0 0", borderLeftColor: "#df6a79", background: "#fff7f8" }}><b>분석을 완료하지 못했어요</b><span>잠시 후 다시 시도하거나 약관 텍스트를 조금 더 구체적으로 입력해 주세요.</span></div>}{result && <div className="parsed"><h3>추출 결과 · {result.cardName}</h3><div className="parsed-grid"><div className="parsed-cell"><small>전월 실적 조건</small><b>{won(result.monthlySpendMinimum)} · {result.spendPeriod}</b></div><div className="parsed-cell"><small>적용 기간</small><b>{result.validity}</b></div></div><ul className="parsed-benefits">{result.benefits.map((benefit, index) => <li key={`${benefit.label}-${index}`}><b>{benefit.label}</b> — {benefit.discountRate}, {benefit.monthlyCap} · {benefit.condition}</li>)}</ul><p className="helper" style={{ margin: "10px 0 0" }}>제외 항목: {result.exclusions.join(" · ")}<br />주의: {result.caution}</p></div>}</div></div></div>;
}

function OnboardingModal({ onClose }: { onClose: () => void }) {
  return <div className="modal-backdrop onboarding-backdrop" onMouseDown={onClose}><section className="modal onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" onMouseDown={event => event.stopPropagation()}><div className="onboarding-sparkle"><Sparkles size={20} /></div><p className="eyebrow">WELCOME TO CARDIVE</p><h2 id="onboarding-title">카드 혜택 관리,<br />이렇게 시작해요.</h2><p className="onboarding-copy">복잡한 카드 혜택을 한눈에 보고<br />더 좋은 결제 방법을 찾아드릴게요.</p><div className="onboarding-steps"><div><b>01</b><strong>내 카드</strong><span>카드별 실적과 혜택을 확인해요.</span></div><div><b>02</b><strong>결제 추천</strong><span>어떤 카드로 결제할지 골라줘요.</span></div><div><b>03</b><strong>지금 할 일</strong><span>이번 달 절약 방법을 알려줘요.</span></div></div><button className="button mint onboarding-button" onClick={onClose}>Cardive 시작하기 <ChevronRight size={15} /></button></section></div>;
}

export default function Home({ onLogout, initialDestination = "overview" }: { onLogout: () => void; initialDestination?: LandingDestination }) {
  const [active, setActive] = useState<string>(initialDestination === "policy" ? "cards" : initialDestination);
  const [policyOpen, setPolicyOpen] = useState(initialDestination === "policy");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(initialDestination === "overview");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [active]);
  const page = useMemo(() => {
    if (active === "cards") return <CardLibrary openPolicy={() => setPolicyOpen(true)} />;
    if (active === "optimizer") return <Optimizer />;
    if (active === "insights") return <Insights />;
    if (active === "connect") return <Connect />;
    return <Overview setActive={setActive} />;
  }, [active]);
  const names: Record<string, string> = { overview: "홈", cards: "내 카드", optimizer: "결제 추천", insights: "지금 할 일", connect: "카드 연결" };
  return <div className="app-shell">{mobileNavOpen && <button className="mobile-overlay" onClick={() => setMobileNavOpen(false)} aria-label="메뉴 닫기" />}<Sidebar active={active} setActive={setActive} mobileOpen={mobileNavOpen} closeMobile={() => setMobileNavOpen(false)} /><main className="main"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="메뉴 열기"><Menu size={19} /></button><div className="breadcrumb"><span>Cardive</span><ChevronRight size={13} /><strong>{names[active]}</strong></div><div className="top-actions"><span className="month-select">2026년 9월</span><button className="icon-button" onClick={() => setActive("insights")} aria-label="알림"><Bell size={16} /><span className="notification-dot" /></button><button className="logout-button" onClick={onLogout}><LogOut size={15} />로그아웃</button></div></header><div className="content">{page}</div></main>{policyOpen && <PolicyModal onClose={() => setPolicyOpen(false)} />}{onboardingOpen && <OnboardingModal onClose={() => setOnboardingOpen(false)} />}</div>;
}
