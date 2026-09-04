import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  CreditCard,
  FileSearch,
  Sparkles,
  Target,
  X,
} from "lucide-react";

export type LandingDestination =
  | "overview"
  | "cards"
  | "optimizer"
  | "insights"
  | "policy";

const serviceFeatures: Array<{
  number: string;
  icon: typeof CreditCard;
  title: string;
  description: string;
  action: string;
}> = [
  {
    number: "01",
    icon: CreditCard,
    title: "다중카드 통합 관리",
    description: "카드별 실적 달성률과 남은 할인 한도, 받을 수 있는 혜택을 한눈에 확인해요.",
    action: "카드 현황을 한곳에서",
  },
  {
    number: "02",
    icon: FileSearch,
    title: "AI 카드 약관 분석",
    description: "복잡한 약관에서 실적 조건과 제외 항목, 할인율과 유효기간을 자동으로 정리해요.",
    action: "복잡한 조건도 쉽게",
  },
  {
    number: "03",
    icon: Target,
    title: "예정 소비 최적화",
    description: "추가 소비 없이 예정된 지출을 가장 유리한 카드에 배분해 예상 혜택을 높여요.",
    action: "결제마다 알맞은 카드로",
  },
  {
    number: "04",
    icon: Sparkles,
    title: "이번 달 액션 플랜",
    description: "바꿀 결제와 소멸 예정 혜택을 우선순위와 근거까지 담아 이해하기 쉽게 알려드려요.",
    action: "할 일을 순서대로",
  },
];

function SignupModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="signup-backdrop" onMouseDown={onClose}>
      <section
        className="signup-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-title"
        onMouseDown={event => event.stopPropagation()}
      >
        <button className="signup-close" onClick={onClose} aria-label="회원가입 창 닫기"><X size={18} /></button>
        <div className="signup-icon">{submitted ? <Check size={20} /> : <Sparkles size={20} />}</div>
        <p className="signup-kicker">WELCOME TO CARDIVE</p>
        {submitted ? <>
          <h2 id="signup-title">신청이<br /><em>완료됐어요.</em></h2>
          <p className="signup-description">Cardive 소식을 준비되는 대로 알려드릴게요.</p>
          <button className="signup-submit" onClick={onClose}>확인</button>
        </> : <>
          <h2 id="signup-title">카드 혜택을<br /><em>더 쉽게</em> 챙겨볼까요?</h2>
          <p className="signup-description">출시 소식을 가장 먼저 받아보세요.<br />랜딩 페이지 안에서 신청이 완료됩니다.</p>
          <div className="signup-form">
            <label>이름<input value={name} onChange={event => setName(event.target.value)} placeholder="이름을 입력해 주세요" autoFocus /></label>
            <label>이메일<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
            <button className="signup-submit" disabled={!name.trim() || !email.trim()} onClick={() => setSubmitted(true)}>소식 신청하기 <ArrowRight size={17} /></button>
          </div>
          <small className="signup-note">입력한 정보는 이 데모에서 실제로 저장되지 않습니다.</small>
        </>}
      </section>
    </div>
  );
}

export default function Landing() {
  const [signupOpen, setSignupOpen] = useState(false);
  const pageRef = useRef<HTMLElement>(null);
  const openSignup = () => setSignupOpen(true);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    const items = page.querySelectorAll<HTMLElement>("[data-service-reveal]");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach(item => item.classList.add("is-visible"));
      return;
    }

    page.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -10%" },
    );
    items.forEach(item => observer.observe(item));

    return () => observer.disconnect();
  }, []);

  return (
    <main className="landing-page" ref={pageRef}>
      <nav className="landing-nav">
        <div className="landing-brand"><span className="landing-logo"><img src="/cardive-logo.png" alt="" /></span><span>Cardive</span></div>
        <button className="landing-login-link" onClick={openSignup}>출시 알림</button>
      </nav>

      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-kicker">CARD BENEFITS, MADE SIMPLE</span>
          <h1>내 카드 혜택,<br /><em>놓치지 않게</em> 챙겨요.</h1>
          <p>카드 실적부터 할인 한도까지 한눈에 보고,<br />이번 달에 더 많이 아껴보세요.</p>
          <button className="landing-cta" onClick={openSignup}>출시 소식 받기 <ArrowRight size={18} /></button>
          <small>랜딩 페이지 안에서 신청할 수 있어요.</small>
        </div>
        <div className="landing-visual">
          <div className="landing-orbit orbit-one" /><div className="landing-orbit orbit-two" /><div className="landing-card-back" />
          <div className="landing-card">
            <div className="landing-card-top"><span>이번 달 예상 절감</span><Sparkles size={17} /></div>
            <strong>₩ 18,740</strong><p>지난달보다 6,210원 더 아껴요</p><div className="landing-meter"><span /></div>
            <div className="landing-card-footer"><span>실적 달성률</span><b>100%</b></div>
          </div>
          <div className="landing-float"><Check size={15} /> 오늘은 이 카드로 결제해요</div>
        </div>
      </section>

      <section className="service-intro" aria-labelledby="service-intro-title">
        <div className="service-intro-glow" aria-hidden="true" />
        <div className="service-intro-inner">
          <header className="service-intro-heading" data-service-reveal>
            <p>WHAT CARDIVE DOES</p>
            <h2 id="service-intro-title">흩어진 카드 혜택을<span>실행 가능한 계획으로</span></h2>
            <div>Cardive는 보유 카드와 예정 소비를 함께 분석해 이번 달 어떤 결제를 어떤 카드로 해야 가장 유리한지 알려드려요.</div>
          </header>

          <div className="service-feature-grid">
            {serviceFeatures.map(({ number, icon: Icon, title, description, action }) => (
              <article
                className="service-feature-card"
                key={number}
                data-service-reveal
                style={{ transitionDelay: `${80 + Number(number) * 70}ms` }}
              >
                <div className="service-feature-top"><span>{number}</span><i><Icon size={19} /></i></div>
                <h3>{title}</h3><p>{description}</p><strong>{action}</strong>
              </article>
            ))}
          </div>

        </div>
      </section>

      <section className="landing-bottom">
        <BarChart3 size={19} /><p>내 카드가 얼마나 잘 쓰이고 있는지, 지금 바로 확인해보세요.</p>
        <button onClick={openSignup}>출시 소식 받기 <ArrowRight size={16} /></button>
      </section>

      {signupOpen && <SignupModal onClose={() => setSignupOpen(false)} />}
    </main>
  );
}
