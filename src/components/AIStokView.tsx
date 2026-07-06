import { useState, useEffect } from "react";
import Markdown from "react-markdown";
import { 
  BrainCircuit, 
  Cpu, 
  Sliders, 
  Sparkles, 
  Calendar, 
  ShieldAlert, 
  Bot, 
  RefreshCw, 
  X,
  FileText,
  Save,
  TrendingUp,
  ArrowRight
} from "lucide-react";
import { Item } from "../types";

export default function AIStokView() {
  // Load settings from localStorage or defaults
  const [safetyFactor, setSafetyFactor] = useState<number>(() => {
    const saved = localStorage.getItem("ai_stock_safety_factor");
    return saved ? parseFloat(saved) : 1.2;
  });
  const [leadTime, setLeadTime] = useState<number>(() => {
    const saved = localStorage.getItem("ai_stock_lead_time");
    return saved ? parseInt(saved) : 7;
  });
  const [categoryFocus, setCategoryFocus] = useState<string>(() => {
    const saved = localStorage.getItem("ai_stock_category_focus");
    return saved || "All Categories";
  });
  const [report, setReport] = useState<string | null>(() => {
    return localStorage.getItem("ai_stock_last_report");
  });

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState("");
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Fetch items on mount to compute dynamic previews
  const fetchItems = async () => {
    try {
      const res = await fetch("/api/items");
      if (res.ok) {
        const data = await setItems(await res.json());
      }
    } catch (err) {
      console.error("Error fetching items for AI preview:", err);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  // Save current settings as active presets
  const handleSaveSettings = () => {
    localStorage.setItem("ai_stock_safety_factor", String(safetyFactor));
    localStorage.setItem("ai_stock_lead_time", String(leadTime));
    localStorage.setItem("ai_stock_category_focus", categoryFocus);
    if (report) {
      localStorage.setItem("ai_stock_last_report", report);
    }
    
    setSuccessMsg("Pengaturan terakhir berhasil disimpan di browser Anda!");
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const runAnalysisStages = async () => {
    setLoading(true);
    setReport(null);
    setError(null);

    const stages = [
      "Mengumpulkan snapshot inventory pergudangan...",
      "Menyusun urutan riwayat transaksi sirkulasi...",
      "Mengirim data aman ke sistem enkripsi server...",
      "Melakukan komputasi statistik parameter safety stock...",
      "Menghubungi model AI Gemini 3.5 Flash...",
      "Menganalisis anomali pergudangan..."
    ];

    // Stagger loading indicators for UX
    for (let i = 0; i < stages.length; i++) {
      setLoadingStage(stages[i]);
      await new Promise(r => setTimeout(r, 400));
    }

    try {
      const res = await fetch("/api/ai-stok/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ safetyFactor, leadTime, categoryFocus })
      });

      if (!res.ok) {
        throw new Error("Gagal melakukan prediksi AI. Silakan periksa koneksi server.");
      }

      const data = await res.json();
      setReport(data.analysisText);
      setIsDemo(data.isDemo);
      
      // Auto-save last generated report to localStorage
      localStorage.setItem("ai_stock_last_report", data.analysisText);
      localStorage.setItem("ai_stock_safety_factor", String(safetyFactor));
      localStorage.setItem("ai_stock_lead_time", String(leadTime));
      localStorage.setItem("ai_stock_category_focus", categoryFocus);
    } catch (err: any) {
      setError(err.message || "Failed to process AI analysis.");
    } finally {
      setLoading(false);
    }
  };

  // Filter items based on selected category and UNSAFE status (KRITIS or WARNING)
  const filteredItems = items.filter(item => {
    const matchesCategory = categoryFocus === "All Categories" || item.category.toLowerCase() === categoryFocus.toLowerCase();
    const isUnsafe = item.status === "KRITIS" || item.status === "WARNING";
    return matchesCategory && isUnsafe;
  });

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">AI Stock Optimization</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Audit stok cerdas, peramalan restock otomatis, dan manajemen risiko rantai pasok bertenaga Gemini 3.5 Flash.
          </p>
        </div>
        <button
          onClick={handleSaveSettings}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-white border border-outline-variant rounded-xl text-xs font-bold text-primary hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
        >
          <Save className="w-4 h-4 text-primary" />
          <span>Simpan Setting Terakhir</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-100 text-red-800 rounded-xl text-xs font-semibold flex justify-between items-center animate-fade-in">
          <span>{error}</span>
          <button onClick={() => setError(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-green-100 text-green-800 rounded-xl text-xs font-semibold flex justify-between items-center animate-fade-in">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Configuration & Report Grid Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Left column: Audit Config & Real-Time Forecast Preview */}
        <div className="xl:col-span-1 space-y-6">
          
          {/* Audit Config Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
                <Sliders className="w-5 h-5 text-primary" />
                <span>Audit Configuration</span>
              </h2>
              <span className="text-[10px] font-mono font-bold bg-primary-container text-on-primary-container px-2.5 py-0.5 rounded-full">
                Saved Locally
              </span>
            </div>

            <div className="space-y-4">
              {/* Safety Multiplier Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold">
                    Safety Margin Factor
                  </label>
                  <span className="text-xs font-bold font-mono text-primary">{safetyFactor}x</span>
                </div>
                <p className="text-[11px] text-outline">Multiplier buffer pengaman stok terhadap fluktuasi permintaan tak terduga.</p>
                <input
                  type="range"
                  min="1.0"
                  max="2.5"
                  step="0.1"
                  value={safetyFactor}
                  onChange={(e) => setSafetyFactor(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-surface-container rounded-lg appearance-none cursor-pointer accent-primary"
                />
              </div>

              {/* Lead Time Days Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold">
                    Lead Time Buffer
                  </label>
                  <span className="text-xs font-bold font-mono text-primary">{leadTime} Hari</span>
                </div>
                <p className="text-[11px] text-outline">Estimasi rata-rata waktu pengiriman barang dari pemesanan diletakkan.</p>
                <input
                  type="range"
                  min="3"
                  max="30"
                  step="1"
                  value={leadTime}
                  onChange={(e) => setLeadTime(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-surface-container rounded-lg appearance-none cursor-pointer accent-primary"
                />
              </div>

              {/* Target Category Filter */}
              <div className="space-y-2">
                <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                  Target Category Focus
                </label>
                <select
                  value={categoryFocus}
                  onChange={(e) => setCategoryFocus(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:border-primary cursor-pointer outline-none font-semibold"
                >
                  <option value="All Categories">All Categories</option>
                  <option value="Electronics">Electronics Only</option>
                  <option value="Hardware">Hardware Only</option>
                  <option value="Mechanical">Mechanical Only</option>
                </select>
              </div>
            </div>

            <div className="pt-6 border-t border-outline-variant/55 flex gap-2">
              <button
                onClick={runAnalysisStages}
                disabled={loading}
                className="w-full py-3.5 bg-primary hover:bg-primary/90 text-on-primary font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer disabled:opacity-70"
              >
                <BrainCircuit className={`w-4 h-4 ${loading ? 'animate-pulse' : ''}`} />
                <span>Run AI Stock Audit</span>
              </button>
            </div>
          </div>

          {/* REAL-TIME PREVIEW PANEL (Calculated Safety Stock Preview) */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-start flex-col gap-1.5 sm:flex-row sm:items-center">
              <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                <span>Preview AI Safety Stock</span>
              </h2>
              <span className="text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                ⚠️ Stok Tidak Aman Saja (Kritis/Warning)
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant">
              Kalkulasi instan batas minimum stock aman berdasarkan slider di atas: <code className="font-bold bg-slate-100 p-0.5 rounded">ADU * LeadTime * SafetyFactor</code>.
            </p>

            <div className="max-h-[310px] overflow-y-auto space-y-3 pr-1 table-scroll">
              {filteredItems.length === 0 ? (
                <p className="text-xs text-outline italic text-center py-4">No master items registered</p>
              ) : (
                filteredItems.map(item => {
                  const adu = item.adu || 0.8; // Fallback typical ADU
                  const calculatedSafetyStock = Math.ceil(adu * leadTime * safetyFactor);
                  const difference = calculatedSafetyStock - item.minStock;

                  return (
                    <div key={item.partNumber} className="p-3 bg-slate-50 border border-outline-variant/40 rounded-lg flex justify-between items-center text-xs">
                      <div>
                        <p className="font-mono font-bold text-primary">{item.partNumber}</p>
                        <p className="text-[10px] font-semibold text-on-surface-variant truncate max-w-[150px]" title={item.itemName}>
                          {item.itemName}
                        </p>
                        <p className="text-[9px] text-outline font-mono mt-0.5">
                          ADU: {adu.toFixed(2)} / hari
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1.5 justify-end">
                          <span className="text-slate-400 line-through font-mono text-[10px]">{item.minStock}</span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="font-mono font-bold text-green-700 bg-green-50 px-1.5 py-0.5 rounded">
                            {calculatedSafetyStock} pcs
                          </span>
                        </div>
                        <span className={`text-[9px] font-bold ${difference >= 0 ? "text-emerald-700" : "text-amber-700"}`}>
                          {difference >= 0 ? `+${difference} pcs (Lebih Aman)` : `${difference} pcs (Turun)`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

        {/* Right column: Report output panel */}
        <div className="xl:col-span-2 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm flex flex-col min-h-[480px]">
          <div className="p-5 border-b border-outline-variant flex justify-between items-center bg-surface-bright">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
              <Bot className="w-5 h-5 text-primary" />
              <span>AI Predictions Report</span>
            </h2>
            {isDemo && (
              <span className="text-[10px] font-bold tracking-wider font-mono uppercase bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                <Sparkles className="w-3 h-3" />
                <span>Demo Sandbox</span>
              </span>
            )}
          </div>

          <div className="flex-1 p-6 overflow-y-auto max-h-[640px]">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center gap-4 py-12">
                <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
                <div className="text-center">
                  <p className="text-sm font-bold text-primary font-display">Mengaudit Inventaris...</p>
                  <p className="text-xs text-outline font-mono mt-1 animate-pulse">{loadingStage}</p>
                </div>
              </div>
            ) : report ? (
              <div className="markdown-body font-sans text-xs text-on-surface leading-relaxed space-y-4 prose prose-blue max-w-none">
                <Markdown>{report}</Markdown>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-16">
                <div className="p-4 bg-surface-container rounded-full text-outline">
                  <Sparkles className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-on-surface">Ready to Optimize Stock</h3>
                  <p className="text-xs text-on-surface-variant max-w-sm mt-1 mx-auto leading-relaxed">
                    Mulai audit stok otomatis untuk mendapatkan rekomendasi kuantitas pengadaan optimal, safety buffer dinamis, serta analisis anomaly gudang.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
