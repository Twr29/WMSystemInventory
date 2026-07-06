import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import DashboardView from "./components/DashboardView";
import MasterDataView from "./components/MasterDataView";
import TransaksiView from "./components/TransaksiView";
import StokView from "./components/StokView";
import ImportView from "./components/ImportView";
import AIStokView from "./components/AIStokView";
import SettingsView from "./components/SettingsView";
import { KeyRound, Mail, Layers, ShieldCheck, RefreshCw } from "lucide-react";

export default function App() {
  const [user, setUser] = useState<{ id: string; username: string; name: string; role: string; email: string; signature?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Login states
  const [email, setEmail] = useState("admin@wmsystem.com");
  const [password, setPassword] = useState("admin123");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const updateUserSignature = (sigUrl: string) => {
    if (user) {
      const updated = { ...user, signature: sigUrl };
      setUser(updated);
      localStorage.setItem("wms_user_session", JSON.stringify(updated));
    }
  };

  // Restore session on load
  useEffect(() => {
    const saved = localStorage.getItem("wms_user_session");
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {
        localStorage.removeItem("wms_user_session");
      }
    }
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Invalid credentials.");
      }

      setUser(data.user);
      localStorage.setItem("wms_user_session", JSON.stringify(data.user));
    } catch (err: any) {
      setLoginError(err.message || "Gagal menghubungi server.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("wms_user_session");
    setActiveTab("dashboard");
  };

  const handleRefreshAll = () => {
    // Triggers sub-component re-fetches indirectly
    const current = activeTab;
    setActiveTab("");
    setTimeout(() => setActiveTab(current), 10);
  };

  // 1. UNRESTRICTED ACCESS CHECK: If user is not logged in, show corporate login overlay
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans selection:bg-primary-container selection:text-primary">
        <div className="w-full max-w-4xl bg-surface-container-lowest rounded-2xl shadow-xl border border-outline-variant overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[500px]">
          
          {/* Left Decorative Column */}
          <div className="hidden md:flex md:col-span-5 bg-gradient-to-br from-primary to-primary-container p-8 flex-col justify-between text-on-primary relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.1),transparent_70%)]"></div>
            <div className="absolute top-[-50px] right-[-50px] w-48 h-48 bg-white/5 rounded-full blur-2xl"></div>
            
            <div className="flex items-center gap-2 z-10">
              <Layers className="w-8 h-8 text-on-primary-container" />
              <span className="font-display font-extrabold text-xl tracking-tight uppercase">WMSystem Inventory</span>
            </div>

            <div className="z-10 space-y-4">
              <h3 className="font-display font-bold text-lg leading-snug">Enterprise Warehouse Management</h3>
              <p className="text-xs text-on-primary-container/85 leading-relaxed">
                Platform pusat kontrol logistik pintar untuk manajemen aset, opname sirkulasi stok, dan prediksi optimasi bertenaga AI.
              </p>
              <div className="flex items-center gap-2 pt-2 text-[10px] text-on-primary-container font-mono bg-white/10 px-3 py-1.5 rounded-lg border border-white/15 w-fit">
                <ShieldCheck className="w-4 h-4 text-green-400" />
                <span>Encrypted Enterprise Security</span>
              </div>
            </div>

            <div className="text-[10px] text-on-primary-container/60 font-mono z-10 flex flex-col gap-0.5">
              <span>System Admin Portal • Version 1.0.0</span>
              <span className="font-sans font-bold text-white">by Firda Maulana</span>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="col-span-1 md:col-span-7 p-8 flex flex-col justify-center bg-surface-container-lowest">
            <div className="max-w-md w-full mx-auto space-y-6">
              
              {/* Form Title */}
              <div>
                <h2 className="font-display text-xl font-extrabold text-on-surface tracking-tight">Login Administrator</h2>
                <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
                  Gunakan email dan password default di bawah untuk masuk ke dashboard pergudangan.
                </p>
              </div>

              {loginError && (
                <div className="p-3.5 bg-error-container/10 border border-error/20 rounded-xl text-error text-xs font-semibold flex items-center gap-2 animate-fade-in">
                  <span>⚠️</span>
                  <span>{loginError}</span>
                </div>
              )}

              {/* Login Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                    Alamat Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-outline w-4 h-4" />
                    <input
                      type="email"
                      required
                      placeholder="admin@wmsystem.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl text-xs text-on-surface focus:outline-none focus:border-primary transition-all font-medium font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                    Password Otorisasi
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-outline w-4 h-4" />
                    <input
                      type="password"
                      required
                      placeholder="admin123"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl text-xs text-on-surface focus:outline-none focus:border-primary transition-all font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3 bg-primary text-on-primary font-bold text-xs rounded-xl hover:bg-primary-container shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-75 mt-2"
                >
                  {loginLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifikasi Kredensial...</span>
                    </>
                  ) : (
                    <span>Masuk ke Dashboard</span>
                  )}
                </button>
              </form>

              {/* Helper Quick Credentials box */}
              <div className="p-4 bg-slate-50 border border-outline-variant/40 rounded-xl space-y-1.5 text-[11px] text-on-surface-variant font-mono">
                <p className="font-semibold text-primary">⚡ QUICK DEMO LOGIN DETAILS:</p>
                <div className="flex justify-between border-b border-outline-variant/30 pb-1">
                  <span>Email:</span>
                  <span className="font-bold select-all text-on-surface">admin@wmsystem.com</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span>Password:</span>
                  <span className="font-bold select-all text-on-surface">admin123</span>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    );
  }

  // Determine header page title
  const getHeaderTitle = () => {
    switch (activeTab) {
      case "dashboard": return "Dashboard Overview";
      case "master-data": return "Master Data Directory";
      case "transaksi": return "Operations Hub & Transaksi";
      case "stok": return "Stock Card";
      case "import": return "Data Import Wizard";
      case "ai-stok": return "AI Stock Optimization";
      case "settings": return "System Configuration";
      default: return "WMSystem Dashboard";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-primary-container selection:text-primary">
      {/* 2. Side Navigation Menu */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        onLogout={handleLogout} 
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
      />

      {/* 3. Top Header navigation bar */}
      <Header 
        title={getHeaderTitle()} 
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        user={user}
        onLogout={handleLogout}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        setActiveTab={setActiveTab}
        onUpdateSignature={updateUserSignature}
      />

      {/* 4. Scrollable core content layout view container (Fully responsive) */}
      <main className="absolute left-0 lg:left-[260px] top-[60px] right-0 bottom-0 overflow-y-auto px-4 sm:px-8 py-6 z-10 bg-slate-50 transition-all duration-300">
        <div className="max-w-7xl mx-auto">
          {activeTab === "dashboard" && (
            <DashboardView 
              onNavigateToTransaksi={() => setActiveTab("transaksi")} 
              searchQuery={searchQuery}
            />
          )}

          {activeTab === "master-data" && (
            <MasterDataView searchQuery={searchQuery} user={user} />
          )}

          {activeTab === "transaksi" && (
            <TransaksiView searchQuery={searchQuery} user={user} />
          )}

          {activeTab === "stok" && (
            <StokView 
              onNavigateToTransaksi={() => setActiveTab("transaksi")} 
              searchQuery={searchQuery} 
            />
          )}

          {activeTab === "import" && (
            <ImportView onRefreshAll={handleRefreshAll} />
          )}

          {activeTab === "ai-stok" && (
            <AIStokView />
          )}

          {activeTab === "settings" && (
            <SettingsView />
          )}
        </div>
      </main>
    </div>
  );
}
