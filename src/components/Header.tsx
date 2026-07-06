import { useState, useEffect } from "react";
import { 
  Search, 
  Bell, 
  HelpCircle, 
  User, 
  Menu, 
  X, 
  Sparkles, 
  AlertTriangle, 
  Calendar,
  Layers,
  Mail,
  ShieldCheck,
  PackageCheck
} from "lucide-react";
import { Item, Transaction } from "../types";
import SignatureModal from "./SignatureModal";

interface HeaderProps {
  title: string;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  user: {
    username: string;
    name: string;
    role: string;
    email: string;
    signature?: string;
  } | null;
  onLogout: () => void;
  onOpenSidebar: () => void;
  setActiveTab?: (tab: string) => void;
  onUpdateSignature?: (sig: string) => void;
}

export default function Header({ title, searchQuery, setSearchQuery, user, onLogout, onOpenSidebar, setActiveTab, onUpdateSignature }: HeaderProps) {
  // Overlays / Dropdowns visibility
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // States to calculate alerts in real-time
  const [criticalItems, setCriticalItems] = useState<Item[]>([]);
  const [aduData, setAduData] = useState<Record<string, number>>({});

  // Full datasets for global search indexing
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [showGlobalSearchDropdown, setShowGlobalSearchDropdown] = useState(false);

  useEffect(() => {
    // Pull current items and compute ADU to show correct AI Smart stock alerts
    const fetchData = async () => {
      try {
        const [resItems, resTrx] = await Promise.all([
          fetch("/api/items"),
          fetch("/api/transactions")
        ]);
        const items: Item[] = await resItems.json();
        const transactions: Transaction[] = await resTrx.json();

        setAllItems(items);
        setAllTransactions(transactions);

        // Calculate ADUs for each items
        const computedAdus: Record<string, number> = {};
        items.forEach(item => {
          const outTrxs = transactions.filter(t => t.partNumber.toLowerCase() === item.partNumber.toLowerCase() && t.type === 'OUT');
          const totalOut = outTrxs.reduce((sum, t) => sum + Math.abs(t.qty), 0);
          computedAdus[item.partNumber] = outTrxs.length > 0 ? (totalOut / 30) : (item.minStock / 15);
        });
        setAduData(computedAdus);

        // Filter those falling below AI min stock safety levels
        const alerted = items.filter(i => {
          const threshold = i.aiMinStock || i.minStock;
          return i.currentQty <= threshold;
        });
        setCriticalItems(alerted);
      } catch (e) {
        console.error("Error loading header indicators:", e);
      }
    };

    fetchData();
    // Auto refresh alert badge every 15 seconds to keep dashboard fresh
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, []);

  // Compute matched items and transactions
  const searchLower = searchQuery.toLowerCase();
  const matchedItems = searchQuery.length < 2 ? [] : allItems.filter(item => 
    item.partNumber.toLowerCase().includes(searchLower) ||
    item.itemName.toLowerCase().includes(searchLower) ||
    item.category.toLowerCase().includes(searchLower)
  ).slice(0, 4);

  const matchedTx = searchQuery.length < 2 ? [] : allTransactions.filter(tx => 
    tx.id.toLowerCase().includes(searchLower) ||
    tx.partNumber.toLowerCase().includes(searchLower) ||
    (tx.supplier && tx.supplier.toLowerCase().includes(searchLower)) ||
    (tx.nopol && tx.nopol.toLowerCase().includes(searchLower)) ||
    (tx.notes && tx.notes.toLowerCase().includes(searchLower))
  ).slice(0, 4);

  const showSuggestions = showGlobalSearchDropdown && (matchedItems.length > 0 || matchedTx.length > 0);

  return (
    <>
      <header className="fixed top-0 right-0 h-[60px] left-0 lg:left-[260px] bg-white text-on-surface border-b border-outline-variant flex justify-between items-center px-4 sm:px-8 z-30">
        
        {/* Left: Hamburger menu + Page Title */}
        <div className="flex items-center gap-3 sm:gap-6">
          <button 
            onClick={onOpenSidebar}
            className="p-1.5 rounded-lg border border-outline-variant lg:hidden text-on-surface hover:bg-slate-50 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
 
          <h2 className="font-display text-sm font-black tracking-tight text-primary uppercase hidden md:block">
            {title}
          </h2>

          {/* Global Search Input with Suggestion overlay */}
          <div className="relative w-40 sm:w-72">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-outline w-4 h-4" />
            <input
              type="text"
              placeholder="Global Search (SKU, Item, Tx ID...)"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowGlobalSearchDropdown(true);
              }}
              onFocus={() => setShowGlobalSearchDropdown(true)}
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-outline-variant/60 rounded-full font-sans text-xs focus:outline-none focus:border-primary focus:bg-white text-on-surface transition-all font-semibold"
            />
            {searchQuery && (
              <button 
                onClick={() => {
                  setSearchQuery("");
                  setShowGlobalSearchDropdown(false);
                }}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer p-0.5 rounded-full hover:bg-slate-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            {/* Global Search Suggestions Popup */}
            {showSuggestions && (
              <div className="absolute top-11 left-0 right-0 bg-white border border-outline-variant rounded-2xl shadow-xl z-50 p-3 space-y-3 animate-fade-in max-w-[320px] sm:max-w-[400px]">
                <div className="flex justify-between items-center border-b border-outline-variant/30 pb-1.5">
                  <span className="text-[10px] font-mono font-bold text-primary uppercase">Global Search Matches</span>
                  <button onClick={() => setShowGlobalSearchDropdown(false)}>
                    <X className="w-3.5 h-3.5 text-outline hover:text-on-surface" />
                  </button>
                </div>

                {matchedItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[9px] font-mono uppercase tracking-wider font-bold text-outline">Master Barang</div>
                    <div className="space-y-1">
                      {matchedItems.map(item => (
                        <div 
                          key={item.partNumber}
                          onClick={() => {
                            setSearchQuery(item.partNumber);
                            setShowGlobalSearchDropdown(false);
                            if (setActiveTab) {
                              setActiveTab("master-data");
                            }
                          }}
                          className="flex justify-between items-center p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors border border-transparent hover:border-outline-variant/20"
                        >
                          <div className="truncate pr-2">
                            <span className="font-mono font-black text-primary text-[11px] block">{item.partNumber}</span>
                            <span className="text-[10px] text-on-surface-variant font-semibold block truncate max-w-[180px]">{item.itemName}</span>
                          </div>
                          <span className="text-[9px] font-mono bg-slate-100 text-outline px-1.5 py-0.5 rounded">
                            {item.category}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {matchedTx.length > 0 && (
                  <div className="space-y-1.5 pt-1.5 border-t border-outline-variant/30">
                    <div className="text-[9px] font-mono uppercase tracking-wider font-bold text-outline">Jurnal Transaksi</div>
                    <div className="space-y-1">
                      {matchedTx.map(tx => (
                        <div 
                          key={tx.id}
                          onClick={() => {
                            setSearchQuery(tx.id);
                            setShowGlobalSearchDropdown(false);
                            if (setActiveTab) {
                              setActiveTab("transaksi");
                            }
                          }}
                          className="flex justify-between items-center p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors border border-transparent hover:border-outline-variant/20"
                        >
                          <div className="truncate pr-2">
                            <span className="font-mono font-black text-amber-700 text-[11px] block">{tx.id}</span>
                            <span className="text-[10px] text-on-surface-variant font-semibold block truncate max-w-[180px]">
                              {tx.partNumber} {tx.supplier ? `- Sup: ${tx.supplier}` : tx.nopol ? `- Nopol: ${tx.nopol}` : ""}
                            </span>
                          </div>
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold ${
                            tx.type === "IN" ? "bg-green-50 text-green-700" : tx.type === "OUT" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"
                          }`}>
                            {tx.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Tools & Profile settings */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex gap-1 relative">
            
            {/* Notification Bell Button */}
            <button 
              onClick={() => {
                setShowBellDropdown(!showBellDropdown);
                setShowProfileDropdown(false);
              }}
              className="relative text-on-surface-variant hover:bg-slate-50 transition-colors p-2 rounded-full cursor-pointer border border-transparent hover:border-outline-variant/50"
            >
              <Bell className="w-4.5 h-4.5" />
              {criticalItems.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-600 text-white rounded-full text-[8px] font-black flex items-center justify-center animate-pulse">
                  {criticalItems.length}
                </span>
              )}
            </button>

            {/* Info Button */}
            <button 
              onClick={() => setShowInfoModal(true)}
              className="text-on-surface-variant hover:bg-slate-50 transition-colors p-2 rounded-full cursor-pointer border border-transparent hover:border-outline-variant/50"
            >
              <HelpCircle className="w-4.5 h-4.5" />
            </button>

            {/* Notification Dropdown Portal */}
            {showBellDropdown && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white border border-outline-variant shadow-xl rounded-2xl p-4 z-50 animate-scale-up space-y-3">
                <div className="flex justify-between items-center border-b border-outline-variant/40 pb-2">
                  <h3 className="font-display text-xs font-black text-on-surface flex items-center gap-1.5 uppercase">
                    <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                    <span>Alert AI Smart Stock Menipis</span>
                  </h3>
                  <button onClick={() => setShowBellDropdown(false)}><X className="w-4 h-4 text-outline" /></button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {criticalItems.length > 0 ? (
                    criticalItems.map(item => {
                      const adu = aduData[item.partNumber] || 0.5;
                      const weekNeeded = Math.ceil(adu * 7);
                      const monthNeeded = Math.ceil(adu * 30);
                      const doubleMonthNeeded = Math.ceil(adu * 60);

                      return (
                        <div key={item.partNumber} className="p-3 bg-red-50 border border-red-100 rounded-xl space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-mono text-[10px] font-bold text-red-700">{item.partNumber}</p>
                              <h4 className="font-sans text-[11px] font-bold text-on-surface mt-0.5">{item.itemName}</h4>
                            </div>
                            <span className="bg-red-200 text-red-900 text-[8px] font-black px-2 py-0.5 rounded uppercase">
                              Stok: {item.currentQty} {item.uom}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-red-100 font-mono text-[8px] text-center font-bold">
                            <div className="bg-white/80 p-1.5 rounded border border-red-100">
                              <p className="text-outline">1 Minggu</p>
                              <p className="text-red-700 text-xs mt-0.5">+{weekNeeded}</p>
                            </div>
                            <div className="bg-white/80 p-1.5 rounded border border-red-100">
                              <p className="text-outline">1 Bulan</p>
                              <p className="text-red-700 text-xs mt-0.5">+{monthNeeded}</p>
                            </div>
                            <div className="bg-white/80 p-1.5 rounded border border-red-100">
                              <p className="text-outline">2 Bulan</p>
                              <p className="text-red-700 text-xs mt-0.5">+{doubleMonthNeeded}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-8 text-center text-outline text-xs font-semibold">
                      🎉 Semua barang aman! Tidak ada alert stok kritis.
                    </div>
                  )}
                </div>

                <div className="text-[9px] font-mono font-semibold text-outline text-center bg-slate-50 py-1.5 rounded-lg border border-outline-variant/30">
                  Prediksi kebutuhan logistik dihitung otomatis oleh WMSystem AI
                </div>
              </div>
            )}
          </div>
          
          <div className="h-6 w-px bg-outline-variant hidden sm:block"></div>
          
          {/* ProfileSettings Link with Account Popup */}
          <div className="relative">
            <button 
              onClick={() => {
                setShowProfileDropdown(!showProfileDropdown);
                setShowBellDropdown(false);
              }}
              className="flex items-center gap-2 sm:gap-3 cursor-pointer group hover:bg-slate-50 transition-colors p-1 pr-2 sm:pr-3 rounded-full border border-outline-variant/30 bg-white"
            >
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-black font-mono text-xs shadow-xs">
                {user ? user.name.charAt(0) : "A"}
              </div>
              <div className="text-left hidden sm:block">
                <p className="font-sans text-xs font-bold text-on-surface group-hover:text-primary transition-colors">
                  {user ? user.name : "Guest Admin"}
                </p>
                <p className="text-[10px] text-outline font-bold">
                  {user ? user.role : "Manager"}
                </p>
              </div>
            </button>

            {/* Profile Dropdown Portal */}
            {showProfileDropdown && (
              <div className="absolute right-0 top-12 w-64 bg-white border border-outline-variant shadow-xl rounded-2xl p-4 z-50 animate-scale-up space-y-4">
                <div className="border-b border-outline-variant/40 pb-2">
                  <h3 className="font-display text-xs font-black text-on-surface uppercase tracking-wider">Info Akun Login</h3>
                  <p className="text-[9px] text-outline font-medium mt-0.5">Detail otorisasi keamanan Anda</p>
                </div>

                <div className="space-y-3 font-sans text-xs text-on-surface">
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant font-semibold">Username:</span>
                    <span className="font-mono font-bold text-primary">@{user?.username || "guest"}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant font-semibold">Nama:</span>
                    <span className="font-bold">{user?.name || "Guest Account"}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant font-semibold">Role:</span>
                    <span className={`px-2 py-0.5 text-[8px] font-black rounded uppercase tracking-wider ${
                      user?.role === 'Admin' ? 'bg-primary-container text-on-primary-container' : 'bg-secondary-container text-on-secondary-container'
                    }`}>
                      {user?.role || "Staff"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5 border-t border-outline-variant/30 pt-2.5">
                    <span className="text-on-surface-variant font-semibold text-[10px] uppercase font-mono">Email terdaftar:</span>
                    <span className="font-semibold text-outline text-[11px] truncate">{user?.email || "-"}</span>
                  </div>

                  {/* Signature Section */}
                  <div className="border-t border-outline-variant/30 pt-2.5 space-y-1.5 text-left">
                    <span className="text-on-surface-variant font-semibold text-[10px] uppercase font-mono block">Tanda Tangan Akun:</span>
                    {user?.signature ? (
                      <div className="border border-outline-variant/60 rounded-xl p-1.5 bg-slate-50 flex flex-col items-center">
                        <img src={user.signature} alt="Signature" className="max-h-12 max-w-full object-contain" />
                        <button 
                          onClick={() => {
                            setShowSignatureModal(true);
                            setShowProfileDropdown(false);
                          }}
                          className="text-[9px] text-primary hover:underline font-bold mt-1 cursor-pointer"
                        >
                          Ubah Tanda Tangan
                        </button>
                      </div>
                    ) : (
                      <div className="border border-dashed border-outline-variant/80 rounded-xl p-3 bg-slate-50 text-center">
                        <p className="text-[10px] text-outline font-medium">Belum ada tanda tangan</p>
                        <button 
                          onClick={() => {
                            setShowSignatureModal(true);
                            setShowProfileDropdown(false);
                          }}
                          className="text-[10px] text-primary hover:underline font-bold mt-1.5 inline-block cursor-pointer"
                        >
                          + Buat Tanda Tangan
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <button 
                  onClick={onLogout}
                  className="w-full py-2 bg-red-50 text-error hover:bg-red-100 font-bold text-xs rounded-xl transition-colors cursor-pointer border border-red-200"
                >
                  Keluar / Logout Akun
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Signature Modal */}
      <SignatureModal
        isOpen={showSignatureModal}
        onClose={() => setShowSignatureModal(false)}
        initialSignature={user?.signature}
        userName={user?.name || ""}
        onSave={(sigUrl) => {
          if (onUpdateSignature) {
            onUpdateSignature(sigUrl);
          }
        }}
      />

      {/* Info Modal Dialog */}
      {showInfoModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-fade-in font-sans">
          <div className="bg-white border border-outline-variant shadow-2xl rounded-2xl max-w-lg w-full p-6 relative animate-scale-up space-y-4 max-h-[90vh] overflow-y-auto">
            
            <button 
              onClick={() => setShowInfoModal(false)}
              className="absolute right-4 top-4 p-1 rounded-lg border border-outline-variant hover:bg-slate-50 text-outline hover:text-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header branding */}
            <div className="flex items-center gap-3 border-b border-outline-variant/40 pb-4">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-on-primary">
                <Layers className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-base font-black text-primary tracking-tight">WMSystem Inventory</h3>
                <p className="font-mono text-[10px] uppercase tracking-wider text-outline font-bold">Version 1.0.0 Stable</p>
                <p className="font-sans text-[10px] text-primary font-black">by Firda Maulana</p>
              </div>
            </div>

            {/* Description & copyright details */}
            <div className="space-y-3.5 text-xs leading-relaxed text-on-surface-variant font-medium">
              <p>
                <strong>Smart WMSystem Inventory</strong> adalah platform pusat kontrol dan manajemen pergudangan (Warehouse Management System) modern yang dirancang untuk mengintegrasikan sirkulasi material logistik secara presisi dan realtime.
              </p>

              <div className="border border-outline-variant/60 rounded-xl p-3 bg-slate-50 space-y-2">
                <p className="font-bold text-on-surface text-[11px] uppercase tracking-wider font-mono">Fitur & Modul Utama:</p>
                <ul className="list-disc pl-4 space-y-1 text-on-surface-variant text-[11px]">
                  <li><strong>Master Data Directory</strong>: Kelola katalog barang SKU / Part Number, satuan (UOM), kategori, dan supplier dengan sistem audit rekam data yang kuat.</li>
                  <li><strong>Jurnal Transaksi (IN & OUT)</strong>: Pencatatan mutasi barang masuk dari vendor/supplier dan pengeluaran barang armada logistik lengkap dengan plat nomor (nopol) dan spedometer (KM Unit).</li>
                  <li><strong>Stock Opname (Cycle Count)</strong>: Rekonsiliasi inventaris berkala untuk membandingkan stok fisik di lapangan dengan pencatatan digital secara akurat.</li>
                  <li><strong>Import Wizard</strong>: Unggah data massal dari berkas spreadsheet Excel (.xlsx) dengan validasi baris data otomatis sebelum di-commit ke server.</li>
                  <li><strong>Report Generator</strong>: Cetak summary audit laporan rekon dengan format cetak profesional yang menyertakan lembar tanda tangan otorisasi.</li>
                </ul>
              </div>
              
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                <p className="text-[11px] text-on-surface leading-normal">
                  Sistem ini telah terintegrasi dengan <strong>WMSystem AI Stock Prediction</strong> bertenaga model Gemini 3.5 Flash untuk menganalisis Average Daily Usage (ADU) historis dan merekomendasikan batas aman minimum & maksimum (Safety Stock) secara cerdas.
                </p>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-1.5 font-mono text-[10px]">
                <div className="flex items-center gap-1 text-blue-900 font-bold text-[11px] font-sans">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <span>HUBUNGI CONTACT DEVELOPER:</span>
                </div>
                <p>Email: <a href="mailto:firda.maulana.15@gmail.com" className="text-primary hover:underline font-bold">firda.maulana.15@gmail.com</a></p>
                <p className="text-[9px] text-outline mt-1 font-sans">Copyright &copy; 2026 Firda Maulana. All rights reserved.</p>
              </div>
            </div>

            {/* Close action button */}
            <button
              onClick={() => setShowInfoModal(false)}
              className="w-full py-2.5 bg-primary text-on-primary font-bold text-xs rounded-xl hover:bg-primary/95 transition-colors shadow-sm cursor-pointer"
            >
              Selesai Membaca
            </button>
          </div>
        </div>
      )}
    </>
  );
}
