import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, CheckCircle2, ChevronRight, CreditCard, Eye, EyeOff, Gift, Landmark,
  LayoutDashboard, LoaderCircle, LogOut, Menu, RefreshCw, Search, ShieldCheck, X,
} from "lucide-react";
import {
  connectCards, getBenefits, getCards, getCardTransactions, getRecommendations, hideCard, showCard, syncCard,
  type CardBenefit, type CardTransaction, type ConnectedCard, type Recommendation,
} from "@/lib/backend";
import { getMerchantCategoryLabel } from "@shared/merchantCategories";
import CardBuddy from "@/components/CardBuddy";

type View = "overview" | "cards" | "benefits" | "connect";

const CARD_COMPANIES = [
  { code: "0306", name: "신한카드", mark: "신한", tone: "shinhan" },
  { code: "0301", name: "KB국민카드", mark: "KB", tone: "kb" },
  { code: "0303", name: "삼성카드", mark: "SAMSUNG", tone: "samsung" },
  { code: "0302", name: "현대카드", mark: "HYUNDAI", tone: "hyundai" },
  { code: "0311", name: "롯데카드", mark: "LOTTE", tone: "lotte" },
  { code: "0309", name: "우리카드", mark: "우리", tone: "woori" },
  { code: "0313", name: "하나카드", mark: "하나", tone: "hana" },
  { code: "0305", name: "IBK기업은행(BC)", mark: "IBK", tone: "ibk" },
] as const;

function organizationName(code: string) {
  return CARD_COMPANIES.find(company => company.code === code)?.name ?? code;
}

function won(value: number | string | undefined) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? `${amount.toLocaleString("ko-KR")}원` : String(value ?? "");
}

function maskedCardNumber(cardNo: string) {
  const digits = cardNo.replace(/\D/g, "");
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : cardNo;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

function readableAiSummary(value: string | null) {
  if (!value) return "";
  try {
    const parsed = JSON.parse(value) as { summary?: unknown };
    const summary = typeof parsed.summary === "string" ? parsed.summary : value;
    return summary.replace(/totalMissedAmount/g, "놓친 혜택 금액").replace(/expectedDiscount/g, "예상 혜택");
  } catch {
    return value.replace(/totalMissedAmount/g, "놓친 혜택 금액").replace(/expectedDiscount/g, "예상 혜택");
  }
}

function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="mvp-notice error" role="alert"><div><strong>정보를 불러오지 못했어요.</strong><p>{message}</p></div>{retry && <button className="button ghost" onClick={retry}>다시 시도</button>}</div>;
}

function LoadingPanel({ label = "정보를 불러오고 있어요" }: { label?: string }) {
  return <div className="mvp-loading"><LoaderCircle className="spin" size={22} /><span>{label}</span></div>;
}

function EmptyPanel({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="mvp-empty"><CardBuddy /><h2>{title}</h2><p>{description}</p>{action}</div>;
}

function Sidebar({ active, setActive, mobileOpen, closeMobile }: {
  active: View; setActive: (view: View) => void; mobileOpen: boolean; closeMobile: () => void;
}) {
  const nav = [
    { id: "overview" as const, label: "홈", icon: LayoutDashboard },
    { id: "cards" as const, label: "카드월렛", icon: CreditCard },
    { id: "benefits" as const, label: "분석", icon: Gift },
    { id: "connect" as const, label: "카드 연결", icon: Landmark },
  ];
  return <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
    <div className="brand"><span className="brand-mark"><img src="/cardive-logo.png" alt="" /></span><span>모음</span></div>
    <p className="sidebar-copy">카드를 연결하고<br />내 혜택을 확인해보세요.</p>
    <nav className="nav-group">{nav.map(item => <button key={item.id} className={`nav-item ${active === item.id ? "active" : ""}`} onClick={() => { setActive(item.id); closeMobile(); }}><item.icon size={18} strokeWidth={1.8} />{item.label}</button>)}</nav>
  </aside>;
}

function Overview({ userName, setActive }: { userName: string; setActive: (view: View) => void }) {
  const [cards, setCards] = useState<ConnectedCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [recommendationLoading, setRecommendationLoading] = useState(true);
  const [recommendationError, setRecommendationError] = useState("");
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try { setCards(await getCards()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 확인하지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);
  useEffect(() => { setActiveCardIndex(current => cards.length ? Math.min(current, cards.length - 1) : 0); }, [cards.length]);

  const loadRecommendations = useCallback(async (force = false) => {
    setRecommendationLoading(true); setRecommendationError("");
    try { setRecommendation(await getRecommendations({ force })); }
    catch (requestError) { setRecommendationError(requestError instanceof Error ? requestError.message : "소비 분석을 불러오지 못했어요."); }
    finally { setRecommendationLoading(false); }
  }, []);
  useEffect(() => { void loadRecommendations(); }, [loadRecommendations]);

  const totalSpent = recommendation?.categoryAllocations.reduce((sum, item) => sum + Number(item.totalSpent || 0), 0) ?? 0;
  const totalBenefit = recommendation?.categoryAllocations.reduce((sum, item) => sum + Number(item.expectedDiscount || 0), 0) ?? 0;
  const recommendedAllocation = recommendation?.categoryAllocations
    .filter(item => item.bestOwnedCard)
    .sort((a, b) => Number(b.expectedDiscount) - Number(a.expectedDiscount))[0];
  const cardStats = cards.map(card => {
    const allocations = recommendation?.categoryAllocations.filter(item => normalizedName(item.bestOwnedCard) === normalizedName(card.cardName)) ?? [];
    const progress = allocations.find(item => item.minSpendProgress)?.minSpendProgress ?? null;
    return {
      card,
      benefit: allocations.reduce((sum, item) => sum + Number(item.expectedDiscount || 0), 0),
      progress,
    };
  });

  return <div className="kp-home-screen">
    <header className="wf-home-heading"><div><span>안녕하세요, {userName}님 👋</span><h1>최근 한 달 예상 혜택 <button onClick={() => setActive("benefits")}>{won(totalBenefit)} <ChevronRight size={18} /></button></h1></div><CardBuddy /></header>
    {loading ? <LoadingPanel /> : error ? <ErrorNotice message={error} retry={() => void loadCards()} /> : cards.length === 0 ? <EmptyPanel title="연결한 카드가 없어요" description="카드를 연결하면 오늘 쓸 카드와 받을 혜택을 알려드려요." action={<button className="button mint" onClick={() => setActive("connect")}>카드 연결하기</button>} /> : <>
      <section className="wf-home-summary"><div><span>최근 한 달 지출</span><strong>{won(totalSpent)}</strong></div><div><span>예상 혜택</span><strong>{won(totalBenefit)}</strong></div><button onClick={() => setActive("benefits")}>내 소비 자세히 보기 <ArrowRight size={16} /></button></section>
      <section className="wf-recommend-card" onClick={() => setActive("benefits")}><div className="wf-bulb">💡</div><div className="wf-recommend-copy"><span>오늘은 이 카드로 써보세요</span><strong>{recommendedAllocation?.bestOwnedCard ?? cards[0]?.cardName}</strong><p>{recommendedAllocation ? `${getMerchantCategoryLabel(recommendedAllocation.category)}에서 예상 ${won(recommendedAllocation.expectedDiscount)} 혜택` : "사용 내역을 동기화하면 맞춤 혜택을 알려드려요."}</p><button>혜택 확인하기 <ChevronRight size={15} /></button></div><div className="wf-mini-card"><img src="/moeum-green-card-buddy.png" alt="양팔을 벌린 초록색 젤리 카드 캐릭터" /><small>{organizationName(cards.find(card => normalizedName(card.cardName) === normalizedName(recommendedAllocation?.bestOwnedCard))?.organization ?? cards[0].organization)}</small></div></section>
      <section className="wf-card-status"><header><div><span>내 카드 실적 현황</span><h2>{cards.length}개의 카드</h2></div><button onClick={() => setActive("cards")}>전체 보기 <ChevronRight size={16} /></button></header><div className="wf-status-scroll" onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { if (touchStartX.current === null) return; const delta = event.changedTouches[0]?.clientX - touchStartX.current; if (Math.abs(delta) > 35) setActiveCardIndex(index => delta < 0 ? Math.min(index + 1, cards.length - 1) : Math.max(index - 1, 0)); touchStartX.current = null; }}>{cardStats.map(({ card, benefit, progress }, index) => { const rate = progress?.required ? Math.min(100, Math.round(Number(progress.current) / Number(progress.required) * 100)) : 0; return <button key={card.id} className={index === activeCardIndex ? "active" : ""} onClick={() => setActiveCardIndex(index)}><div className="wf-card-chip"><span className={`wf-card-pose pose-${index % 4}`} aria-hidden="true" /><small>{organizationName(card.organization)}</small></div><div><strong>{card.cardName}</strong><span>{progress ? `${won(progress.current)} / ${won(progress.required)} (${rate}%)` : "실적 조건 없음"}</span><i><b style={{ width: `${progress ? rate : 100}%` }} /></i><small>{benefit > 0 ? `최근 한 달 예상 ${won(benefit)}` : "혜택 내역을 확인해보세요"}</small></div></button>; })}</div></section>
      {(recommendation?.urgentExpiringBenefits[0] || recommendation?.nextMilestone) && <button className="wf-benefit-tip" onClick={() => setActive("benefits")}><span>🎁</span><div><strong>{recommendation.urgentExpiringBenefits[0] ? `${won(recommendation.urgentExpiringBenefits[0].remaining)} 혜택이 곧 사라져요` : `혜택까지 ${won(recommendation.nextMilestone?.remaining)} 남았어요`}</strong><small>눌러서 자세히 확인하세요</small></div><ChevronRight size={18} /></button>}
      {recommendationLoading && <LoadingPanel label="소비와 혜택을 분석하고 있어요" />}{recommendationError && <ErrorNotice message={recommendationError} retry={() => void loadRecommendations(true)} />}
    </>}
  </div>;
}

function Transactions({ card, onClose }: { card: ConnectedCard; onClose: () => void }) {
  const [transactions, setTransactions] = useState<CardTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadTransactions = useCallback(async () => {
    setLoading(true); setError("");
    try { setTransactions(await getCardTransactions(card.id)); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "거래내역을 불러오지 못했어요."); }
    finally { setLoading(false); }
  }, [card.id]);
  useEffect(() => { void loadTransactions(); }, [loadTransactions]);

  return <div className="modal-backdrop" onMouseDown={onClose}><section className="modal mvp-transaction-modal" role="dialog" aria-modal="true" aria-labelledby="transaction-title" onMouseDown={event => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">사용 내역</p><h2 id="transaction-title">{card.cardName}</h2><p>{maskedCardNumber(card.cardNo)}</p></div><button className="close" onClick={onClose} aria-label="거래내역 닫기"><X size={17} /></button></div><div className="modal-body">{loading ? <LoadingPanel label="거래내역을 불러오고 있어요" /> : error ? <ErrorNotice message={error} retry={() => void loadTransactions()} /> : transactions.length === 0 ? <EmptyPanel title="아직 거래내역이 없어요." description="카드 목록에서 거래내역 동기화를 먼저 실행해주세요." /> : <div className="mvp-transaction-list">{transactions.map(transaction => <article key={transaction.id}><span className="merchant-category">{transaction.category || "미분류"}</span><div><strong>{transaction.merchantName}</strong><small>{transaction.merchantType} · {formatDate(transaction.approvedAt)}</small></div><b>{won(transaction.amount)}</b></article>)}</div>}</div></section></div>;
}

function HideCardDialog({ card, pending, error, onCancel, onConfirm }: {
  card: ConnectedCard;
  pending: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return <div className="modal-backdrop" onMouseDown={() => { if (!pending) onCancel(); }}><section className="modal mvp-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="hide-card-title" aria-describedby="hide-card-description" onMouseDown={event => event.stopPropagation()}><div className="delete-card-icon"><EyeOff size={24} /></div><h2 id="hide-card-title">카드를 숨길까요?</h2><p id="hide-card-description"><strong>{card.cardName}</strong> {maskedCardNumber(card.cardNo)} 카드는 홈과 혜택 분석에서 제외돼요. 저장된 거래내역은 지워지지 않으며 언제든 다시 표시할 수 있어요.</p>{error && <p className="delete-card-error" role="alert">{error}</p>}<div className="delete-card-actions"><button className="button ghost" type="button" disabled={pending} onClick={onCancel}>취소</button><button className="button danger" type="button" disabled={pending} onClick={onConfirm}>{pending ? <><LoaderCircle className="spin" size={16} />숨기는 중</> : <><EyeOff size={16} />숨기기</>}</button></div></section></div>;
}

function Cards({ openConnect }: { openConnect: () => void }) {
  const [cards, setCards] = useState<ConnectedCard[]>([]);
  const [hiddenCards, setHiddenCards] = useState<ConnectedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<ConnectedCard | null>(null);
  const [cardToHide, setCardToHide] = useState<ConnectedCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [visibilityId, setVisibilityId] = useState<number | null>(null);
  const [visibilityError, setVisibilityError] = useState("");
  const [message, setMessage] = useState("");
  const [monthSpent, setMonthSpent] = useState<number | null>(null);
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const allCards = await getCards(true);
      setCards(allCards.filter(card => card.isActive));
      setHiddenCards(allCards.filter(card => !card.isActive));
    }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 불러오지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);
  const loadMonthSpent = useCallback(() => {
    void getRecommendations()
      .then(result => setMonthSpent(result.categoryAllocations.reduce((sum, item) => sum + Number(item.totalSpent || 0), 0)))
      .catch(() => setMonthSpent(null));
  }, []);
  useEffect(() => { loadMonthSpent(); }, [loadMonthSpent]);
  const handleSync = async (card: ConnectedCard) => {
    setSyncingId(card.id); setMessage(""); setError("");
    try {
      const result = await syncCard(card.id);
      setMessage(`${card.cardName} 거래내역 ${result.syncedCount}건을 새로 저장했어요.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "거래내역을 동기화하지 못했어요.");
    } finally { setSyncingId(null); }
  };
  const confirmHide = (card: ConnectedCard) => {
    setVisibilityError("");
    setCardToHide(card);
  };
  const handleHide = async () => {
    if (!cardToHide) return;
    const card = cardToHide;
    setVisibilityId(card.id); setVisibilityError(""); setMessage("");
    try {
      const hidden = await hideCard(card.id);
      setCards(current => current.filter(item => item.id !== card.id));
      setHiddenCards(current => [...current.filter(item => item.id !== card.id), hidden]);
      if (selectedCard?.id === card.id) setSelectedCard(null);
      setCardToHide(null);
      setMessage(`${card.cardName} 카드를 숨겼어요.`);
      loadMonthSpent();
    } catch (requestError) {
      setVisibilityError(requestError instanceof Error ? requestError.message : "카드를 숨기지 못했어요.");
    } finally { setVisibilityId(null); }
  };
  const handleShow = async (card: ConnectedCard) => {
    setVisibilityId(card.id); setMessage(""); setError("");
    try {
      const shown = await showCard(card.id);
      setHiddenCards(current => current.filter(item => item.id !== card.id));
      setCards(current => [...current.filter(item => item.id !== card.id), shown]);
      setMessage(`${card.cardName} 카드를 다시 표시했어요.`);
      loadMonthSpent();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "카드를 다시 표시하지 못했어요.");
    } finally { setVisibilityId(null); }
  };

  return <>
    <div className="page-head cards-page-head"><div><p className="eyebrow">내 카드</p><h1>카드</h1></div><button className="cards-connect-action" onClick={openConnect}><span>+</span> 카드 연결</button></div>
    {!loading && !error && <section className="cards-spend-summary"><span>최근 한 달 쓴 돈</span><strong>{monthSpent === null ? "—" : won(monthSpent)}</strong><small>{monthSpent === null ? "카드에서 내역 불러오기를 눌러주세요" : `연결한 카드 ${cards.length}개 기준`}</small></section>}
    {message && <div className="mvp-notice success"><CheckCircle2 size={19} /><strong>{message}</strong></div>}
    {loading ? <LoadingPanel /> : error && cards.length === 0 && hiddenCards.length === 0 ? <ErrorNotice message={error} retry={() => void loadCards()} /> : cards.length === 0 ? <EmptyPanel title="표시 중인 카드가 없어요" description={hiddenCards.length ? "숨긴 카드에서 다시 표시할 수 있어요." : "카드를 연결하면 사용 내역과 혜택을 확인할 수 있어요."} action={!hiddenCards.length ? <button className="button mint" onClick={openConnect}>카드 연결하기</button> : undefined} /> : <section className="wallet-section"><div className="wallet-section-head"><div><span>내 월렛</span><h2>연결한 카드</h2></div><small>{cards.length}개</small></div><div className="wallet-card-grid">{cards.map((card, index) => <article className="wallet-card" key={card.id}><div className="wallet-card-body"><div className={`wallet-card-plate tone-${index % 4}`}><span /><b>{organizationName(card.organization)}</b></div><div className="wallet-card-info"><small>{organizationName(card.organization)}</small><h2>{card.cardName}</h2><p>{card.cardMemberName} · {maskedCardNumber(card.cardNo)}</p></div><button className="wallet-history-row" onClick={() => setSelectedCard(card)}><span><small>최근 사용 내역</small><strong>결제 내역 확인하기</strong></span><ChevronRight size={22} /></button></div><div className="wallet-card-actions"><button onClick={() => setSelectedCard(card)}><Search size={19} /><span>사용 내역</span></button><button disabled={syncingId === card.id || visibilityId === card.id} onClick={() => void handleSync(card)}>{syncingId === card.id ? <LoaderCircle className="spin" size={19} /> : <RefreshCw size={19} />}<span>{syncingId === card.id ? "불러오는 중" : "새로고침"}</span></button><button type="button" disabled={visibilityId === card.id || syncingId === card.id} onClick={() => confirmHide(card)} aria-label={`${card.cardName} 카드 숨기기`}><EyeOff size={19} /><span>숨기기</span></button></div></article>)}</div></section>}
    {!loading && hiddenCards.length > 0 && <details className="hidden-card-section"><summary><span><EyeOff size={17} />숨긴 카드 {hiddenCards.length}개</span><ChevronRight size={17} /></summary><div>{hiddenCards.map(card => <article key={card.id}><span><strong>{card.cardName}</strong><small>{organizationName(card.organization)} · {maskedCardNumber(card.cardNo)}</small></span><button type="button" disabled={visibilityId === card.id} onClick={() => void handleShow(card)}>{visibilityId === card.id ? <LoaderCircle className="spin" size={16} /> : <Eye size={16} />}다시 표시</button></article>)}</div></details>}
    {error && (cards.length > 0 || hiddenCards.length > 0) && <ErrorNotice message={error} />}
    {selectedCard && <Transactions card={selectedCard} onClose={() => setSelectedCard(null)} />}
    {cardToHide && <HideCardDialog card={cardToHide} pending={visibilityId === cardToHide.id} error={visibilityError} onCancel={() => { setCardToHide(null); setVisibilityError(""); }} onConfirm={() => void handleHide()} />}
  </>;
}

function benefitTitle(benefit: CardBenefit) {
  const title = (benefit.benefitName || benefit.name || benefit.description || "").trim();
  if (!title || title === "카드 혜택" || title === "혜택") {
    return `${getMerchantCategoryLabel(benefit.category || "기타")} 혜택`;
  }
  return title;
}

function benefitSummary(benefit: CardBenefit) {
  const rate = benefit.discountRate ?? benefit.rate;
  if (rate !== undefined) return `${rate}% 혜택`;
  if (benefit.benefitAmount !== undefined) return won(benefit.benefitAmount);
  return benefit.benefitType || "혜택 적용";
}

function normalizedName(value: string | undefined | null) {
  return (value || "").replace(/\s+/g, "").toLocaleLowerCase("ko-KR");
}

function matchingAllocation(benefit: CardBenefit, recommendation: Recommendation | null) {
  const benefitCategory = getMerchantCategoryLabel(benefit.category || "기타");
  const benefitCard = normalizedName(benefit.cardName);
  return recommendation?.categoryAllocations.find(item =>
    getMerchantCategoryLabel(item.category) === benefitCategory
    && Boolean(item.bestOwnedCard)
    && normalizedName(item.bestOwnedCard) === benefitCard
  );
}

function monthlySpending(transactions: CardTransaction[]) {
  const now = new Date();
  return Array.from({ length: 3 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (2 - index), 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    return {
      key: `${year}-${month}`,
      label: `${month + 1}월`,
      amount: transactions.reduce((sum, transaction) => {
        const approvedAt = new Date(transaction.approvedAt);
        return approvedAt.getFullYear() === year && approvedAt.getMonth() === month ? sum + Number(transaction.amount || 0) : sum;
      }, 0),
    };
  });
}

function recentMonthTransactions(transactions: CardTransaction[]) {
  const threshold = new Date();
  threshold.setMonth(threshold.getMonth() - 1);
  const recent = transactions.filter(transaction => {
    const approvedAt = new Date(transaction.approvedAt);
    return !Number.isNaN(approvedAt.getTime()) && approvedAt > threshold;
  });
  return recent;
}

function Benefits() {
  const [selectedCardName, setSelectedCardName] = useState<string | "ALL">("ALL");
  const [benefitCatalog, setBenefitCatalog] = useState<CardBenefit[]>([]);
  const [connectedCards, setConnectedCards] = useState<ConnectedCard[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageError, setUsageError] = useState("");
  const [selectedWalletCard, setSelectedWalletCard] = useState<ConnectedCard | null>(null);
  const [transactionsByCard, setTransactionsByCard] = useState<Record<number, CardTransaction[]>>({});
  const benefitPickerRef = useRef<HTMLDivElement>(null);
  const loadUsage = useCallback(async (force = false) => {
    setUsageLoading(true); setUsageError("");
    try {
      const [nextRecommendation, catalog, nextCards] = await Promise.all([getRecommendations({ force }), getBenefits(), getCards()]);
      setRecommendation(nextRecommendation);
      setBenefitCatalog(catalog);
      setConnectedCards(nextCards);
      const transactionLists = await Promise.all(nextCards.map(card => getCardTransactions(card.id).catch(() => [])));
      setTransactionsByCard(Object.fromEntries(nextCards.map((card, index) => [card.id, transactionLists[index] ?? []])));
    }
    catch (requestError) { setUsageError(requestError instanceof Error ? requestError.message : "혜택 사용 현황을 불러오지 못했어요."); }
    finally { setUsageLoading(false); }
  }, []);
  useEffect(() => { void loadUsage(); }, [loadUsage]);

  const benefitUsage = useMemo(() => {
    const allocations = recommendation?.categoryAllocations.filter(item => item.bestOwnedCard
      && (selectedCardName === "ALL" || normalizedName(item.bestOwnedCard) === normalizedName(selectedCardName))) ?? [];
    const cappedAllocations = allocations.map(item => {
      if (item.expiringBenefit?.monthlyCap) return Number(item.expiringBenefit.monthlyCap);
      const caps = benefitCatalog
        .filter(benefit => getMerchantCategoryLabel(benefit.category || "기타") === getMerchantCategoryLabel(item.category)
          && normalizedName(benefit.cardName) === normalizedName(item.bestOwnedCard))
        .map(benefit => Number(benefit.monthlyLimit || 0))
        .filter(limit => limit > 0);
      return caps.length ? Math.max(...caps) : 0;
    }).map((limit, index) => ({
      limit,
      used: limit > 0 ? Math.min(Number(allocations[index].expectedDiscount || 0), limit) : 0,
    })).filter(item => item.limit > 0);
    const used = cappedAllocations.reduce((sum, item) => sum + item.used, 0);
    const tracked = cappedAllocations.reduce((sum, item) => sum + item.limit, 0);
    const rate = tracked > 0 ? Math.min(100, Math.round((used / tracked) * 100)) : 0;
    return { used, tracked, remaining: Math.max(0, tracked - used), rate };
  }, [benefitCatalog, recommendation, selectedCardName]);

  const categoryBenefitBreakdown = useMemo(() => {
    const rawItems = recommendation?.categoryAllocations
      .filter(item => Number(item.expectedDiscount || 0) > 0
        && (selectedCardName === "ALL" || normalizedName(item.bestOwnedCard) === normalizedName(selectedCardName)))
      .map(item => ({
        category: getMerchantCategoryLabel(item.category),
        amount: Number(item.expectedDiscount || 0),
        spent: Number(item.totalSpent || 0),
      }))
      .sort((a, b) => b.amount - a.amount) ?? [];
    let availableBenefit = benefitUsage.tracked > 0
      ? Math.min(rawItems.reduce((sum, item) => sum + item.amount, 0), benefitUsage.tracked)
      : Number.POSITIVE_INFINITY;
    const items = rawItems.map(item => {
      const amount = Math.min(item.amount, availableBenefit);
      availableBenefit -= amount;
      return { ...item, amount };
    }).filter(item => item.amount > 0);
    const maximum = Math.max(...items.map(item => item.amount), 0);
    return items.map(item => ({ ...item, rate: maximum > 0 ? Math.max(7, Math.round((item.amount / maximum) * 100)) : 0 }));
  }, [benefitUsage.tracked, recommendation, selectedCardName]);

  const selectedCardLabel = selectedCardName === "ALL" ? "모든 카드" : selectedCardName;
  const selectedConnectedCard = selectedCardName === "ALL" ? null : connectedCards.find(card => card.cardName === selectedCardName) ?? null;
  const visibleTransactions = selectedConnectedCard
    ? transactionsByCard[selectedConnectedCard.id] ?? []
    : Object.values(transactionsByCard).flat();
  const analyzedTransactions = recentMonthTransactions(visibleTransactions);
  const spendingTrend = monthlySpending(visibleTransactions);
  const selectedWalletBenefits = selectedWalletCard
    ? benefitCatalog.filter(benefit => normalizedName(benefit.cardName) === normalizedName(selectedWalletCard.cardName))
    : [];
  const selectedAllocations = recommendation?.categoryAllocations.filter(item => selectedCardName === "ALL" || normalizedName(item.bestOwnedCard) === normalizedName(selectedCardName)) ?? [];
  const analyzedSpend = analyzedTransactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);
  const rawReceivedBenefit = selectedAllocations.reduce((sum, item) => sum + Number(item.expectedDiscount || 0), 0);
  const totalReceivedBenefit = benefitUsage.tracked > 0 ? Math.min(rawReceivedBenefit, benefitUsage.tracked) : rawReceivedBenefit;
  const pieItems = Array.from(analyzedTransactions.reduce((categories, transaction) => {
    const category = transaction.category || "기타";
    categories.set(category, (categories.get(category) ?? 0) + Number(transaction.amount || 0));
    return categories;
  }, new Map<string, number>())).map(([category, totalSpent]) => ({ category, totalSpent })).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 4);
  const pieColors = ["#3182f6", "#64b5f6", "#80cbc4", "#ffd166"];
  let pieCursor = 0;
  const pieGradient = analyzedSpend > 0 ? `conic-gradient(${pieItems.map((item, index) => { const start = pieCursor; pieCursor += Number(item.totalSpent) / analyzedSpend * 100; return `${pieColors[index]} ${start}% ${pieCursor}%`; }).join(", ")}, #edf1f5 ${pieCursor}% 100%)` : "#edf1f5";
  const trendMax = Math.max(...spendingTrend.map(item => item.amount), 1);
  const trendPoints = spendingTrend.map((item, index) => `${18 + index * 132},${112 - item.amount / trendMax * 82}`).join(" ");
  const selectVisibleBenefitCard = () => {
    const picker = benefitPickerRef.current;
    if (!picker) return;
    const slides = Array.from(picker.querySelectorAll<HTMLButtonElement>(":scope > button"));
    const activeIndex = slides.reduce((closest, slide, index) =>
      Math.abs(slide.offsetLeft - picker.scrollLeft) < Math.abs(slides[closest].offsetLeft - picker.scrollLeft) ? index : closest, 0);
    if (activeIndex === 0) {
      setSelectedCardName("ALL");
      setSelectedWalletCard(null);
      return;
    }
    const card = connectedCards[activeIndex - 1];
    if (card) {
      setSelectedCardName(card.cardName);
      setSelectedWalletCard(null);
    }
  };

  return <>
    <div className="page-head wf-analysis-head"><div><p className="eyebrow">혜택 분석</p><h1>내 지출 패턴과<br />맞춤 혜택</h1><p className="page-copy">최근 카드 사용 내역을 기준으로 분석했어요.</p></div></div>
    <section className="benefit-wallet-picker" aria-label="혜택을 확인할 카드 선택"><div className="benefit-wallet-picker-head"><div><span>내 월렛</span><h2>옆으로 넘겨 카드를 골라보세요</h2></div><small>{connectedCards.length}개 연결됨</small></div><div className="benefit-card-picker" ref={benefitPickerRef} onScroll={selectVisibleBenefitCard}><button className={selectedCardName === "ALL" ? "active" : ""} onClick={() => { setSelectedCardName("ALL"); setSelectedWalletCard(null); }}><span className="picker-all"><Gift size={18} /></span><strong>모든 카드</strong><small>전체 혜택 모아보기</small></button>{connectedCards.map((card, index) => <button key={card.id} className={selectedCardName === card.cardName ? "active" : ""} onClick={() => { setSelectedCardName(card.cardName); setSelectedWalletCard(card); }}><span className={`picker-card tone-${index % 4}`}><i /></span><strong>{card.cardName}</strong><small>{organizationName(card.organization)} · {maskedCardNumber(card.cardNo)}</small></button>)}</div></section>
    {!usageLoading && recommendation && (recommendation.nextMilestone || recommendation.urgentExpiringBenefits.length > 0) && <section className="backend-feature-notices benefit-alerts" aria-label="이번 달 혜택 알림">
      {recommendation.nextMilestone && <div className="backend-feature-card milestone"><span>혜택 조건에 가까워졌어요</span><strong>{won(recommendation.nextMilestone.remaining)} 더 쓰면 돼요</strong><small>{recommendation.nextMilestone.cardName} · {getMerchantCategoryLabel(recommendation.nextMilestone.category)}</small></div>}
      {recommendation.urgentExpiringBenefits[0] && <div className="backend-feature-card expiring"><span>이번 달에 사라져요</span><strong>{won(recommendation.urgentExpiringBenefits[0].remaining)} 혜택 남음</strong><small>{recommendation.urgentExpiringBenefits[0].cardName} · {recommendation.urgentExpiringBenefits[0].daysLeftInMonth}일 남음</small></div>}
    </section>}
    <section className="wf-analysis-metrics" aria-label={`${selectedCardLabel} 최근 한 달 분석`}><div><span>{selectedCardName === "ALL" ? "전체 카드 지출" : "선택 카드 지출"}</span><strong>{won(analyzedSpend)}</strong></div><div><span>예상 혜택</span><strong>{won(totalReceivedBenefit)}</strong></div><div><span>놓친 혜택</span><strong>{won(recommendation?.totalMissedAmount)}</strong></div></section>
    <section className="benefit-usage-board wf-benefit-board" aria-labelledby="benefit-usage-title">
      <div className="benefit-usage-copy"><span>최근 한 달 · {selectedCardLabel}</span><h2 id="benefit-usage-title">혜택을 얼마나 받을 수 있나요?</h2><p>카드 사용 내역을 할인율과 월 한도에 맞춰 계산했어요.</p></div>
      {usageLoading ? <LoadingPanel label="혜택을 계산하고 있어요" /> : usageError ? <ErrorNotice message={usageError} retry={() => void loadUsage(true)} /> : benefitUsage.used === 0 && benefitUsage.tracked === 0 ? <div className="benefit-usage-empty"><Gift size={22} /><div><strong>아직 계산할 혜택이 없어요.</strong><p>카드를 연결하고 사용 내역을 불러오면 여기에 표시돼요.</p></div></div> : <div className="benefit-usage-visual"><div className="benefit-total-summary"><small>예상 혜택</small><strong>{won(benefitUsage.used)}</strong><span>월 한도의 {benefitUsage.rate}%</span></div><dl><div><dt><i className="usage-dot used" />예상 혜택</dt><dd>{won(benefitUsage.used)}</dd></div><div><dt><i className="usage-dot remaining" />남은 혜택 한도</dt><dd>{benefitUsage.tracked ? won(benefitUsage.remaining) : "한도 없음"}</dd></div><div><dt>전체 월 한도</dt><dd>{benefitUsage.tracked ? won(benefitUsage.tracked) : "—"}</dd></div></dl></div>}
    </section>
    {!usageLoading && !usageError && <section className="wf-spending-pattern"><header><span>가장 많이 쓴 카테고리</span><h2>내 지출 패턴</h2></header>{analyzedSpend > 0 ? <div className="wf-pie-layout"><div className="wf-pie" style={{ background: pieGradient }}><span>{won(analyzedSpend)}</span></div><div className="wf-pie-legend">{pieItems.map((item, index) => <div key={item.category}><i style={{ background: pieColors[index] }} /><span>{getMerchantCategoryLabel(item.category)}</span><strong>{Math.round(Number(item.totalSpent) / analyzedSpend * 100)}%</strong></div>)}</div></div> : <div className="wf-chart-empty">거래내역을 동기화하면 지출 패턴이 표시돼요.</div>}</section>}
    {!usageLoading && !usageError && categoryBenefitBreakdown.length > 0 && <section className="category-benefit-chart" aria-labelledby="category-benefit-chart-title"><header><div><span>어디에서 할인받을 수 있나요?</span><h2 id="category-benefit-chart-title">카테고리별 예상 혜택</h2></div><strong>{won(categoryBenefitBreakdown.reduce((sum, item) => sum + item.amount, 0))}</strong></header><div className="category-benefit-bars">{categoryBenefitBreakdown.map((item, index) => <div className="category-benefit-row" key={item.category}><div className="category-benefit-label"><i>{index + 1}</i><span><strong>{item.category}</strong><small>{won(item.spent)} 사용</small></span><b>{won(item.amount)}</b></div><div className="category-benefit-track"><span style={{ width: `${item.rate}%` }} /></div></div>)}</div></section>}
    {!usageLoading && !usageError && <section className="wf-trend-card"><header><span>최근 3개월</span><h2>월별 지출 추이</h2></header><svg viewBox="0 0 300 145" role="img" aria-label="최근 3개월 지출 선 그래프"><defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3182f6" stopOpacity=".3"/><stop offset="1" stopColor="#3182f6" stopOpacity="0"/></linearGradient></defs><path d={`M ${trendPoints} L 282 122 L 18 122 Z`} fill="url(#trend-fill)"/><polyline points={trendPoints} fill="none" stroke="#3182f6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>{spendingTrend.map((item, index) => <g key={item.key}><circle cx={18 + index * 132} cy={112 - item.amount / trendMax * 82} r="5" fill="#fff" stroke="#3182f6" strokeWidth="3"/><text x={18 + index * 132} y="140" textAnchor="middle">{item.label}</text></g>)}</svg><div className="wf-trend-values">{spendingTrend.map(item => <span key={item.key}><small>{item.label}</small><strong>{won(item.amount)}</strong></span>)}</div></section>}
    {selectedWalletCard && <div className="modal-backdrop" onMouseDown={() => setSelectedWalletCard(null)}><section className="card-benefit-sheet" role="dialog" aria-modal="true" aria-labelledby="card-benefit-sheet-title" onMouseDown={event => event.stopPropagation()}>
      <header><span className="card-benefit-sheet-plate"><i /></span><div><small>내 카드 혜택</small><h2 id="card-benefit-sheet-title">{selectedWalletCard.cardName}</h2><p>{maskedCardNumber(selectedWalletCard.cardNo)}</p></div><button className="close" onClick={() => setSelectedWalletCard(null)} aria-label="카드 혜택 닫기"><X size={19} /></button></header>
      <div className="card-benefit-sheet-summary"><span>적용되는 혜택</span><strong>{selectedWalletBenefits.length}개</strong></div>
      {selectedWalletBenefits.length === 0 ? <div className="card-benefit-sheet-empty"><Gift size={22} /><strong>연결된 혜택을 찾지 못했어요</strong><p>카드 상품 정보가 연결되면 이곳에서 바로 확인할 수 있어요.</p></div> : <div className="card-benefit-sheet-list">{selectedWalletBenefits.map((benefit, index) => {
        const allocation = matchingAllocation(benefit, recommendation);
        const limit = Number(benefit.monthlyLimit || 0);
        const rawUsed = Number(allocation?.expectedDiscount || 0);
        const used = limit > 0 ? Math.min(rawUsed, limit) : rawUsed;
        const remaining = Math.max(0, limit - used);
        const rate = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
        const itemKey = String(benefit.id ?? `${benefit.cardProductId ?? "benefit"}-${benefit.category ?? "etc"}-${index}`);
        return <article key={itemKey}><div className="card-benefit-item-head"><h3>{benefitTitle(benefit)}</h3><b>{benefitSummary(benefit)}</b></div>{benefit.eligibleMerchants && benefit.eligibleMerchants.length > 0 && <p className="card-benefit-merchants">{benefit.eligibleMerchants.join(" · ")}</p>}<div className="card-benefit-conditions">{limit > 0 && <span>월 한도 {won(limit)}</span>}{(benefit.minimumSpend !== undefined || benefit.previousMonthSpend !== undefined) && <span>필요 실적 {won(benefit.minimumSpend ?? benefit.previousMonthSpend)}</span>}</div>{allocation && <div className="card-benefit-progress"><div><span>이번 달 {won(used)} 받았어요</span>{limit > 0 && <b>{won(remaining)} 남음</b>}</div>{limit > 0 && <i><span style={{ width: `${rate}%` }} /></i>}</div>}</article>;
      })}</div>}
    </section></div>}
  </>;
}

function Connect({ onConnected }: { onConnected: () => void }) {
  const [organization, setOrganization] = useState("");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [connectedCards, setConnectedCards] = useState<ConnectedCard[]>([]);
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setPending(true); setError("");
    try { setConnectedCards((await connectCards({ organization: organization.trim(), loginId: loginId.trim(), password })).cards); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드를 연결하지 못했어요."); }
    finally { setPending(false); }
  };

  return <>
    <div className="page-head wf-connect-head"><div><p className="eyebrow">카드 연결</p><h1>내 모든 카드<br />한 번에 연결하기</h1><p className="page-copy">카드사를 선택하고 로그인하면 보유 카드를 안전하게 불러와요.</p></div></div>
    <div className="connect-grid wf-connect-grid"><section className="panel mvp-connect-form"><div className="panel-head"><div><h2 className="panel-title">연결할 카드사</h2><p className="panel-description">현재 백엔드에서 지원하는 카드사만 표시했어요.</p></div><ShieldCheck size={20} /></div>
      {connectedCards.length ? <div className="mvp-connect-success"><span><CheckCircle2 size={26} /></span><h2>카드 연결이 완료됐어요.</h2><p>{connectedCards.length}개의 카드를 가져왔습니다.</p><button className="button mint" onClick={onConnected}>내 카드 확인하기 <ArrowRight size={16} /></button></div> : <form className="mvp-form" onSubmit={handleSubmit}>
        <fieldset className="issuer-fieldset"><legend>연결할 카드사를 선택해주세요</legend><div className="issuer-grid">{CARD_COMPANIES.map(company => <button className={`issuer-option ${organization === company.code ? "selected" : ""}`} type="button" key={company.code} aria-pressed={organization === company.code} onClick={() => setOrganization(company.code)}><span className={`issuer-mark ${company.tone}`}>{company.mark}</span><strong>{company.name}</strong>{organization === company.code && <CheckCircle2 size={17} />}</button>)}</div><small>IBK기업은행 발급 카드는 BC카드 기관으로 연결됩니다.</small></fieldset>
        <label>카드사 로그인 아이디<input className="field" value={loginId} onChange={event => setLoginId(event.target.value)} placeholder="카드사 아이디" autoComplete="username" /></label>
        <label>카드사 로그인 비밀번호<input className="field" type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="카드사 비밀번호" autoComplete="current-password" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}<button className="button mint mvp-submit" type="submit" disabled={pending || !organization || !loginId.trim() || !password}>{pending ? <><LoaderCircle className="spin" size={17} />카드를 불러오고 있어요</> : <>카드 연결하기 <ArrowRight size={17} /></>}</button>
      </form>}
      <div className="wf-security-note"><ShieldCheck size={16} /><span>입력한 정보는 카드 연결에만 사용하고 저장하지 않아요.</span></div>
    </section></div>
  </>;
}

export default function Home({ onLogout, userName = "회원", initialDestination = "overview" }: {
  onLogout: () => void; userName?: string; initialDestination?: View;
}) {
  const [active, setActive] = useState<View>(initialDestination);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [active]);
  const page = useMemo(() => {
    if (active === "cards") return <Cards openConnect={() => setActive("connect")} />;
    if (active === "benefits") return <Benefits />;
    if (active === "connect") return <Connect onConnected={() => setActive("cards")} />;
    return <Overview userName={userName} setActive={setActive} />;
  }, [active, userName]);
  const names: Record<View, string> = { overview: "홈", cards: "카드월렛", benefits: "혜택 분석", connect: "카드 연결" };
  return <div className="app-shell">{mobileNavOpen && <button className="mobile-overlay" onClick={() => setMobileNavOpen(false)} aria-label="메뉴 닫기" />}<Sidebar active={active} setActive={setActive} mobileOpen={mobileNavOpen} closeMobile={() => setMobileNavOpen(false)} /><main className="main"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="메뉴 열기"><Menu size={20} /></button><div className="breadcrumb"><span>모음</span><ChevronRight size={13} /><strong>{names[active]}</strong></div><button className="logout-button" onClick={onLogout}><LogOut size={16} />로그아웃</button></header><div className="content">{page}</div></main></div>;
}
