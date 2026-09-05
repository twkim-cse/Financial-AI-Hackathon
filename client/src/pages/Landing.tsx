import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  CreditCard,
  FileSearch,
  LogIn,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { getAuthUser, loginUser, registerUser, saveAuthTokens, saveAuthUser } from "@/lib/auth";

type AuthMode = "login" | "register";

const serviceFeatures = [
  { number: "01", icon: CreditCard, title: "보유카드 자동 연결", description: "카드사 계정을 연결하면 사용 중인 카드를 한 번에 불러와요.", action: "내 카드를 한곳에서" },
  { number: "02", icon: FileSearch, title: "거래내역 동기화", description: "카드별 최근 승인내역을 가져와 결제처와 금액을 정리해요.", action: "최근 소비를 간단하게" },
  { number: "03", icon: Target, title: "16개 카테고리 분류", description: "가맹점명과 업종을 기준으로 카페, 교통, 쇼핑 등의 소비를 자동 분류해요.", action: "소비 흐름을 카테고리로" },
  { number: "04", icon: Sparkles, title: "카드 혜택 찾기", description: "검수된 카드 약관 데이터를 바탕으로 원하는 카테고리의 혜택을 찾아요.", action: "필요한 혜택만 빠르게" },
];

function AuthModal({ initialMode, onClose, onAuthenticated }: { initialMode: AuthMode; onClose: () => void; onAuthenticated: (name: string) => void }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (mode === "register" && password.length < 8) {
      setError("비밀번호는 8자 이상 입력해 주세요.");
      return;
    }

    setPending(true);
    try {
      const normalizedEmail = email.trim();
      let authenticatedName: string;
      if (mode === "register") {
        const registeredUser = await registerUser({ name: name.trim(), email: normalizedEmail, password });
        saveAuthUser(registeredUser);
        authenticatedName = registeredUser.name;
      } else {
        const storedUser = getAuthUser();
        authenticatedName = storedUser?.email.toLowerCase() === normalizedEmail.toLowerCase()
          ? storedUser.name
          : normalizedEmail.split("@")[0] || "회원";
      }
      const tokens = await loginUser({ email: normalizedEmail, password });
      saveAuthTokens(tokens);
      onAuthenticated(authenticatedName);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "인증 요청을 처리하지 못했어요.");
    } finally {
      setPending(false);
    }
  };

  const isRegister = mode === "register";
  const disabled = pending || !email.trim() || !password || (isRegister && !name.trim());

  return (
    <div className="signup-backdrop" onMouseDown={onClose}>
      <section className="signup-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onMouseDown={event => event.stopPropagation()}>
        <button className="signup-close" onClick={onClose} aria-label="로그인 창 닫기"><X size={18} /></button>
        <div className="signup-icon">{isRegister ? <Sparkles size={20} /> : <LogIn size={20} />}</div>
        <p className="signup-kicker">WELCOME TO CARDIVE</p>
        <h2 id="auth-title">{isRegister ? <>카드 혜택을<br /><em>더 쉽게</em> 챙겨볼까요?</> : <>다시 만나서<br /><em>반가워요.</em></>}</h2>
        <p className="signup-description">{isRegister ? "회원가입 후 바로 Cardive를 시작할 수 있어요." : "가입한 이메일과 비밀번호로 로그인해 주세요."}</p>
        <div className="auth-tabs" role="tablist" aria-label="로그인 또는 회원가입 선택">
          <button className={mode === "login" ? "active" : ""} onClick={() => changeMode("login")} role="tab" aria-selected={mode === "login"}>로그인</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => changeMode("register")} role="tab" aria-selected={mode === "register"}>회원가입</button>
        </div>
        <form className="signup-form" onSubmit={handleSubmit}>
          {isRegister && <label>이름<input value={name} onChange={event => setName(event.target.value)} placeholder="이름을 입력해 주세요" autoComplete="name" autoFocus /></label>}
          <label>이메일<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" autoFocus={!isRegister} /></label>
          <label>비밀번호<input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder={isRegister ? "8자 이상 입력해 주세요" : "비밀번호를 입력해 주세요"} autoComplete={isRegister ? "new-password" : "current-password"} /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="signup-submit" type="submit" disabled={disabled}>{pending ? "잠시만 기다려 주세요…" : isRegister ? "회원가입하고 시작하기" : "로그인"}<ArrowRight size={17} /></button>
        </form>
        <small className="signup-note">인증 정보는 CardCheck 백엔드로 안전하게 전송됩니다.</small>
      </section>
    </div>
  );
}

export default function Landing({ onAuthenticated }: { onAuthenticated: (name: string) => void }) {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const pageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const items = page.querySelectorAll<HTMLElement>("[data-service-reveal]");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach(item => item.classList.add("is-visible"));
      return;
    }
    page.classList.add("reveal-ready");
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.16, rootMargin: "0px 0px -10%" });
    items.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="landing-page" ref={pageRef}>
      <nav className="landing-nav">
        <div className="landing-brand"><span className="landing-logo"><img src="/cardive-logo.png" alt="" /></span><span>Cardive</span></div>
        <button className="landing-login-link" onClick={() => setAuthMode("login")}>로그인</button>
      </nav>
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-kicker">CARD BENEFITS, MADE SIMPLE</span>
          <h1>내 카드 혜택,<br /><em>놓치지 않게</em> 챙겨요.</h1>
          <p>카드를 연결하고 거래내역을 분류해,<br />필요한 카드 혜택을 빠르게 찾아보세요.</p>
          <button className="landing-cta" onClick={() => setAuthMode("register")}>무료로 시작하기 <ArrowRight size={18} /></button>
          <small>가입은 1분이면 충분해요.</small>
        </div>
        <div className="landing-visual">
          <div className="landing-orbit orbit-one" /><div className="landing-orbit orbit-two" /><div className="landing-card-back" />
          <div className="landing-card"><div className="landing-card-top"><span>연결된 카드</span><Sparkles size={17} /></div><strong>3개</strong><p>최근 거래내역을 카테고리별로 정리했어요</p><div className="landing-meter"><span /></div><div className="landing-card-footer"><span>분류 카테고리</span><b>16개</b></div></div>
          <div className="landing-float"><Check size={15} /> 거래내역 동기화 완료</div>
        </div>
      </section>
      <section className="service-intro" aria-labelledby="service-intro-title">
        <div className="service-intro-glow" aria-hidden="true" />
        <div className="service-intro-inner">
          <header className="service-intro-heading" data-service-reveal><p>WHAT CARDIVE DOES</p><h2 id="service-intro-title">흩어진 카드와 거래내역을<span>찾기 쉬운 혜택 정보로</span></h2><div>Cardive는 보유카드와 승인내역을 연결하고, 소비를 16개 카테고리로 정리해 필요한 카드 혜택을 쉽게 찾도록 도와드려요.</div></header>
          <div className="service-feature-grid">{serviceFeatures.map(({ number, icon: Icon, title, description, action }) => <article className="service-feature-card" key={number} data-service-reveal style={{ transitionDelay: `${80 + Number(number) * 70}ms` }}><div className="service-feature-top"><span>{number}</span><i><Icon size={19} /></i></div><h3>{title}</h3><p>{description}</p><strong>{action}</strong></article>)}</div>
        </div>
      </section>
      <section className="landing-bottom"><BarChart3 size={19} /><p>카드를 연결하고 내 소비와 카드 혜택을 확인해보세요.</p><button onClick={() => setAuthMode("register")}>무료로 시작하기 <ArrowRight size={16} /></button></section>
      {authMode && <AuthModal initialMode={authMode} onClose={() => setAuthMode(null)} onAuthenticated={onAuthenticated} />}
    </main>
  );
}
