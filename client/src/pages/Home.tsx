import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, CheckCircle2, ChevronRight, CreditCard, Gift, Landmark,
  LayoutDashboard, LoaderCircle, LogOut, Menu, RefreshCw, Search, ShieldCheck, Trash2, X,
} from "lucide-react";
import {
  connectCards, deleteCard, getBenefits, getCards, getCardTransactions, getRecommendations, syncCard,
  type CardBenefit, type CardTransaction, type ConnectedCard, type Recommendation,
} from "@/lib/backend";
import { getMerchantCategoryLabel } from "@shared/merchantCategories";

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
    return typeof parsed.summary === "string" ? parsed.summary : value;
  } catch {
    return value;
  }
}

function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="mvp-notice error" role="alert"><div><strong>정보를 불러오지 못했어요.</strong><p>{message}</p></div>{retry && <button className="button ghost" onClick={retry}>다시 시도</button>}</div>;
}

function LoadingPanel({ label = "정보를 불러오고 있어요" }: { label?: string }) {
  return <div className="mvp-loading"><LoaderCircle className="spin" size={22} /><span>{label}</span></div>;
}

function EmptyPanel({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="mvp-empty"><span><CreditCard size={24} /></span><h2>{title}</h2><p>{description}</p>{action}</div>;
}

function Sidebar({ active, setActive, mobileOpen, closeMobile }: {
  active: View; setActive: (view: View) => void; mobileOpen: boolean; closeMobile: () => void;
}) {
  const nav = [
    { id: "overview" as const, label: "홈", icon: LayoutDashboard },
    { id: "cards" as const, label: "내 카드", icon: CreditCard },
    { id: "benefits" as const, label: "혜택 찾기", icon: Gift },
    { id: "connect" as const, label: "카드 연결", icon: Landmark },
  ];
  return <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
    <div className="brand"><span className="brand-mark"><img src="/cardive-logo.png" alt="" /></span><span>Cardive</span></div>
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
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try { setCards(await getCards()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 확인하지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);

  const loadRecommendations = useCallback(async () => {
    setRecommendationLoading(true); setRecommendationError("");
    try { setRecommendation(await getRecommendations()); }
    catch (requestError) { setRecommendationError(requestError instanceof Error ? requestError.message : "소비 분석을 불러오지 못했어요."); }
    finally { setRecommendationLoading(false); }
  }, []);
  useEffect(() => { void loadRecommendations(); }, [loadRecommendations]);

  const totalSpent = recommendation?.categoryAllocations.reduce((sum, item) => sum + Number(item.totalSpent || 0), 0) ?? 0;

  return <div className="kp-home-screen">
    <section className="kp-home-hero">
      {loading ? <LoadingPanel /> : error ? <ErrorNotice message={error} retry={() => void loadCards()} /> : <section className="home-feature"><div className="home-feature-copy"><p className="eyebrow">오늘의 카드</p><h1>{userName}님,<br /><em>받을 혜택</em>을<br />확인해 보세요.</h1><p>{cards.length ? `카드 ${cards.length}개의 사용 내역을 확인했어요.` : "카드를 연결하면 받을 수 있는 혜택을 알려드려요."}</p><button className="home-feature-action" onClick={() => setActive(cards.length ? "benefits" : "connect")}>{cards.length ? "혜택 확인하기" : "카드 연결하기"}<ArrowRight size={18} /></button></div><div className="home-feature-art" aria-hidden="true"><span className="home-art-label">내 카드</span><div className="home-art-card home-art-card-back" /><div className="home-art-card"><CreditCard size={24} /><strong>{cards.length}</strong><small>연결됨</small></div><i className="home-art-dot one" /><i className="home-art-dot two" /></div></section>}
    </section>
    <section className="kp-home-sheet">
      <div className="home-shelf-title"><div><span>최근 한 달</span><h2>내 카드 한눈에 보기</h2></div><button onClick={() => setActive("benefits")}>혜택 보기 <ChevronRight size={17} /></button></div>
      <section className="mvp-flow"><div><b>1</b><span><strong>카드 연결</strong><small>보유카드를 불러와요</small></span></div><ChevronRight size={18} /><div><b>2</b><span><strong>거래 동기화</strong><small>최근 승인내역을 분류해요</small></span></div><ChevronRight size={18} /><div><b>3</b><span><strong>혜택 확인</strong><small>카테고리별 혜택을 찾아요</small></span></div></section>
      <section className="mvp-quick-grid"><button className="panel mvp-quick" onClick={() => setActive("benefits")}><span><Search size={20} /></span><div><h2>카테고리별 혜택 찾기</h2><p>카페, 편의점, 교통 등 원하는 혜택을 확인해보세요.</p></div><ChevronRight size={18} /></button><button className="panel mvp-quick" onClick={() => setActive("connect")}><span><Landmark size={20} /></span><div><h2>새 카드 연결하기</h2><p>카드사 계정을 연결해 보유카드를 추가하세요.</p></div><ChevronRight size={18} /></button></section>
      <section className="spending-section" aria-labelledby="spending-title">
        <header className="spending-head"><div><span>최근 1개월 소비</span><h2 id="spending-title">{won(totalSpent)}</h2></div>{recommendation && <small>{recommendation.categoryAllocations.reduce((sum, item) => sum + item.transactionCount, 0)}건의 결제</small>}</header>
        {recommendationLoading ? <LoadingPanel label="소비와 카드 혜택을 비교하고 있어요" /> : recommendationError ? <ErrorNotice message={recommendationError} retry={() => void loadRecommendations()} /> : !recommendation || recommendation.categoryAllocations.length === 0 ? <EmptyPanel title="분석할 거래내역이 없어요." description="내 카드에서 거래내역을 동기화하면 사용액과 혜택을 비교해드려요." /> : <>
          {recommendation.totalMissedAmount > 0 && <div className="missed-benefit"><span>더 챙길 수 있는 예상 혜택</span><strong>{won(recommendation.totalMissedAmount)}</strong>{recommendation.upgradeRecommendation && <small>{recommendation.upgradeRecommendation.cardName} · {getMerchantCategoryLabel(recommendation.upgradeRecommendation.category)}</small>}</div>}
          <div className="spending-list">{recommendation.categoryAllocations.map(item => {
            const progress = item.minSpendProgress;
            const progressRate = progress?.required ? Math.min(100, Math.round((Number(progress.current) / Number(progress.required)) * 100)) : 0;
            return <article key={item.category} className="spending-row"><div className="spending-row-main"><span className="spending-category">{getMerchantCategoryLabel(item.category)}</span><div><strong>{won(item.totalSpent)}</strong><small>{item.transactionCount}건 사용</small></div></div><div className="spending-benefit"><span>{item.bestOwnedCard || "적용 가능한 보유 카드 없음"}</span><strong>{item.bestOwnedCard ? `예상 혜택 ${won(item.expectedDiscount)}` : "혜택 정보 없음"}</strong></div>{progress && <div className="spend-progress"><div><span>{progress.achieved ? "전월 실적 충족" : `실적까지 ${won(progress.remaining)}`}</span><b>{progressRate}%</b></div><i><span style={{ width: `${progressRate}%` }} /></i><small>{won(progress.current)} / {won(progress.required)}</small></div>}{item.betterCardAvailable && <div className="better-card"><span>더 유리한 카드</span><strong>{item.betterCardAvailable.cardName}</strong><small>예상 혜택 {won(item.betterCardAvailable.expectedDiscount)}</small></div>}</article>;
          })}</div>
          {readableAiSummary(recommendation.aiSummary) && <p className="spending-summary">{readableAiSummary(recommendation.aiSummary)}</p>}
        </>}
      </section>
    </section>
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

function DeleteCardDialog({ card, pending, error, onCancel, onConfirm }: {
  card: ConnectedCard;
  pending: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return <div className="modal-backdrop" onMouseDown={() => { if (!pending) onCancel(); }}><section className="modal mvp-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-card-title" aria-describedby="delete-card-description" onMouseDown={event => event.stopPropagation()}><div className="delete-card-icon"><Trash2 size={24} /></div><h2 id="delete-card-title">카드를 삭제할까요?</h2><p id="delete-card-description"><strong>{card.cardName}</strong> {maskedCardNumber(card.cardNo)} 카드와 저장된 거래내역이 함께 삭제됩니다.</p>{error && <p className="delete-card-error" role="alert">{error}</p>}<div className="delete-card-actions"><button className="button ghost" type="button" disabled={pending} onClick={onCancel}>취소</button><button className="button danger" type="button" disabled={pending} onClick={onConfirm}>{pending ? <><LoaderCircle className="spin" size={16} />삭제 중</> : <><Trash2 size={16} />삭제하기</>}</button></div></section></div>;
}

function Cards({ openConnect }: { openConnect: () => void }) {
  const [cards, setCards] = useState<ConnectedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<ConnectedCard | null>(null);
  const [cardToDelete, setCardToDelete] = useState<ConnectedCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [message, setMessage] = useState("");
  const [monthSpent, setMonthSpent] = useState<number | null>(null);
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try { setCards(await getCards()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 불러오지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);
  useEffect(() => {
    void getRecommendations()
      .then(result => setMonthSpent(result.categoryAllocations.reduce((sum, item) => sum + Number(item.totalSpent || 0), 0)))
      .catch(() => setMonthSpent(null));
  }, []);
  const handleSync = async (card: ConnectedCard) => {
    setSyncingId(card.id); setMessage(""); setError("");
    try {
      const result = await syncCard(card.id);
      setMessage(`${card.cardName} 거래내역 ${result.syncedCount}건을 새로 저장했어요.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "거래내역을 동기화하지 못했어요.");
    } finally { setSyncingId(null); }
  };
  const confirmDelete = (card: ConnectedCard) => {
    setDeleteError("");
    setCardToDelete(card);
  };
  const handleDelete = async () => {
    if (!cardToDelete) return;
    const card = cardToDelete;
    setDeletingId(card.id); setDeleteError(""); setMessage("");
    try {
      await deleteCard(card.id);
      setCards(current => current.filter(item => item.id !== card.id));
      if (selectedCard?.id === card.id) setSelectedCard(null);
      setCardToDelete(null);
      setMessage(`${card.cardName} 카드를 삭제했어요.`);
    } catch (requestError) {
      setDeleteError(requestError instanceof Error ? requestError.message : "카드를 삭제하지 못했어요.");
    } finally { setDeletingId(null); }
  };

  return <>
    <div className="page-head cards-page-head"><div><p className="eyebrow">내 카드</p><h1>카드</h1></div><button className="cards-connect-action" onClick={openConnect}><span>+</span> 카드 연결</button></div>
    {!loading && !error && <section className="cards-spend-summary"><span>최근 한 달 쓴 돈</span><strong>{monthSpent === null ? "—" : won(monthSpent)}</strong><small>{monthSpent === null ? "카드에서 내역 불러오기를 눌러주세요" : `연결한 카드 ${cards.length}개 기준`}</small></section>}
    {message && <div className="mvp-notice success"><CheckCircle2 size={19} /><strong>{message}</strong></div>}
    {loading ? <LoadingPanel /> : error && cards.length === 0 ? <ErrorNotice message={error} retry={() => void loadCards()} /> : cards.length === 0 ? <EmptyPanel title="연결한 카드가 없어요" description="카드를 연결하면 사용 내역과 혜택을 확인할 수 있어요." action={<button className="button mint" onClick={openConnect}>카드 연결하기</button>} /> : <section className="wallet-section"><div className="wallet-section-head"><div><span>내 월렛</span><h2>연결한 카드</h2></div><small>{cards.length}개</small></div><div className="wallet-card-grid">{cards.map((card, index) => <article className="wallet-card" key={card.id}><div className="wallet-card-body"><div className={`wallet-card-plate tone-${index % 4}`}><span /><b>Cardive</b></div><div className="wallet-card-info"><small>{card.organization}</small><h2>{card.cardName}</h2><p>{card.cardMemberName} · {maskedCardNumber(card.cardNo)}</p></div><button className="wallet-history-row" onClick={() => setSelectedCard(card)}><span><small>최근 사용 내역</small><strong>결제 내역 확인하기</strong></span><ChevronRight size={22} /></button></div><div className="wallet-card-actions"><button onClick={() => setSelectedCard(card)}><Search size={19} /><span>사용 내역</span></button><button disabled={syncingId === card.id || deletingId === card.id} onClick={() => void handleSync(card)}>{syncingId === card.id ? <LoaderCircle className="spin" size={19} /> : <RefreshCw size={19} />}<span>{syncingId === card.id ? "불러오는 중" : "새로고침"}</span></button><button type="button" disabled={deletingId === card.id || syncingId === card.id} onClick={() => confirmDelete(card)} aria-label={`${card.cardName} 카드 삭제`}><Trash2 size={19} /><span>카드 삭제</span></button></div></article>)}</div></section>}
    {error && cards.length > 0 && <ErrorNotice message={error} />}
    {selectedCard && <Transactions card={selectedCard} onClose={() => setSelectedCard(null)} />}
    {cardToDelete && <DeleteCardDialog card={cardToDelete} pending={deletingId === cardToDelete.id} error={deleteError} onCancel={() => { setCardToDelete(null); setDeleteError(""); }} onConfirm={() => void handleDelete()} />}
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

function Benefits() {
  const [selectedCardName, setSelectedCardName] = useState<string | "ALL">("ALL");
  const [benefitCatalog, setBenefitCatalog] = useState<CardBenefit[]>([]);
  const [connectedCards, setConnectedCards] = useState<ConnectedCard[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageError, setUsageError] = useState("");
  const [selectedWalletCard, setSelectedWalletCard] = useState<ConnectedCard | null>(null);
  const loadUsage = useCallback(async () => {
    setUsageLoading(true); setUsageError("");
    try {
      const [nextRecommendation, catalog, nextCards] = await Promise.all([getRecommendations(), getBenefits(), getCards()]);
      setRecommendation(nextRecommendation);
      setBenefitCatalog(catalog);
      setConnectedCards(nextCards);
    }
    catch (requestError) { setUsageError(requestError instanceof Error ? requestError.message : "혜택 사용 현황을 불러오지 못했어요."); }
    finally { setUsageLoading(false); }
  }, []);
  useEffect(() => { void loadUsage(); }, [loadUsage]);

  const benefitUsage = useMemo(() => {
    const allocations = recommendation?.categoryAllocations.filter(item => item.bestOwnedCard
      && (selectedCardName === "ALL" || normalizedName(item.bestOwnedCard) === normalizedName(selectedCardName))) ?? [];
    const used = allocations.reduce((sum, item) => sum + Number(item.expectedDiscount || 0), 0);
    const tracked = allocations.map(item => {
      const caps = benefitCatalog
        .filter(benefit => getMerchantCategoryLabel(benefit.category || "기타") === getMerchantCategoryLabel(item.category)
          && normalizedName(benefit.cardName) === normalizedName(item.bestOwnedCard))
        .map(benefit => Number(benefit.monthlyLimit || 0))
        .filter(limit => limit > 0);
      return caps.length ? Math.max(...caps) : 0;
    }).reduce((sum, limit) => sum + limit, 0);
    const rate = tracked > 0 ? Math.min(100, Math.round((used / tracked) * 100)) : 0;
    return { used, tracked, remaining: Math.max(0, tracked - used), rate };
  }, [benefitCatalog, recommendation, selectedCardName]);

  const categoryBenefitBreakdown = useMemo(() => {
    const items = recommendation?.categoryAllocations
      .filter(item => Number(item.expectedDiscount || 0) > 0
        && (selectedCardName === "ALL" || normalizedName(item.bestOwnedCard) === normalizedName(selectedCardName)))
      .map(item => ({
        category: getMerchantCategoryLabel(item.category),
        amount: Number(item.expectedDiscount || 0),
        spent: Number(item.totalSpent || 0),
      }))
      .sort((a, b) => b.amount - a.amount) ?? [];
    const maximum = Math.max(...items.map(item => item.amount), 0);
    return items.map(item => ({ ...item, rate: maximum > 0 ? Math.max(7, Math.round((item.amount / maximum) * 100)) : 0 }));
  }, [recommendation, selectedCardName]);

  const selectedCardLabel = selectedCardName === "ALL" ? "모든 카드" : selectedCardName;
  const selectedWalletBenefits = selectedWalletCard
    ? benefitCatalog.filter(benefit => normalizedName(benefit.cardName) === normalizedName(selectedWalletCard.cardName))
    : [];

  return <>
    <div className="page-head"><div><p className="eyebrow">내 혜택</p><h1>받은 혜택과<br />남은 혜택</h1><p className="page-copy">내가 쓴 금액을 카드 혜택과 비교했어요.</p></div></div>
    <section className="benefit-wallet-picker" aria-label="혜택을 확인할 카드 선택"><div className="benefit-wallet-picker-head"><div><span>내 월렛</span><h2>카드를 눌러 혜택을 확인하세요</h2></div><small>{connectedCards.length}개 연결됨</small></div><div className="benefit-card-picker"><button className={selectedCardName === "ALL" ? "active" : ""} onClick={() => { setSelectedCardName("ALL"); setSelectedWalletCard(null); }}><span className="picker-all"><Gift size={18} /></span><strong>전체</strong><small>모든 카드</small></button>{connectedCards.map((card, index) => <button key={card.id} className={selectedCardName === card.cardName ? "active" : ""} onClick={() => { setSelectedCardName(card.cardName); setSelectedWalletCard(card); }}><span className={`picker-card tone-${index % 4}`}><i /></span><strong>{card.cardName}</strong><small>{maskedCardNumber(card.cardNo)}</small></button>)}</div></section>
    <section className="benefit-usage-board" aria-labelledby="benefit-usage-title">
      <div className="benefit-usage-copy"><span>최근 한 달 · {selectedCardLabel}</span><h2 id="benefit-usage-title">이번 달 받은 혜택</h2><p>카드 사용 내역을 월 혜택 한도와 비교했어요.</p></div>
      {usageLoading ? <LoadingPanel label="혜택을 계산하고 있어요" /> : usageError ? <ErrorNotice message={usageError} retry={() => void loadUsage()} /> : benefitUsage.used === 0 && benefitUsage.tracked === 0 ? <div className="benefit-usage-empty"><Gift size={22} /><div><strong>아직 계산할 혜택이 없어요.</strong><p>카드를 연결하고 사용 내역을 불러오면 여기에 표시돼요.</p></div></div> : <div className="benefit-usage-visual"><div className="benefit-ring" style={{ "--usage-rate": `${benefitUsage.rate}%` } as React.CSSProperties}><div><small>받은 혜택</small><strong>{won(benefitUsage.used)}</strong><span>한도의 {benefitUsage.rate}%</span></div></div><dl><div><dt><i className="usage-dot used" />받은 혜택</dt><dd>{won(benefitUsage.used)}</dd></div><div><dt><i className="usage-dot remaining" />남은 혜택</dt><dd>{benefitUsage.tracked ? won(benefitUsage.remaining) : "한도 없음"}</dd></div><div><dt>전체 월 한도</dt><dd>{benefitUsage.tracked ? won(benefitUsage.tracked) : "—"}</dd></div></dl></div>}
    </section>
    {!usageLoading && !usageError && categoryBenefitBreakdown.length > 0 && <section className="category-benefit-chart" aria-labelledby="category-benefit-chart-title"><header><div><span>어디에서 할인받았나요?</span><h2 id="category-benefit-chart-title">카테고리별 받은 혜택</h2></div><strong>{won(categoryBenefitBreakdown.reduce((sum, item) => sum + item.amount, 0))}</strong></header><div className="category-benefit-bars">{categoryBenefitBreakdown.map((item, index) => <div className="category-benefit-row" key={item.category}><div className="category-benefit-label"><i>{index + 1}</i><span><strong>{item.category}</strong><small>{won(item.spent)} 사용</small></span><b>{won(item.amount)}</b></div><div className="category-benefit-track"><span style={{ width: `${item.rate}%` }} /></div></div>)}</div></section>}
    {connectedCards.length > 0 && <section className="benefit-next-step"><span><CreditCard size={20} /></span><div><strong>카드별 혜택도 바로 볼 수 있어요</strong><p>위 월렛에서 카드를 누르면 적용되는 혜택만 보여드려요.</p></div></section>}
    {selectedWalletCard && <div className="modal-backdrop" onMouseDown={() => setSelectedWalletCard(null)}><section className="card-benefit-sheet" role="dialog" aria-modal="true" aria-labelledby="card-benefit-sheet-title" onMouseDown={event => event.stopPropagation()}>
      <header><span className="card-benefit-sheet-plate"><i /></span><div><small>내 카드 혜택</small><h2 id="card-benefit-sheet-title">{selectedWalletCard.cardName}</h2><p>{maskedCardNumber(selectedWalletCard.cardNo)}</p></div><button className="close" onClick={() => setSelectedWalletCard(null)} aria-label="카드 혜택 닫기"><X size={19} /></button></header>
      <div className="card-benefit-sheet-summary"><span>적용되는 혜택</span><strong>{selectedWalletBenefits.length}개</strong></div>
      {selectedWalletBenefits.length === 0 ? <div className="card-benefit-sheet-empty"><Gift size={22} /><strong>연결된 혜택을 찾지 못했어요</strong><p>카드 상품 정보가 연결되면 이곳에서 바로 확인할 수 있어요.</p></div> : <div className="card-benefit-sheet-list">{selectedWalletBenefits.map((benefit, index) => {
        const allocation = matchingAllocation(benefit, recommendation);
        const used = Number(allocation?.expectedDiscount || 0);
        const limit = Number(benefit.monthlyLimit || 0);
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
    <div className="page-head"><div><p className="eyebrow">카드 연결</p><h1>어떤 카드를<br />쓰고 있나요?</h1><p className="page-copy">카드사를 고르고 로그인하면 내 카드를 불러와요.</p></div></div>
    <div className="connect-grid"><section className="panel mvp-connect-form"><div className="panel-head"><div><h2 className="panel-title">카드사 계정 정보</h2><p className="panel-description">입력한 비밀번호는 백엔드에서 즉시 암호화되어 CODEF로 전달됩니다.</p></div><ShieldCheck size={20} /></div>
      {connectedCards.length ? <div className="mvp-connect-success"><span><CheckCircle2 size={26} /></span><h2>카드 연결이 완료됐어요.</h2><p>{connectedCards.length}개의 카드를 가져왔습니다.</p><button className="button mint" onClick={onConnected}>내 카드 확인하기 <ArrowRight size={16} /></button></div> : <form className="mvp-form" onSubmit={handleSubmit}>
        <fieldset className="issuer-fieldset"><legend>연결할 카드사를 선택해주세요</legend><div className="issuer-grid">{CARD_COMPANIES.map(company => <button className={`issuer-option ${organization === company.code ? "selected" : ""}`} type="button" key={company.code} aria-pressed={organization === company.code} onClick={() => setOrganization(company.code)}><span className={`issuer-mark ${company.tone}`}>{company.mark}</span><strong>{company.name}</strong>{organization === company.code && <CheckCircle2 size={17} />}</button>)}</div><small>IBK기업은행 발급 카드는 BC카드 기관으로 연결됩니다.</small></fieldset>
        <label>카드사 로그인 아이디<input className="field" value={loginId} onChange={event => setLoginId(event.target.value)} placeholder="카드사 아이디" autoComplete="username" /></label>
        <label>카드사 로그인 비밀번호<input className="field" type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="카드사 비밀번호" autoComplete="current-password" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}<button className="button mint mvp-submit" type="submit" disabled={pending || !organization || !loginId.trim() || !password}>{pending ? <><LoaderCircle className="spin" size={17} />카드를 불러오고 있어요</> : <>카드 연결하기 <ArrowRight size={17} /></>}</button>
      </form>}
    </section><section className="panel connect-card"><h2 className="panel-title">연결하면 이렇게 동작해요</h2><div className="feature-steps"><div className="feature-step"><span className="feature-no">01</span><div><h3>보유카드 자동 등록</h3><p>카드사 계정에서 사용 중인 카드를 가져와요.</p></div></div><div className="feature-step"><span className="feature-no">02</span><div><h3>승인내역 동기화</h3><p>카드별 최근 거래내역을 안전하게 불러와요.</p></div></div><div className="feature-step"><span className="feature-no">03</span><div><h3>16개 카테고리 분류</h3><p>가맹점명과 업종을 기준으로 소비를 자동 분류해요.</p></div></div></div></section></div>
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
  const names: Record<View, string> = { overview: "홈", cards: "내 카드", benefits: "혜택 찾기", connect: "카드 연결" };
  return <div className="app-shell">{mobileNavOpen && <button className="mobile-overlay" onClick={() => setMobileNavOpen(false)} aria-label="메뉴 닫기" />}<Sidebar active={active} setActive={setActive} mobileOpen={mobileNavOpen} closeMobile={() => setMobileNavOpen(false)} /><main className="main"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="메뉴 열기"><Menu size={20} /></button><div className="breadcrumb"><span>Cardive</span><ChevronRight size={13} /><strong>{names[active]}</strong></div><button className="logout-button" onClick={onLogout}><LogOut size={16} />로그아웃</button></header><div className="content">{page}</div></main></div>;
}
