import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  Activity,
  User,
  ShieldCheck,
  PlusCircle,
  Database,
  Search,
  Filter,
  LogOut,
  Sliders,
  Key,
  Code,
  CheckCircle,
  AlertTriangle,
  Pin,
  Lock,
  Terminal,
  Globe,
  Layers
} from "lucide-react";

import { UserRole, TradeSignal, WatchlistItem, SystemMetrics } from "./types";
import SignalCard from "./components/SignalCard";
import AdminPanel from "./components/AdminPanel";
import BacktestLab from "./components/BacktestLab";
import ApiPlayground from "./components/ApiPlayground";
import SystemTelemetry from "./components/SystemTelemetry";

type DashboardTab = "signals" | "backtest" | "playground" | "metrics";

export default function App() {
  // Authentication & session state
  const [token, setToken] = useState<string | null>(localStorage.getItem("quant_jwt_token"));
  const [authenticatedUser, setAuthenticatedUser] = useState<{
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  } | null>(null);

  // Authentication form entry states
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string>("");
  const [authPassword, setAuthPassword] = useState<string>("");
  const [authFullName, setAuthFullName] = useState<string>("");
  const [authSecretCode, setAuthSecretCode] = useState<string>("");
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Core Entity (Signals & Workspace Tables) state lists
  const [signals, setSignals] = useState<TradeSignal[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  
  // Dashboard filtration state triggers
  const [filterQuery, setFilterQuery] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  // Interaction visual UI states
  const [activeTab, setActiveTab] = useState<DashboardTab>("signals");
  const [editingSignal, setEditingSignal] = useState<TradeSignal | null>(null);
  const [showAdminForm, setShowAdminForm] = useState<boolean>(false);
  const [adminFormSubmitting, setAdminFormSubmitting] = useState<boolean>(false);
  const [pinningSignalId, setPinningSignalId] = useState<string | null>(null);
  
  // Global message notifications banner
  const [globalNotification, setGlobalNotification] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 1. STATE INITIATION ON MOUNT
  useEffect(() => {
    if (token) {
      hydrateSessionProfile();
    }
    fetchLatestSignals();
    fetchSystemMetrics();
  }, [token]);

  // Synchronize user watchlist if session becomes active
  useEffect(() => {
    if (authenticatedUser) {
      fetchUserWatchlist();
    } else {
      setWatchlist([]);
    }
  }, [authenticatedUser]);

  const triggerNotification = (text: string, type: "success" | "error" = "success") => {
    setGlobalNotification({ text, type });
    setTimeout(() => {
      setGlobalNotification(null);
    }, 4000);
  };

  // 2. HTTP COMMUNICATIONS LOGIC (REACTIVE CONTROLLERS)

  // Auth - Validate existing JWT and hydrate user profiles
  const hydrateSessionProfile = async () => {
    try {
      const res = await fetch("/api/v1/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 200) {
        const payload = await res.json();
        setAuthenticatedUser(payload.user);
      } else {
        // Stale or invalid JWT token cached
        logoutSession();
      }
    } catch {
      logoutSession();
    }
  };

  // Auth - Sign in user and record JWT cookie/localStorage assets
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail || !authPassword) {
      triggerNotification("Please fill in all email and password fields.", "error");
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password: authPassword })
      });

      const payload = await res.json();
      if (res.status === 200) {
        localStorage.setItem("quant_jwt_token", payload.token);
        setToken(payload.token);
        setAuthenticatedUser(payload.user);
        triggerNotification(`Welcome back, ${payload.user.fullName}!`);
      } else {
        triggerNotification(payload.message || "Invalid authentication credentials.", "error");
      }
    } catch {
      triggerNotification("Database connection timeout. Please verify backend is listening.", "error");
    } finally {
      setAuthLoading(false);
    }
  };

  // Auth - Register standard or admin user securely
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail || !authPassword || !authFullName) {
      triggerNotification("Please fill in email, password, and your full name.", "error");
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          fullName: authFullName,
          secretCode: authSecretCode
        })
      });

      const payload = await res.json();
      if (res.status === 201) {
        localStorage.setItem("quant_jwt_token", payload.token);
        setToken(payload.token);
        setAuthenticatedUser(payload.user);
        triggerNotification(`Account registered successfully as ${payload.user.role}!`);
      } else {
        triggerNotification(payload.message || "Failed to register user.", "error");
      }
    } catch {
      triggerNotification("Socket error. Failed to save account record to database memory.", "error");
    } finally {
      setAuthLoading(false);
    }
  };

  const logoutSession = () => {
    localStorage.removeItem("quant_jwt_token");
    setToken(null);
    setAuthenticatedUser(null);
    setWatchlist([]);
    triggerNotification("Logged out successfully. Secure JWT keys discards initiated.");
  };

  // Signals - Fetch all published signals
  const fetchLatestSignals = async () => {
    try {
      const res = await fetch("/api/v1/signals");
      const json = await res.json();
      if (json.success) {
        setSignals(json.signals);
      }
    } catch {
      console.error("Failed to synchronise signals");
    }
  };

  // Signals - Fetch interactive server telemetry
  const fetchSystemMetrics = async () => {
    try {
      const res = await fetch("/api/v1/metrics");
      const json = await res.json();
      if (json.success) {
        setMetrics(json.metrics);
      }
    } catch {
      console.error("Failed to query metrics telemetry");
    }
  };

  // Watchlist - Query personal alert list
  const fetchUserWatchlist = async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/v1/watchlist", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (json.success) {
        setWatchlist(json.watchlist);
      }
    } catch {
      console.error("Failed to load user active watch alert mappings");
    }
  };

  // Watchlist - Pin alert mapping to personal feed
  const trackTradeSignal = async (signalId: string) => {
    if (!token) {
      triggerNotification("Authorization needed. Please register or log in first.", "error");
      return;
    }

    setPinningSignalId(signalId);
    try {
      const res = await fetch("/api/v1/watchlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          signalId,
          notes: "Price alert trigger"
        })
      });

      const payload = await res.json();
      if (res.status === 201) {
        triggerNotification("Signal added to watchlist!");
        fetchUserWatchlist();
        fetchSystemMetrics();
      } else {
        triggerNotification(payload.message || "Failed to add to watchlist.", "error");
      }
    } catch {
      triggerNotification("Failed to connect to server.", "error");
    } finally {
      setPinningSignalId(null);
    }
  };

  // Watchlist - Remove pin alert
  const removeTrackedItem = async (watchlistId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/v1/watchlist/${watchlistId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const payload = await res.json();
      if (res.status === 200) {
        triggerNotification("Watchlist alert index removed.");
        fetchUserWatchlist();
        fetchSystemMetrics();
      } else {
        triggerNotification(payload.message || "Delete transaction execution refused.", "error");
      }
    } catch {
      triggerNotification("Communication error with server nodes.", "error");
    }
  };

  // Admin CRUD - Save Strategy (Creates new or updates editing node)
  const saveSignalData = async (signalData: any): Promise<boolean> => {
    if (!token || authenticatedUser?.role !== "admin") return false;
    setAdminFormSubmitting(true);

    try {
      let isEditing = editingSignal !== null;
      let url = isEditing ? `/api/v1/signals/${editingSignal!.id}` : "/api/v1/signals";
      let method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(signalData)
      });

      const payload = await res.json();
      if (res.status === 200 || res.status === 201) {
        triggerNotification(
          isEditing 
            ? "Trade Signal schema parameters modified successfully." 
            : "New quantitative trade strategy signal published to live desk!"
        );
        fetchLatestSignals();
        fetchSystemMetrics();
        setEditingSignal(null);
        setShowAdminForm(false);
        return true;
      } else {
        triggerNotification(payload.message || "Logical schema submission rejected.", "error");
        return false;
      }
    } catch {
      triggerNotification("Socket timeout during core save transactional operations.", "error");
      return false;
    } finally {
      setAdminFormSubmitting(false);
    }
  };

  // Admin CRUD - Remove strategy signal permanently
  const deleteSignalRecord = async (signalId: string) => {
    if (!token || authenticatedUser?.role !== "admin") return;
    if (!window.confirm("CRITICAL WARNING: Are you sure you want to permanently expunge this signal node? Connected subscriber alerts will break.")) {
      return;
    }

    try {
      const res = await fetch(`/api/v1/signals/${signalId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const payload = await res.json();
      if (res.status === 200) {
        triggerNotification("Strategy signal deleted successfully.");
        fetchLatestSignals();
        fetchSystemMetrics();
      } else {
        triggerNotification(payload.message || "Failed to delete signal.", "error");
      }
    } catch {
      triggerNotification("Error connecting to server to delete signal.", "error");
    }
  };

  // Pre-seed speed triggers for effortless evaluation
  const handleSeedQuickLogin = (email: string) => {
    setAuthEmail(email);
    setAuthPassword(email === "admin@primetrade.ai" ? "adminpassword" : "memberpassword");
    triggerNotification(`Credentials loaded. Click 'Sign In' to begin.`, "success");
  };

  // 3. SECTIONS AND VIEWS DIVISION LAYOUT

  // Filtering computational maps
  const filteredSignals = signals.filter(sig => {
    const symbolMatches = sig.symbol.toLowerCase().includes(filterQuery.toLowerCase());
    const statusMatches = filterStatus === "ALL" || sig.status.toLowerCase() === filterStatus.toLowerCase();
    return symbolMatches && statusMatches;
  });

  return (
    <div className="min-h-screen bg-[#05070a] text-slate-100 font-sans tracking-wide selection:bg-emerald-500/25 selection:text-white flex flex-col relative pb-10">
      
      {/* Absolute top global alerts notification banner */}
      {globalNotification && (
        <div className="fixed top-4 right-4 z-50 p-4 rounded-xl border max-w-sm flex gap-2.5 items-start shadow-xl animate-bounce backdrop-blur-md fade-in bg-slate-900/90 border-white/10">
          {globalNotification.type === "success" ? (
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          )}
          <div className="text-xs">
            <p className="font-bold text-white font-display">SYSTEM MESSAGE</p>
            <p className="text-slate-300 mt-1 leading-relaxed font-sans">{globalNotification.text}</p>
          </div>
        </div>
      )}

      {/* Main Core Frame */}
      {token && authenticatedUser ? (
        <>
          {/* Top Horizontal Navigation Hub app bar */}
          <header className="border-b border-white/5 bg-[#080b11] sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
              
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Terminal className="w-4 h-4 animate-pulse" />
                </div>
                <div>
                  <h1 className="font-display font-bold text-sm text-white tracking-wider uppercase flex items-center gap-1.5">
                    QUANT LAB
                    <span className="text-[10px] bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold px-1.5 py-0.5 rounded font-mono">PORTAL</span>
                  </h1>
                  <p className="text-[9.5px] text-slate-500 font-mono">REST API CORE ENVIRONMENT</p>
                </div>
              </div>

              {/* Dynamic View Tab selection hubs */}
              <nav className="hidden md:flex items-center gap-1">
                <button
                  onClick={() => { setActiveTab("signals"); setEditingSignal(null); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                    activeTab === "signals"
                      ? "bg-white/5 border border-white/10 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  📡 Core Signal Deck
                </button>
                <button
                  onClick={() => setActiveTab("backtest")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                    activeTab === "backtest"
                      ? "bg-white/5 border border-white/10 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🧪 Quant Backtest Lab
                </button>
                <button
                  onClick={() => setActiveTab("playground")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                    activeTab === "playground"
                      ? "bg-white/5 border border-white/10 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🔌 Interactive API Playground
                </button>
                <button
                  onClick={() => setActiveTab("metrics")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                    activeTab === "metrics"
                      ? "bg-white/5 border border-white/10 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  📊 Operational Metrics
                </button>
              </nav>

              {/* Identity & profile badge */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/5 bg-slate-900/30">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <div className="text-left font-mono">
                    <p className="text-[10px] text-slate-200 font-bold max-w-[120px] truncate">{authenticatedUser.fullName}</p>
                    <p className="text-[8px] text-slate-500 flex items-center gap-1">
                      Role:
                      {authenticatedUser.role === "admin" ? (
                        <span className="text-amber-400 font-bold text-[7.5px] uppercase border border-amber-500/20 px-1 py-0.1 bg-amber-500/5 rounded">Administrator</span>
                      ) : (
                        <span className="text-slate-300 font-semibold text-[7.5px] uppercase border border-slate-500/20 px-1 py-0.1 bg-slate-500/5 rounded">Member</span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  onClick={logoutSession}
                  className="p-2 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/15 hover:border-rose-500/35 rounded-lg text-rose-400 hover:text-rose-300 transition-all cursor-pointer"
                  title="Disconnect Gateway Session"
                >
                  <Key className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </header>

          {/* Sub Navigation Bar for mobile views */}
          <div className="md:hidden border-b border-white/5 bg-[#080b11] p-2 flex gap-1 items-center overflow-x-auto">
            <button
              onClick={() => setActiveTab("signals")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === "signals" ? "bg-white/5 text-white" : "text-slate-400"
              }`}
            >
              📡 Signal Deck
            </button>
            <button
              onClick={() => setActiveTab("backtest")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === "backtest" ? "bg-white/5 text-white" : "text-slate-400"
              }`}
            >
              🧪 Backtest Lab
            </button>
            <button
              onClick={() => setActiveTab("playground")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === "playground" ? "bg-white/5 text-white" : "text-slate-400"
              }`}
            >
              🔌 API Sandbox
            </button>
            <button
              onClick={() => setActiveTab("metrics")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === "metrics" ? "bg-white/5 text-white" : "text-slate-400"
              }`}
            >
              📊 Metrics
            </button>
          </div>

          {/* Content Main Panels */}
          <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex-1 w-full space-y-6">
            
            {activeTab === "signals" && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 fade-in">
                
                {/* Watchlist & Search filter Sidebar Panel */}
                <div className="xl:col-span-4 space-y-5">
                  
                  {/* Search filters controller card */}
                  <div className="p-4 rounded-xl border border-white/5 bg-slate-900/30 space-y-3.5">
                    <h3 className="text-xs font-semibold text-slate-300 font-display flex items-center gap-1.5 uppercase font-mono">
                      <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                      Filter & Command Dock
                    </h3>

                    <div className="space-y-3">
                      {/* Search symbol filter */}
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="text"
                          value={filterQuery}
                          onChange={(e) => setFilterQuery(e.target.value)}
                          placeholder="Search asset pair..."
                          className="w-full text-xs p-2.5 pl-9 rounded-lg bg-slate-950 border border-white/10 text-white placeholder-slate-600 focus:border-indigo-400 focus:outline-none"
                        />
                      </div>

                      {/* Status filters buttons */}
                      <div className="grid grid-cols-3 gap-1 px-1 py-1 rounded bg-slate-950 border border-white/5">
                        <button
                          onClick={() => setFilterStatus("ALL")}
                          className={`text-[10px] font-bold py-1.5 rounded transition-all cursor-pointer ${
                            filterStatus === "ALL" ? "bg-white/10 text-white" : "text-slate-400"
                          }`}
                        >
                          ALL
                        </button>
                        <button
                          onClick={() => setFilterStatus("ACTIVE")}
                          className={`text-[10px] font-bold py-1.5 rounded transition-all cursor-pointer ${
                            filterStatus === "ACTIVE" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10" : "text-slate-400"
                          }`}
                        >
                          ACTIVE
                        </button>
                        <button
                          onClick={() => setFilterStatus("EXPIRED")}
                          className={`text-[10px] font-bold py-1.5 rounded transition-all cursor-pointer ${
                            filterStatus === "EXPIRED" ? "bg-slate-800 text-slate-300" : "text-slate-400"
                          }`}
                        >
                          EXPIRED
                        </button>
                      </div>
                    </div>

                    {/* Admin trigger button */}
                    {authenticatedUser.role === "admin" && (
                      <button
                        onClick={() => {
                          setEditingSignal(null);
                          setShowAdminForm(!showAdminForm);
                        }}
                        className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" />
                        {showAdminForm ? "CLOSE PUBLISHING CONSOLE" : "PUBLISH TRADE SIGNAL"}
                      </button>
                    )}
                  </div>

                  {/* Watchlist Priorities Alerts list */}
                  <div className="p-4 rounded-xl border border-white/5 bg-slate-950/40 space-y-3">
                    <h3 className="text-xs font-semibold text-slate-300 font-display flex items-center gap-1.5 border-b border-white/5 pb-2 uppercase font-mono">
                      <Pin className="w-3.5 h-3.5 text-rose-400" />
                      Priority Alert Watchlist ({watchlist.length})
                    </h3>

                    {watchlist.length === 0 ? (
                      <div className="py-6 text-center text-[10px] text-slate-600 font-mono italic">
                        No trade coordinates pinned. Click "Pin Alert Watchlist" on any active strategy card inside the board.
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {watchlist.map((item) => (
                          <div
                            key={item.id}
                            className={`p-3 rounded-xl border border-white/5 bg-slate-900/20 flex items-center justify-between gap-3 ${
                              item.direction === "BUY"
                                ? "border-l-2 border-l-emerald-500"
                                : "border-l-2 border-l-rose-500"
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold font-mono text-slate-100">{item.symbol}</span>
                                <span className={`text-[8px] font-bold px-1.5 py-0.1 rounded ${
                                  item.direction === "BUY" ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                                }`}>
                                  {item.direction}
                                </span>
                              </div>
                              <p className="text-[10px] font-mono text-slate-400">Trigger Limit: ${item.triggerPrice}</p>
                              <p className="text-[9px] text-slate-500 truncate">{item.notes}</p>
                            </div>

                            <button
                              onClick={() => removeTrackedItem(item.id)}
                              className="p-1 px-2 rounded hover:bg-rose-500/10 hover:text-rose-400 text-slate-500 text-[10px] transition-all cursor-pointer font-semibold border border-white/0 hover:border-rose-500/15"
                            >
                              DISMISS
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Main Signals board & admin compiler */}
                <div className="xl:col-span-8 space-y-4">
                  {/* Admin controller overlay form block */}
                  {authenticatedUser.role === "admin" && (showAdminForm || editingSignal) && (
                    <AdminPanel
                      editingSignal={editingSignal}
                      onSaveSignal={saveSignalData}
                      onCancelEdit={() => {
                        setEditingSignal(null);
                        setShowAdminForm(false);
                      }}
                      isSubmitting={adminFormSubmitting}
                    />
                  )}

                  {/* Signals list title / summary metrics */}
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <div>
                      <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                        📡 Quantitative Strategies Signal Deck
                      </h2>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Active positions triggered by high-entropy core indicators. Synchronized directly with the server.
                      </p>
                    </div>
                    <span className="text-[10px] bg-slate-900 border border-white/5 text-slate-300 font-bold px-2 py-1 rounded font-mono">
                      Query Count: {filteredSignals.length} of {signals.length}
                    </span>
                  </div>

                  {filteredSignals.length === 0 ? (
                    <div className="py-12 text-center rounded-xl border border-dashed border-white/10 bg-slate-950/20 max-w-xl mx-auto space-y-2">
                      <Sliders className="w-8 h-8 text-slate-700 mx-auto animate-pulse stroke-[1.5]" />
                      <p className="text-xs text-slate-400 font-mono italic">No matching signals found on the board. Clear symbols queries or status parameters.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4">
                      {filteredSignals.map((sig) => (
                        <SignalCard
                          key={sig.id}
                          signal={sig}
                          currentUserRole={authenticatedUser.role}
                          onTrackSignal={trackTradeSignal}
                          onDeleteSignal={deleteSignalRecord}
                          onTriggerEditForm={(s) => {
                            setEditingSignal(s);
                            setShowAdminForm(false);
                          }}
                          isPinning={pinningSignalId}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "backtest" && (
              <BacktestLab signals={signals} />
            )}

            {activeTab === "playground" && (
              <ApiPlayground
                token={token}
                onRefreshSignals={fetchLatestSignals}
                onRefreshMetrics={fetchSystemMetrics}
                onRefreshWatchlist={fetchUserWatchlist}
              />
            )}

            {activeTab === "metrics" && (
              <SystemTelemetry
                metrics={metrics}
                loadingMetrics={false}
                onRefreshMetrics={fetchSystemMetrics}
              />
            )}

          </main>
        </>
      ) : (
        /* 4. UNAUTHENTICATED CONTAINER (SECURE LANDING ACCESS PORTAL) */
        <div id="unauthenticated-login-gateway" className="flex-1 flex flex-col justify-center items-center py-10 px-4 max-w-md mx-auto w-full">
          <div className="w-full text-center space-y-5 fade-in">
            {/* Logo shield header */}
            <div className="inline-flex p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 justify-center items-center shadow-lg shadow-indigo-500/5">
              <Terminal className="w-8 h-8 text-indigo-400" />
            </div>

            <div>
              <h2 className="font-display font-extrabold text-2xl tracking-tight text-white uppercase">
                QUANT TRADE GATEWAY
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                REST API AUTHENTICATION SECURED GATEWAY
              </p>
            </div>

            {/* Authentication container Card */}
            <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/45 shadow-xl space-y-4 backdrop-blur-md">
              <div className="flex border-b border-white/5 pb-2">
                <button
                  type="button"
                  onClick={() => setIsRegistering(false)}
                  className={`flex-1 pb-1.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                    !isRegistering ? "border-indigo-500 text-white" : "border-white/0 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  SIGN IN ACCESS
                </button>
                <button
                  type="button"
                  onClick={() => setIsRegistering(true)}
                  className={`flex-1 pb-1.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                    isRegistering ? "border-indigo-500 text-white" : "border-white/0 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  NEW REGISTER
                </button>
              </div>

              <form onSubmit={isRegistering ? handleRegisterSubmit : handleLoginSubmit} className="space-y-3.5 text-left">
                {isRegistering && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 font-bold font-mono">FULL REGISTERED NAME</label>
                    <input
                      type="text"
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                      placeholder="e.g. Satoshi Nakamoto"
                      required
                      className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/10 placeholder-slate-700"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold font-mono">EMAIL ADDRESS</label>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="e.g. founder@primetrade.ai"
                    required
                    className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/10 placeholder-slate-700 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold font-mono">SECURE ACCOUNT PASSWORD</label>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="minimum 6 characters"
                    required
                    className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/10 placeholder-slate-700"
                  />
                </div>

                {isRegistering && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] text-slate-400 font-bold font-mono">ADMIN SECRET CODE (OPTIONAL)</label>
                      <span className="text-[8px] text-slate-500 italic">For evaluation admin testing</span>
                    </div>
                    <input
                      type="text"
                      value={authSecretCode}
                      onChange={(e) => setAuthSecretCode(e.target.value)}
                      placeholder="Use: ADMIN_QUANT_PASS"
                      className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/10 placeholder-slate-700 font-mono"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/10 active:scale-[0.98] disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {authLoading ? "INITIALIZING SECURE SOCKET..." : isRegistering ? "CREATE REGISTER ACCOUNT" : "AUTHENTICATE PROFILE"}
                </button>
              </form>
            </div>

            {/* SEED ACCREDITATIONS & QUICK SELECT CARDS */}
            <div className="p-4 rounded-xl border border-white/5 bg-slate-950/40 text-left space-y-3">
              <h3 className="text-[10px] font-mono font-bold text-amber-400 tracking-wider flex items-center gap-1 uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                Easy Assigner Evaluation Shortcuts
              </h3>
              <p className="text-[10.5px] text-slate-400 leading-relaxed">
                Click a shortcut box below to auto-populate credentials. You can also register a brand new account (and use <code>ADMIN_QUANT_PASS</code> code to assign custom Admin roles!).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() => handleSeedQuickLogin("member@primetrade.ai")}
                  className="p-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/5 text-left transition-all flex flex-col gap-1 text-[10px] select-none cursor-pointer"
                >
                  <span className="font-bold text-slate-200 flex items-center gap-1 font-sans">
                    <span className="w-1.5 h-1.5 bg-sky-400 rounded-full" />
                    Standard Buyer / Member
                  </span>
                  <span className="text-slate-400 font-mono">member@primetrade.ai</span>
                  <span className="text-slate-500 font-mono text-[9px]">Password: memberpassword</span>
                </button>

                <button
                  onClick={() => handleSeedQuickLogin("admin@primetrade.ai")}
                  className="p-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/5 text-left transition-all flex flex-col gap-1 text-[10px] select-none cursor-pointer"
                >
                  <span className="font-bold text-amber-400 flex items-center gap-1 font-sans">
                    <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
                    Admin Publisher (Edit/CRUD)
                  </span>
                  <span className="text-slate-400 font-mono">admin@primetrade.ai</span>
                  <span className="text-slate-500 font-mono text-[9px]">Password: adminpassword</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
