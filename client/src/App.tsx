import { useEffect, useState } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { getAuthUser, isLoggedIn, logoutUser } from "./lib/auth";
import Home from "./pages/Home";
import Landing from "./pages/Landing";

function AppContent() {
  const [authenticated, setAuthenticated] = useState(isLoggedIn);
  const [userName, setUserName] = useState(() => getAuthUser()?.name || "회원");

  if (!authenticated) {
    return <div className="page-transition"><Landing onAuthenticated={(name) => {
      setUserName(name);
      setAuthenticated(true);
    }} /></div>;
  }

  const handleLogout = async () => {
    await logoutUser().catch(() => undefined);
    setAuthenticated(false);
  };

  return <div className="page-transition"><Home userName={userName} onLogout={handleLogout} initialDestination="overview" /></div>;
}

function App() {
  useEffect(() => {
    const updateJellyLight = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
      if (!target) return;
      const bounds = target.getBoundingClientRect();
      target.style.setProperty("--jelly-x", `${event.clientX - bounds.left}px`);
      target.style.setProperty("--jelly-y", `${event.clientY - bounds.top}px`);
    };
    document.addEventListener("pointermove", updateJellyLight, { passive: true });
    document.addEventListener("pointerdown", updateJellyLight, { passive: true });
    return () => {
      document.removeEventListener("pointermove", updateJellyLight);
      document.removeEventListener("pointerdown", updateJellyLight);
    };
  }, []);

  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

export default App;
