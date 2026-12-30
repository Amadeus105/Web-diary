import React, { Suspense, useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import { useAuth } from "./context/AuthContext";
import { ToastContainer } from "./components/Toast";
import ErrorBoundary from "./components/ErrorBoundary";
import { lazyPage } from "./services/lazyPage";

import CardNavbar from "./components/CardNavbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import MiniAssistant   from "./components/MiniAssistant";

// Главная грузится сразу, остальные страницы догружаются в фоне, когда браузер свободен
const Completed = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/Completed"));
const About = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/About"));
const SuggestionsPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/SuggestionsPage"));
const LoginPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/LoginPage"));
const AdminPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/AdminPage"));
const CatalogPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/CatalogPage"));
const MusicPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/MusicPage"));
const FriendsPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/FriendsPage"));
const ChatPage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/ChatPage"));
const UserProfilePage = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/UserProfilePage"));
const DiaryBook = lazyPage(() => import(/* webpackPrefetch: true */ "./pages/DiaryBook"));

// Живые обои: тяжёлая графика скачивается только для выбранной темы и не задерживает страницу
const ParticlesBackground = lazyPage(() => import("./components/Particles"));
const AuroraBackground    = lazyPage(() => import("./components/AuroraBackground"));

const ProtectedRoute = ({ children }) => {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" />;
};

const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  return user?.is_admin ? children : <Navigate to="/" />;
};

const pageVariants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
  exit:    { opacity: 0, y: -10, transition: { duration: 0.15, ease: "easeIn" } },
};

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <LazyMotion features={domAnimation}>
    <AnimatePresence mode="wait">
      <m.div
        key={location.pathname}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ width: "100%" }}
      >
        <Suspense fallback={<div style={{ minHeight: "70vh" }} aria-busy="true" />}>
        <Routes location={location}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/completed" element={<ProtectedRoute><Completed /></ProtectedRoute>} />
          <Route path="/about" element={<ProtectedRoute><About /></ProtectedRoute>} />
          <Route path="/suggestions" element={<ProtectedRoute><SuggestionsPage /></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
          <Route path="/catalog" element={<ProtectedRoute><CatalogPage /></ProtectedRoute>} />
          <Route path="/music" element={<ProtectedRoute><MusicPage /></ProtectedRoute>} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:partnerId" element={<ChatPage />} />
          <Route path="/u/:username" element={<UserProfilePage />} />
          <Route path="/diary" element={<ProtectedRoute><DiaryBook /></ProtectedRoute>} />
        </Routes>
        </Suspense>
      </m.div>
    </AnimatePresence>
    </LazyMotion>
  );
};

const DARK_THEMES = ["dark", "dark-purple", "dark-navy", "dark-forest"];

function App() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const isLight = theme === "light";

  const toggleTheme = () => {
    const newTheme = isLight
      ? DARK_THEMES[Math.floor(Math.random() * DARK_THEMES.length)]
      : "light";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  };

  return (
    <Router>
      {/* Обои не должны ронять сайт */}
      <ErrorBoundary key={theme} fallback={null}>
        <Suspense fallback={null}>
        {theme === "dark"        && <ParticlesBackground />}
        {theme === "dark-purple" && <AuroraBackground />}
        {theme === "dark-navy"   && <AuroraBackground />}
        {theme === "dark-forest" && <AuroraBackground />}
        </Suspense>
      </ErrorBoundary>

      {/* Vignette sides */}
      <div style={{
        position: "fixed",
        top: 0, left: 0,
        width: "100vw", height: "100vh",
        background: "radial-gradient(ellipse at center, transparent 60%, var(--vignette-color) 100%)",
        pointerEvents: "none",
        zIndex: 0
      }} />


      <ToastContainer />
      <CardNavbar theme={theme} toggleTheme={toggleTheme} />
      <ErrorBoundary fallback={null}><MiniAssistant /></ErrorBoundary>

      <div style={{
        paddingTop: "80px",
        minHeight: "100vh",
        backgroundColor: isLight ? "var(--bg-color)" : "transparent",
        color: "var(--text-color)",
        transition: "background-color 0.3s, color 0.3s",
        position: "relative",
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
      }}>
        <div className="container py-4" style={{ flex: 1 }}>
          <ErrorBoundary>
            <AnimatedRoutes />
          </ErrorBoundary>
        </div>
        <Footer />
      </div>
    </Router>
  );
}

export default App;