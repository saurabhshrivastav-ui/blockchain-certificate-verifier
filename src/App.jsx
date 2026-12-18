import { useState, useCallback, lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Particles from "./components/Particles";
import PageTransition from "./components/PageTransition";
import SplashScreen from "./components/SplashScreen";
import "./App.css";

// Lazy-load page components — only fetched when the route is visited
const Home = lazy(() => import("./Pages/Home"));
const Verify = lazy(() => import("./Pages/Verify"));
const Store = lazy(() => import("./Pages/Store"));
const About = lazy(() => import("./Pages/About"));

// Minimal loading fallback (matches page background so there's no flash)
const PageLoader = () => (
  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
    <span className="spinner" style={{ width: 32, height: 32 }} />
  </div>
);

function App() {
  const location = useLocation();
  const [splashDone, setSplashDone] = useState(false);

  const handleSplashFinished = useCallback(() => setSplashDone(true), []);

  return (
    <>
      {!splashDone && <SplashScreen onFinished={handleSplashFinished} />}
      <Particles />
      <Navbar />
      <main className="main-content">
        <PageTransition>
          <Suspense fallback={<PageLoader />}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/store" element={<Store />} />
              <Route path="/about" element={<About />} />
            </Routes>
          </Suspense>
        </PageTransition>
      </main>
    </>
  );
}

export default App;
