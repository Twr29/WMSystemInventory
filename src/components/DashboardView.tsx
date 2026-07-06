import { useState, useEffect } from "react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";
import { 
  Tags, 
  Package, 
  TrendingUp, 
  AlertTriangle, 
  Plus, 
  Printer, 
  FileSpreadsheet,
  CheckCircle2,
  Clock
} from "lucide-react";
import { Item, Transaction } from "../types";

interface DashboardViewProps {
  onNavigateToTransaksi: () => void;
  searchQuery: string;
}

export default function DashboardView({ onNavigateToTransaksi, searchQuery }: DashboardViewProps) {
  const [stats, setStats] = useState<{
    totalSku: number;
    totalStock: number;
    trxToday: number;
    kritisCount: number;
    warningCount: number;
    trendData: any[];
    recentTransactions: Transaction[];
    criticalItems: Item[];
  } | null>(null);

  const [loading, setLoading] = useState(true);

  // Fetch live stats from server
  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/dashboard/stats");
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error("Error fetching stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Poll stats every 10 seconds for real-time feel
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  // Filter recent transactions based on header search query
  const filteredTransactions = stats?.recentTransactions.filter(trx => 
    trx.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    trx.partNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    trx.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
    trx.type.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-on-surface-variant font-medium">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">Dashboard Overview</h1>
          <p className="text-sm text-on-surface-variant mt-1">Ringkasan operasional pergudangan secara real-time.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onNavigateToTransaksi}
            className="px-4 py-2 bg-primary text-on-primary font-medium text-xs rounded-lg flex items-center gap-2 hover:bg-primary-container hover:shadow transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Transaksi Baru</span>
          </button>
        </div>
      </div>

      {/* Bento Grid Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total SKUs */}
        <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-primary transition-all duration-300">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
          <div className="flex justify-between items-start mb-4">
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider font-mono">Total Item SKU</span>
            <div className="p-2 bg-primary-container/10 rounded-lg text-primary">
              <Tags className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h3 className="font-display text-2xl font-bold text-on-surface">{stats?.totalSku || 0}</h3>
            <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-green-600">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Aktif di katalog</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Stock Qty */}
        <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-primary transition-all duration-300">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary-container"></div>
          <div className="flex justify-between items-start mb-4">
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider font-mono">Total Stok Fisik</span>
            <div className="p-2 bg-secondary-container rounded-lg text-on-secondary-container">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h3 className="font-display text-2xl font-bold text-on-surface">{(stats?.totalStock || 0).toLocaleString()}</h3>
            <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-green-600">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Pcs tersebar</span>
            </div>
          </div>
        </div>

        {/* Card 3: Todays Transactions */}
        <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-primary transition-all duration-300">
          <div className="absolute top-0 left-0 w-1 h-full bg-tertiary-container"></div>
          <div className="flex justify-between items-start mb-4">
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider font-mono">Total Transaksi</span>
            <div className="p-2 bg-tertiary-fixed rounded-lg text-on-tertiary-fixed">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h3 className="font-display text-2xl font-bold text-on-surface">{stats?.trxToday || 0}</h3>
            <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-outline">
              <span>Tercatat sistem</span>
            </div>
          </div>
        </div>

        {/* Card 4: Low Stock Alert (Critical State) */}
        <div className={`p-5 rounded-xl border shadow-sm flex flex-col justify-between relative overflow-hidden transition-all duration-300 ${
          (stats?.kritisCount || 0) > 0 
            ? "border-error/30 bg-error-container/10" 
            : "border-outline-variant bg-surface-container-lowest"
        }`}>
          <div className={`absolute top-0 left-0 w-1 h-full ${
            (stats?.kritisCount || 0) > 0 ? "bg-error" : "bg-outline"
          }`}></div>
          <div className="flex justify-between items-start mb-4">
            <span className={`text-xs font-semibold uppercase tracking-wider font-mono ${
              (stats?.kritisCount || 0) > 0 ? "text-on-error-container" : "text-on-surface-variant"
            }`}>Stok Rendah (Kritis)</span>
            <div className={`p-2 rounded-lg ${
              (stats?.kritisCount || 0) > 0 ? "bg-error-container text-on-error-container" : "bg-surface-container text-outline"
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h3 className={`font-display text-2xl font-bold ${
              (stats?.kritisCount || 0) > 0 ? "text-on-error-container" : "text-on-surface"
            }`}>{stats?.kritisCount || 0}</h3>
            <div className={`flex items-center gap-1 mt-1 text-xs font-semibold ${
              (stats?.kritisCount || 0) > 0 ? "text-error" : "text-outline"
            }`}>
              <span>{(stats?.kritisCount || 0) > 0 ? "Butuh tindakan segera!" : "Semua stok aman"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Charts & Alerts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart section */}
        <div className="lg:col-span-2 bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display text-md font-bold text-on-surface">Trend Tingkat Stok Per SKU</h2>
            <div className="text-xs font-semibold font-mono px-2 py-1 bg-surface-container text-outline rounded">
              Stok Aktual vs Batas Minimum
            </div>
          </div>
          
          <div className="flex-1 w-full min-h-[300px]">
            {stats?.trendData && stats.trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={stats.trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#737685" />
                  <YAxis tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#737685" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #c3c6d6', fontFamily: 'Inter', fontSize: '12px' }}
                    labelStyle={{ fontWeight: 'bold' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'Inter', marginTop: '10px' }} />
                  <Bar name="Stok Fisik Aktual" dataKey="StokFisik" fill="#0052cc" radius={[4, 4, 0, 0]} />
                  <Bar name="Safety Min Level" dataKey="AmanLimit" fill="#bec7d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center border border-dashed border-outline-variant rounded">
                <p className="text-xs text-outline">Tidak ada data tren untuk ditampilkan.</p>
              </div>
            )}
          </div>
        </div>

        {/* Alert AI Smart Stock Menipis Section */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-gradient-to-r from-amber-50 to-red-50">
            <div>
              <h2 className="font-display text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
                <span>Alert AI Smart Stock Menipis</span>
              </h2>
              <p className="text-[10px] text-amber-700 mt-0.5 font-sans">Kebutuhan estimasi berdasarkan sirkulasi barang</p>
            </div>
            <span className="text-[10px] font-bold tracking-wider font-mono uppercase bg-amber-200 text-amber-900 px-2.5 py-0.5 rounded-full">
              {stats?.criticalItems.length || 0} SKUs
            </span>
          </div>
          
          <div className="flex-1 overflow-y-auto max-h-[350px] divide-y divide-outline-variant/30">
            {stats?.criticalItems && stats.criticalItems.length > 0 ? (
              stats.criticalItems.map((item) => {
                const adu = item.adu || 0;
                const need7 = Math.max(0, Math.ceil(adu * 7 - item.currentQty));
                const need30 = Math.max(0, Math.ceil(adu * 30 - item.currentQty));
                const need60 = Math.max(0, Math.ceil(adu * 60 - item.currentQty));

                return (
                  <div key={item.partNumber} className="p-4 hover:bg-amber-50/10 transition-colors space-y-2.5">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary select-all">{item.partNumber}</span>
                          <span className={`inline-block px-1.5 py-0.1 rounded text-[8px] font-bold uppercase tracking-wider ${
                            item.status === 'KRITIS' 
                              ? 'bg-red-100 text-red-800' 
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {item.status}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-on-surface truncate max-w-[200px] mt-0.5">{item.itemName}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-xs font-bold text-on-surface">
                          {item.currentQty} <span className="text-[10px] text-on-surface-variant font-medium">{item.uom}</span>
                        </span>
                        <p className="text-[9px] text-outline font-mono mt-0.5">Limit AI: {item.aiMinStock}</p>
                      </div>
                    </div>

                    {/* Projections grids */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-center font-mono">
                      <div className="bg-slate-50 p-1.5 rounded border border-outline-variant/40">
                        <p className="text-[8px] text-outline font-bold uppercase">1 MINGGU</p>
                        <p className={`text-xs font-bold mt-0.5 ${need7 > 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {need7 > 0 ? `+${need7}` : 'Aman'}
                        </p>
                      </div>
                      <div className="bg-slate-50 p-1.5 rounded border border-outline-variant/40">
                        <p className="text-[8px] text-outline font-bold uppercase">1 BULAN</p>
                        <p className={`text-xs font-bold mt-0.5 ${need30 > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                          {need30 > 0 ? `+${need30}` : 'Aman'}
                        </p>
                      </div>
                      <div className="bg-slate-50 p-1.5 rounded border border-outline-variant/40">
                        <p className="text-[8px] text-outline font-bold uppercase">2 BULAN</p>
                        <p className={`text-xs font-bold mt-0.5 ${need60 > 0 ? 'text-[#b45309]' : 'text-green-600'}`}>
                          {need60 > 0 ? `+${need60}` : 'Aman'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-on-surface-variant flex flex-col items-center justify-center gap-2 h-full">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
                <p className="font-medium text-xs text-on-surface">Semua stok aman!</p>
                <p className="text-[10px] text-outline">Tidak ada item yang berada di bawah level aman.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden mt-6">
        <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-surface-bright">
          <h2 className="font-display text-sm font-bold text-on-surface">Transaksi Terakhir</h2>
          <span className="text-[10px] font-bold tracking-wider font-mono uppercase bg-primary-container/15 text-primary px-2.5 py-0.5 rounded-md">
            Live Feed
          </span>
        </div>
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className="bg-surface-container-low border-b border-outline-variant font-mono text-xs text-on-surface-variant uppercase">
              <tr>
                <th className="py-3 px-5 w-10 text-center">
                  <input type="checkbox" className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer" />
                </th>
                <th className="py-3 px-5">ID Transaksi</th>
                <th className="py-3 px-5">Tipe</th>
                <th className="py-3 px-5">SKU Part Number</th>
                <th className="py-3 px-5 text-right">Qty</th>
                <th className="py-3 px-5">Operator</th>
                <th className="py-3 px-5">Waktu</th>
                <th className="py-3 px-5">Ref Dokumen</th>
              </tr>
            </thead>
            <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((trx) => (
                  <tr key={trx.id} className="hover:bg-surface-container/30 transition-colors">
                    <td className="py-3 px-5 text-center">
                      <input type="checkbox" className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer" />
                    </td>
                    <td className="py-3 px-5 font-semibold text-primary select-all">
                      {trx.id}
                    </td>
                    <td className="py-3 px-5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                        trx.type === 'IN' 
                          ? 'bg-green-100 text-green-800' 
                          : trx.type === 'OUT' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {trx.type}
                      </span>
                    </td>
                    <td className="py-3 px-5 font-mono text-on-surface-variant font-semibold">
                      {trx.partNumber}
                    </td>
                    <td className={`py-3 px-5 text-right font-semibold font-mono ${
                      trx.type === 'OUT' ? 'text-blue-700' : (trx.type === 'IN' ? 'text-green-700' : 'text-amber-700')
                    }`}>
                      {trx.qty > 0 ? `+${trx.qty}` : trx.qty}
                    </td>
                    <td className="py-3 px-5 text-on-surface-variant">
                      {trx.user}
                    </td>
                    <td className="py-3 px-5 text-outline font-mono">
                      {trx.time}
                    </td>
                    <td className="py-3 px-5 text-outline font-mono">
                      {trx.refDoc}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-outline">
                    Tidak ada transaksi tercatat yang sesuai kriteria pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
