import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, CheckCircle2, ChevronRight, CreditCard, Gift, Landmark,
  LayoutDashboard, LoaderCircle, LogOut, Menu, RefreshCw, Search, ShieldCheck, X,
} from "lucide-react";
import {
  connectCards, getBenefits, getCards, getCardTransactions, syncCard,
  type CardBenefit, type CardTransaction, type ConnectedCard,
} from "@/lib/backend";
import {
  getMerchantCategoryLabel, MERCHANT_CATEGORY_LABELS, MERCHANT_CATEGORY_VALUES,
  type MerchantCategory,
} from "@shared/merchantCategories";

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
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try { setCards(await getCards()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 확인하지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);

  return <>
    <div className="page-head home-page-head"><div><p className="eyebrow">CARDCHECK</p><h1>{userName}님,<br />카드 혜택을 확인해볼까요?</h1><p className="page-copy">카드를 연결하면 거래내역을 16개 카테고리로 정리해드려요.</p></div></div>
    {loading ? <LoadingPanel /> : error ? <ErrorNotice message={error} retry={() => void loadCards()} /> : <section className="mvp-hero panel"><div className="mvp-hero-copy"><span className="mvp-step">{cards.length ? "카드 연결 완료" : "먼저 해야 할 일"}</span><h2>{cards.length ? `${cards.length}개의 카드가 연결되어 있어요.` : "사용 중인 카드를 연결해주세요."}</h2><p>{cards.length ? "거래내역을 불러온 뒤 카테고리별 혜택을 찾아볼 수 있어요." : "카드사 계정을 한 번 연결하면 보유카드를 자동으로 가져와요."}</p><button className="button mint" onClick={() => setActive(cards.length ? "cards" : "connect")}>{cards.length ? "내 카드 확인하기" : "카드 연결하기"} <ArrowRight size={17} /></button></div><div className="mvp-card-count"><CreditCard size={24} /><strong>{cards.length}</strong><span>연결된 카드</span></div></section>}
    <section className="mvp-flow"><div><b>1</b><span><strong>카드 연결</strong><small>보유카드를 불러와요</small></span></div><ChevronRight size={18} /><div><b>2</b><span><strong>거래 동기화</strong><small>최근 승인내역을 분류해요</small></span></div><ChevronRight size={18} /><div><b>3</b><span><strong>혜택 확인</strong><small>카테고리별 혜택을 찾아요</small></span></div></section>
    <section className="mvp-quick-grid"><button className="panel mvp-quick" onClick={() => setActive("benefits")}><span><Search size={20} /></span><div><h2>카테고리별 혜택 찾기</h2><p>카페, 편의점, 교통 등 원하는 혜택을 확인해보세요.</p></div><ChevronRight size={18} /></button><button className="panel mvp-quick" onClick={() => setActive("connect")}><span><Landmark size={20} /></span><div><h2>새 카드 연결하기</h2><p>카드사 계정을 연결해 보유카드를 추가하세요.</p></div><ChevronRight size={18} /></button></section>
  </>;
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

  return <div className="modal-backdrop" onMouseDown={onClose}><section className="modal mvp-transaction-modal" role="dialog" aria-modal="true" aria-labelledby="transaction-title" onMouseDown={event => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">TRANSACTIONS</p><h2 id="transaction-title">{card.cardName} 거래내역</h2><p>{maskedCardNumber(card.cardNo)}</p></div><button className="close" onClick={onClose} aria-label="거래내역 닫기"><X size={17} /></button></div><div className="modal-body">{loading ? <LoadingPanel label="거래내역을 불러오고 있어요" /> : error ? <ErrorNotice message={error} retry={() => void loadTransactions()} /> : transactions.length === 0 ? <EmptyPanel title="아직 거래내역이 없어요." description="카드 목록에서 거래내역 동기화를 먼저 실행해주세요." /> : <div className="mvp-transaction-list">{transactions.map(transaction => <article key={transaction.id}><span className="merchant-category">{transaction.category || "미분류"}</span><div><strong>{transaction.merchantName}</strong><small>{transaction.merchantType} · {formatDate(transaction.approvedAt)}</small></div><b>{won(transaction.amount)}</b></article>)}</div>}</div></section></div>;
}

function Cards({ openConnect }: { openConnect: () => void }) {
  const [cards, setCards] = useState<ConnectedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<ConnectedCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const loadCards = useCallback(async () => {
    setLoading(true); setError("");
    try { setCards(await getCards()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "카드 목록을 불러오지 못했어요."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadCards(); }, [loadCards]);
  const handleSync = async (card: ConnectedCard) => {
    setSyncingId(card.id); setMessage(""); setError("");
    try {
      const result = await syncCard(card.id);
      setMessage(`${card.cardName} 거래내역 ${result.syncedCount}건을 새로 저장했어요.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "거래내역을 동기화하지 못했어요.");
    } finally { setSyncingId(null); }
  };

  return <>
    <div className="page-head"><div><p className="eyebrow">MY CARDS</p><h1>연결된 카드를 확인하세요.</h1><p className="page-copy">거래내역을 불러오면 결제처가 16개 카테고리로 자동 분류돼요.</p></div><button className="button mint" onClick={openConnect}><Landmark size={17} />카드 연결</button></div>
    {message && <div className="mvp-notice success"><CheckCircle2 size={19} /><strong>{message}</strong></div>}
    {loading ? <LoadingPanel /> : error && cards.length === 0 ? <ErrorNotice message={error} retry={() => void loadCards()} /> : cards.length === 0 ? <EmptyPanel title="연결된 카드가 없어요." description="카드사 계정을 연결하면 보유카드를 자동으로 가져옵니다." action={<button className="button mint" onClick={openConnect}>카드 연결하기</button>} /> : <div className="mvp-card-grid">{cards.map(card => <article className="panel mvp-card" key={card.id}><div className="mvp-card-brand"><span><CreditCard size={20} /></span><small>{card.organization}</small></div><h2>{card.cardName}</h2><p>{card.cardMemberName} · {maskedCardNumber(card.cardNo)}</p><div className="mvp-card-actions"><button className="button ghost" onClick={() => setSelectedCard(card)}>거래내역</button><button className="button mint" disabled={syncingId === card.id} onClick={() => void handleSync(card)}>{syncingId === card.id ? <><LoaderCircle className="spin" size={16} />동기화 중</> : <><RefreshCw size={16} />거래 동기화</>}</button></div></article>)}</div>}
    {error && cards.length > 0 && <ErrorNotice message={error} />}
    {selectedCard && <Transactions card={selectedCard} onClose={() => setSelectedCard(null)} />}
  </>;
}

function benefitTitle(benefit: CardBenefit) {
  return benefit.benefitName || benefit.name || benefit.description || "카드 혜택";
}

function benefitSummary(benefit: CardBenefit) {
  const rate = benefit.discountRate ?? benefit.rate;
  if (rate !== undefined) return `${rate}% 혜택`;
  if (benefit.benefitAmount !== undefined) return won(benefit.benefitAmount);
  return benefit.benefitType || "혜택 적용";
}

function Benefits() {
  const [category, setCategory] = useState<MerchantCategory | "ALL">("ALL");
  const [benefits, setBenefits] = useState<CardBenefit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadBenefits = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const selected = category === "ALL" ? undefined : MERCHANT_CATEGORY_LABELS[category];
      setBenefits(await getBenefits(selected));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "혜택 정보를 불러오지 못했어요.");
    } finally { setLoading(false); }
  }, [category]);
  useEffect(() => { void loadBenefits(); }, [loadBenefits]);

  return <>
    <div className="page-head"><div><p className="eyebrow">CARD BENEFITS</p><h1>어떤 혜택을 찾고 있나요?</h1><p className="page-copy">관리자가 검수한 카드 약관 분석 결과만 보여드려요.</p></div></div>
    <section className="category-filter-panel"><div><h2>혜택 카테고리</h2><p>카테고리를 고르면 관련 카드 혜택만 확인할 수 있어요.</p></div><div className="category-filters"><button className={`category-filter ${category === "ALL" ? "active" : ""}`} onClick={() => setCategory("ALL")}>전체</button>{MERCHANT_CATEGORY_VALUES.map(value => <button key={value} className={`category-filter ${category === value ? "active" : ""}`} onClick={() => setCategory(value)}>{MERCHANT_CATEGORY_LABELS[value]}</button>)}</div></section>
    <div className="filter-result"><strong>{category === "ALL" ? "전체 카드 혜택" : `${getMerchantCategoryLabel(category)} 혜택`}</strong><span>{benefits.length}개</span></div>
    {loading ? <LoadingPanel label="혜택을 찾고 있어요" /> : error ? <ErrorNotice message={error} retry={() => void loadBenefits()} /> : benefits.length === 0 ? <EmptyPanel title="등록된 혜택이 없어요." description="선택한 카테고리의 검수 완료 혜택이 아직 등록되지 않았습니다." /> : <div className="mvp-benefit-grid">{benefits.map((benefit, index) => <article className="panel mvp-benefit" key={benefit.id ?? `${benefit.cardProductId ?? "benefit"}-${index}`}><span className="benefit-tag">{getMerchantCategoryLabel(benefit.category || (category === "ALL" ? "기타" : category))}</span><h2>{benefit.cardName || "카드 상품"}</h2><p>{benefit.issuer || benefit.organization || "카드사"}</p><strong>{benefitTitle(benefit)}</strong><div className="mvp-benefit-value">{benefitSummary(benefit)}</div>{benefit.monthlyLimit !== undefined && <small>월 한도 {won(benefit.monthlyLimit)}</small>}{(benefit.minimumSpend !== undefined || benefit.previousMonthSpend !== undefined) && <small>전월 실적 {won(benefit.minimumSpend ?? benefit.previousMonthSpend)}</small>}</article>)}</div>}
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
    <div className="page-head"><div><p className="eyebrow">CARD CONNECT</p><h1>사용 중인 카드를 연결하세요.</h1><p className="page-copy">카드사 계정 등록 후 보유카드를 자동으로 불러옵니다.</p></div></div>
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
