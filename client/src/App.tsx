import ErrorBoundary from "./components/ErrorBoundary";
import Landing from "./pages/Landing";

function AppContent() {
  return <div className="page-transition"><Landing /></div>;
}

function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

export default App;
