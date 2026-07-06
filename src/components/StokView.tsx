import { useState, useEffect } from "react";
import { 
  History, 
  Search, 
  Trash2, 
  Edit, 
  Check, 
  X, 
  Printer, 
  Calendar, 
  Filter,
  CheckSquare,
  AlertTriangle,
  Building,
  Truck,
  Wrench,
  ChevronDown
} from "lucide-react";
import { Item, Transaction } from "../types";

interface StokViewProps {
  onNavigateToTransaksi: () => void;
  searchQuery: string;
}

export default function StokView({ onNavigateToTransaksi, searchQuery }: StokViewProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters state
  const [selectedPartNumbers, setSelectedPartNumbers] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  
  // Searchable part number dropdown state
  const [partSearch, setPartSearch] = useState("");
  const [showPartDropdown, setShowPartDropdown] = useState(false);

  // Transaction CRUD inside Stock Card
  const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);

  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const triggerAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadStockCardData = async () => {
    try {
      setLoading(true);
      const [resItems, resTx] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/transactions")
      ]);
      if (resItems.ok && resTx.ok) {
        setItems(await resItems.json());
        setTransactions(await resTx.json());
      }
    } catch (err) {
      console.error("Error loading stock card database:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStockCardData();
  }, []);

  // Multi-select part number handlers
  const handleTogglePartNumber = (partNo: string) => {
    if (selectedPartNumbers.includes(partNo)) {
      setSelectedPartNumbers(selectedPartNumbers.filter(p => p !== partNo));
    } else {
      setSelectedPartNumbers([...selectedPartNumbers, partNo]);
    }
  };

  const handleClearPartNumbers = () => {
    setSelectedPartNumbers([]);
    setPartSearch("");
  };

  // Filter transaction logic
  const filteredTx = transactions.filter(tx => {
    // Search input (Global search query from Header)
    const matchGlobal = !searchQuery ? true : (
      tx.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.partNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.notes && tx.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.supplier && tx.supplier.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.nopol && tx.nopol.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // Multiple Part Number Selection filter
    const matchPartNo = selectedPartNumbers.length === 0 || selectedPartNumbers.includes(tx.partNumber);

    // Date range filter
    let matchDate = true;
    if (startDate) {
      matchDate = matchDate && tx.date >= startDate;
    }
    if (endDate) {
      matchDate = matchDate && tx.date <= endDate;
    }

    return matchGlobal && matchPartNo && matchDate;
  }).reverse(); // Show latest first

  // Interactive CRUD operations inside Stock Card
  const handleEditClick = (h: Transaction) => {
    setEditingTxId(h.id);
    setEditFormData({
      qty: h.qty < 0 ? -h.qty : h.qty,
      notes: h.notes || "",
      supplier: h.supplier || "",
      nopol: h.nopol || "",
      kmUnit: h.kmUnit || 0,
      alasanAdjust: h.alasanAdjust || "Rusak"
    });
  };

  const handleSaveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData)
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal mengupdate transaksi");
      }
      triggerAlert("success", "Transaksi berhasil diperbarui di Kartu Stok.");
      setEditingTxId(null);
      setEditFormData(null);
      loadStockCardData();
    } catch (err: any) {
      triggerAlert("error", err.message);
    }
  };

  const handleDeleteSingle = (id: string) => {
    setDeleteIds([id]);
    setShowDeleteConfirm(true);
  };

  const handleBulkDeleteClick = () => {
    if (selectedTxIds.length === 0) return;
    setDeleteIds(selectedTxIds);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    try {
      if (deleteIds.length === 1) {
        const res = await fetch(`/api/transactions/${deleteIds[0]}`, { method: "DELETE" });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Gagal menghapus transaksi.");
        }
        triggerAlert("success", "Transaksi berhasil dieliminasi.");
      } else {
        const res = await fetch(`/api/transactions/bulk-delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: deleteIds })
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Gagal menghapus transaksi massal.");
        }
        triggerAlert("success", `${deleteIds.length} transaksi dibersihkan.`);
      }
      setSelectedTxIds([]);
      setDeleteIds([]);
      setShowDeleteConfirm(false);
      loadStockCardData();
    } catch (err: any) {
      triggerAlert("error", err.message);
      setShowDeleteConfirm(false);
    }
  };

  // Printable Print View Generator with watermark, headline, and total parameters
  const handlePrintStockCard = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      triggerAlert("error", "Pop-up blocker terdeteksi. Izinkan popup untuk mencetak.");
      return;
    }

    const selectedPartsLabel = selectedPartNumbers.length === 0 
      ? "Semua Part Number" 
      : selectedPartNumbers.join(", ");

    const dateRangeLabel = `${startDate || "Awal Waktu"} s/d ${endDate || "Hari Ini"}`;

    const tableRows = filteredTx.map(tx => `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 8px; font-family: monospace; font-weight: bold;">${tx.id}</td>
        <td style="padding: 8px;">
          <span style="font-weight: bold; color: ${tx.type === 'IN' ? '#16a34a' : tx.type === 'OUT' ? '#2563eb' : '#d97706'}">
            ${tx.type}
          </span>
        </td>
        <td style="padding: 8px; font-family: monospace;">${tx.partNumber}</td>
        <td style="padding: 8px; text-align: right; font-weight: bold; font-family: monospace;">
          ${tx.qty > 0 ? '+' + tx.qty : tx.qty}
        </td>
        <td style="padding: 8px; color: #374151;">
          ${tx.supplier ? 'Sup: ' + tx.supplier : ''}
          ${tx.nopol ? 'Nopol: ' + tx.nopol + ' (' + (tx.kmUnit || 0) + ' km)' : ''}
          ${tx.alasanAdjust ? 'Adjust: ' + tx.alasanAdjust : ''}
          ${!tx.supplier && !tx.nopol && !tx.alasanAdjust ? '-' : ''}
        </td>
        <td style="padding: 8px; color: #4b5563;">${tx.user}</td>
        <td style="padding: 8px; font-family: monospace; color: #6b7280;">${tx.date} ${tx.time}</td>
        <td style="padding: 8px; color: #4b5563;">${tx.notes || "-"}</td>
      </tr>
    `).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Laporan Kartu Stok - WMSystem</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1e293b; margin: 40px; }
            .header-container { border-bottom: 3px double #cbd5e1; padding-bottom: 15px; margin-bottom: 25px; position: relative; }
            .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg); font-size: 70px; color: rgba(15, 23, 42, 0.05); font-weight: 900; z-index: -1000; font-family: sans-serif; pointer-events: none; white-space: nowrap; }
            .logo { font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #0f172a; }
            .subtitle { font-size: 11px; text-transform: uppercase; font-family: monospace; letter-spacing: 2px; color: #64748b; margin-top: 4px; }
            .headline { font-size: 16px; font-weight: bold; color: #1e3a8a; margin-top: 20px; text-transform: uppercase; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 15px; font-size: 11px; font-weight: 500; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; }
            .meta-label { color: #64748b; font-family: monospace; text-transform: uppercase; }
            .meta-val { font-weight: bold; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; text-align: left; }
            th { background-color: #f1f5f9; color: #475569; font-size: 10px; font-family: monospace; text-transform: uppercase; padding: 10px 8px; border-bottom: 2px solid #cbd5e1; }
            .footer { margin-top: 45px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 10px; text-align: center; color: #64748b; font-family: monospace; }
          </style>
        </head>
        <body>
          <div class="watermark">WMSYSTEM ENTERPRISE</div>
          
          <div class="header-container">
            <div class="logo">🏢 WMSystem Enterprise</div>
            <div class="subtitle">Logistics and Smart Inventory Control Platform</div>
            <div class="headline">Kartu Stok Barang (Stock Card Audit Jurnal)</div>
            
            <div class="meta-grid">
              <div>
                <span class="meta-label">Filter Part Number:</span>
                <span class="meta-val">${selectedPartsLabel}</span>
              </div>
              <div>
                <span class="meta-label">Rentang Waktu:</span>
                <span class="meta-val">${dateRangeLabel}</span>
              </div>
              <div>
                <span class="meta-label">Total Logs Ditemukan:</span>
                <span class="meta-val">${filteredTx.length} Baris Rekon</span>
              </div>
              <div>
                <span class="meta-label">Waktu Ekstraksi Cetak:</span>
                <span class="meta-val">${new Date().toLocaleString("id-ID")}</span>
              </div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>ID Transaksi</th>
                <th>Tipe</th>
                <th>SKU Part Number</th>
                <th style="text-align: right;">Kuantitas</th>
                <th>Mitra & Detail Unit</th>
                <th>Operator</th>
                <th>Waktu Transaksi</th>
                <th>Notes / Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows || `<tr><td colSpan="8" style="padding: 20px; text-align: center; color: #64748b; font-style: italic;">Tidak ada data kartu stok sesuai kriteria filter.</td></tr>`}
            </tbody>
          </table>

          <div class="footer">
            Dokumen ini dicetak secara sah melalui modul Stock Card System. ID: WM-STKCARD-${Math.floor(100000 + Math.random() * 900000)}
          </div>

          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const filteredSKUs = items.filter(item => 
    item.partNumber.toLowerCase().includes(partSearch.toLowerCase()) ||
    item.itemName.toLowerCase().includes(partSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">Stock Card</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Analisis mutasi logistik menyeluruh, saring riwayat in/out sirkulasi per barang, serta cetak kartu stok terverifikasi.
          </p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <button
            onClick={handlePrintStockCard}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 bg-primary text-on-primary font-bold text-xs rounded-xl shadow-md hover:bg-primary/95 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Kartu Stok (Filtered)</span>
          </button>
        </div>
      </div>

      {alert && (
        <div className={`p-4 rounded-xl text-xs font-semibold flex justify-between items-center animate-fade-in ${
          alert.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
        }`}>
          <span>{alert.message}</span>
          <button onClick={() => setAlert(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Advanced Filters Section */}
      <div className="bg-white border border-outline-variant rounded-2xl shadow-xs p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Multi-Select Searchable Part Number Filter */}
        <div className="space-y-2 relative">
          <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
            Saring SKU Part Number (Multiple)
          </label>
          
          <div 
            onClick={() => setShowPartDropdown(!showPartDropdown)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-outline-variant rounded-xl text-xs text-on-surface font-semibold flex justify-between items-center cursor-pointer hover:bg-slate-100/50 transition-all"
          >
            <div className="truncate max-w-[220px]">
              {selectedPartNumbers.length === 0 
                ? "Semua Part Number" 
                : `${selectedPartNumbers.length} SKU terpilih`}
            </div>
            <ChevronDown className="w-4 h-4 text-outline" />
          </div>

          {showPartDropdown && (
            <div className="absolute top-[68px] left-0 right-0 bg-white border border-outline-variant rounded-xl shadow-lg z-30 p-3 space-y-2.5 animate-fade-in">
              <div className="flex gap-1.5 items-center bg-slate-50 border border-outline-variant rounded-lg px-2 py-1">
                <Search className="w-3.5 h-3.5 text-outline" />
                <input 
                  type="text" 
                  placeholder="Cari part number..."
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  className="w-full bg-transparent border-none text-xs text-on-surface focus:outline-none focus:ring-0"
                />
              </div>

              <div className="max-h-[160px] overflow-y-auto space-y-1.5 table-scroll">
                {filteredSKUs.length === 0 ? (
                  <p className="text-[11px] text-outline text-center py-2">Tidak ditemukan SKU</p>
                ) : (
                  filteredSKUs.map(item => {
                    const isChecked = selectedPartNumbers.includes(item.partNumber);
                    return (
                      <label 
                        key={item.partNumber} 
                        className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-50 cursor-pointer text-xs"
                      >
                        <input 
                          type="checkbox" 
                          checked={isChecked}
                          onChange={() => handleTogglePartNumber(item.partNumber)}
                          className="rounded text-primary focus:ring-primary w-3.5 h-3.5"
                        />
                        <span className="font-mono font-bold text-primary">{item.partNumber}</span>
                        <span className="text-on-surface-variant truncate max-w-[120px]">- {item.itemName}</span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex justify-between border-t border-outline-variant/30 pt-2 text-[10px]">
                <button 
                  onClick={handleClearPartNumbers}
                  className="text-primary font-bold hover:underline"
                >
                  Clear All
                </button>
                <button 
                  onClick={() => setShowPartDropdown(false)}
                  className="bg-primary text-on-primary font-bold px-2.5 py-1 rounded"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {selectedPartNumbers.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {selectedPartNumbers.map(pn => (
                <span key={pn} className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 border border-outline-variant/50 text-[10px] font-mono font-bold rounded-md text-primary">
                  <span>{pn}</span>
                  <X className="w-3 h-3 text-red-500 cursor-pointer" onClick={() => handleTogglePartNumber(pn)} />
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Start Date Filter */}
        <div className="space-y-2">
          <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
            Tanggal Mulai (From)
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-outline" />
            <input 
              type="date" 
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-outline-variant rounded-xl text-xs text-on-surface font-semibold focus:outline-none focus:border-primary font-mono"
            />
          </div>
        </div>

        {/* End Date Filter */}
        <div className="space-y-2">
          <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
            Tanggal Akhir (To)
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-outline" />
            <input 
              type="date" 
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-outline-variant rounded-xl text-xs text-on-surface font-semibold focus:outline-none focus:border-primary font-mono"
            />
          </div>
        </div>

      </div>

      {/* Results Stock Card Table */}
      <div className="bg-white border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-slate-50">
          <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
            <History className="w-4 h-4 text-primary" />
            <span>Aliran Jurnal Stok ({filteredTx.length} baris log)</span>
          </h2>
          {selectedTxIds.length > 0 && (
            <button
              onClick={handleBulkDeleteClick}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white hover:bg-red-700 font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus ({selectedTxIds.length})</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse min-w-[1050px]">
            <thead className="bg-slate-50 border-b border-outline-variant text-xs font-mono text-on-surface-variant">
              <tr>
                <th className="px-4 py-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={filteredTx.length > 0 && selectedTxIds.length === filteredTx.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedTxIds(filteredTx.map(t => t.id));
                      } else {
                        setSelectedTxIds([]);
                      }
                    }}
                    className="rounded text-primary focus:ring-primary cursor-pointer w-4 h-4"
                  />
                </th>
                <th className="px-4 py-3 w-28">ID Transaksi</th>
                <th className="px-4 py-3 w-20">Tipe</th>
                <th className="px-4 py-3 w-32">SKU Code</th>
                <th className="px-4 py-3 text-right w-24">Qty</th>
                <th className="px-4 py-3">Partner / Info Transaksi</th>
                <th className="px-4 py-3 w-28">Operator</th>
                <th className="px-4 py-3 w-40">Waktu & Tanggal</th>
                <th className="px-4 py-3">Notes / Logs</th>
                <th className="px-4 py-3 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-outline-variant/30 bg-white">
              {filteredTx.length > 0 ? (
                filteredTx.map(h => {
                  const isEditing = editingTxId === h.id;
                  const isChecked = selectedTxIds.includes(h.id);

                  return (
                    <tr key={h.id} className={`hover:bg-slate-50 transition-colors ${isEditing ? "bg-slate-50/80" : ""}`}>
                      <td className="px-4 py-2.5 text-center">
                        <input 
                          type="checkbox" 
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTxIds([...selectedTxIds, h.id]);
                            } else {
                              setSelectedTxIds(selectedTxIds.filter(id => id !== h.id));
                            }
                          }}
                          className="rounded text-primary focus:ring-primary cursor-pointer w-4 h-4" 
                        />
                      </td>

                      <td className="px-4 py-2.5 font-bold text-primary font-mono select-all">{h.id}</td>

                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                          h.type === 'IN' ? 'bg-green-100 text-green-800' : (h.type === 'OUT' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800')
                        }`}>
                          {h.type}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 font-mono text-on-surface-variant font-semibold">{h.partNumber}</td>

                      <td className="px-4 py-2.5 text-right">
                        {isEditing ? (
                          <input 
                            type="number" 
                            min="1"
                            value={editFormData.qty}
                            onChange={(e) => setEditFormData({ ...editFormData, qty: Number(e.target.value) })}
                            className="w-16 px-2 py-1 text-right border border-outline-variant rounded text-xs font-mono bg-white focus:ring-1 focus:ring-primary outline-none"
                          />
                        ) : (
                          <span className={`font-mono font-black ${h.qty < 0 ? 'text-red-600' : (h.qty > 0 ? 'text-green-700' : 'text-amber-700')}`}>
                            {h.qty > 0 ? `+${h.qty}` : h.qty}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 text-on-surface font-semibold">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            {h.type === 'IN' && (
                              <div className="flex items-center gap-1">
                                <span className="text-[9px] font-mono text-outline">SUP:</span>
                                <input 
                                  type="text" 
                                  value={editFormData.supplier}
                                  onChange={(e) => setEditFormData({ ...editFormData, supplier: e.target.value })}
                                  className="px-2 py-0.5 border border-outline-variant rounded text-xs bg-white focus:ring-1 focus:ring-primary outline-none font-semibold text-green-900"
                                />
                              </div>
                            )}
                            {h.type === 'OUT' && (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-mono text-outline">NOPOL:</span>
                                  <input 
                                    type="text" 
                                    value={editFormData.nopol}
                                    onChange={(e) => setEditFormData({ ...editFormData, nopol: e.target.value })}
                                    className="px-2 py-0.5 border border-outline-variant rounded text-xs bg-white focus:ring-1 focus:ring-primary outline-none font-semibold text-blue-900"
                                  />
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-mono text-outline">KM:</span>
                                  <input 
                                    type="number" 
                                    value={editFormData.kmUnit}
                                    onChange={(e) => setEditFormData({ ...editFormData, kmUnit: Number(e.target.value) })}
                                    className="px-2 py-0.5 border border-outline-variant rounded text-xs bg-white focus:ring-1 focus:ring-primary outline-none font-mono"
                                  />
                                </div>
                              </div>
                            )}
                            {h.type === 'ADJUST' && (
                              <div className="flex items-center gap-1">
                                <span className="text-[9px] font-mono text-outline">ALASAN:</span>
                                <select 
                                  value={editFormData.alasanAdjust}
                                  onChange={(e) => setEditFormData({ ...editFormData, alasanAdjust: e.target.value })}
                                  className="px-2 py-0.5 border border-outline-variant rounded text-xs bg-white focus:ring-1 focus:ring-primary outline-none font-semibold text-amber-900"
                                >
                                  <option value="Rusak">Rusak</option>
                                  <option value="Return">Return</option>
                                  <option value="Hilang">Hilang</option>
                                </select>
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            {h.type === 'IN' && h.supplier && (
                              <span className="flex items-center gap-1 text-green-800 bg-green-50 px-2 py-0.5 rounded-sm text-[10px] w-fit">
                                <Building className="w-3 h-3 text-green-600" />
                                <span>Sup: {h.supplier}</span>
                              </span>
                            )}
                            {h.type === 'OUT' && h.nopol && (
                              <span className="flex flex-col gap-0.5 text-blue-800 bg-blue-50 px-2 py-0.5 rounded-sm text-[10px] w-fit font-mono">
                                <span className="flex items-center gap-1 font-sans">
                                  <Truck className="w-3 h-3 text-blue-600" />
                                  <span>{h.nopol}</span>
                                </span>
                                {h.kmUnit !== undefined && <span className="text-[8px] text-outline">KM: {h.kmUnit} km</span>}
                              </span>
                            )}
                            {h.type === 'ADJUST' && h.alasanAdjust && (
                              <span className="flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-sm text-[10px] w-fit">
                                <Wrench className="w-3 h-3 text-amber-600" />
                                <span>Alasan: {h.alasanAdjust}</span>
                              </span>
                            )}
                            {!h.supplier && !h.nopol && !h.alasanAdjust && <span className="text-outline">-</span>}
                          </>
                        )}
                      </td>

                      <td className="px-4 py-2.5 text-on-surface-variant font-medium">{h.user}</td>

                      <td className="px-4 py-2.5 text-outline font-mono font-medium">{h.date} {h.time}</td>

                      <td className="px-4 py-2.5 text-on-surface-variant">
                        {isEditing ? (
                          <input 
                            type="text"
                            value={editFormData.notes}
                            onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                            className="w-full px-2 py-1 border border-outline-variant rounded text-xs bg-white focus:ring-1 focus:ring-primary outline-none"
                          />
                        ) : (
                          <div className="max-w-[200px] truncate" title={h.notes}>
                            {h.notes || "-"}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-2.5 text-center">
                        {isEditing ? (
                          <div className="flex justify-center gap-1.5">
                            <button
                              onClick={() => handleSaveEdit(h.id)}
                              className="p-1 text-green-700 hover:bg-green-50 rounded transition-colors cursor-pointer font-bold text-xs"
                              title="Simpan Perubahan"
                            >
                              <Check className="w-4 h-4 text-green-700" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingTxId(null);
                                setEditFormData(null);
                              }}
                              className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer font-bold text-xs"
                              title="Batal"
                            >
                              <X className="w-4 h-4 text-red-600" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-center gap-1.5">
                            <button
                              onClick={() => handleEditClick(h)}
                              className="p-1 text-blue-700 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                              title="Edit Transaksi"
                            >
                              <Edit className="w-4 h-4 text-blue-700" />
                            </button>
                            <button
                              onClick={() => handleDeleteSingle(h.id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-outline font-semibold">Tidak ada log transaksi mutasi logistik cocok filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Popup */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-[100] animate-fade-in">
          <div className="bg-white border border-outline-variant rounded-2xl p-6 max-w-md w-full shadow-2xl animate-scale-up space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-8 h-8 animate-bounce" />
              <div>
                <h3 className="font-display text-base font-bold text-on-surface">Peringatan: Tindakan Tidak Dapat Dikoreksi!</h3>
                <p className="text-xs text-outline font-semibold mt-0.5">Konfirmasi Penghapusan Log Kartu Stok</p>
              </div>
            </div>
            
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Anda mendeteksi permintaan untuk mengeliminasi <strong>{deleteIds.length} baris riwayat kartu stok</strong>. 
              Tindakan ini akan mengembalikan level persediaan ke kondisi sedia kala secara berantai.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteIds([]);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-on-surface font-bold text-xs rounded-lg transition-colors cursor-pointer bg-white"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-md"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
