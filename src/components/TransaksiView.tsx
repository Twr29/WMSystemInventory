import { useState, useEffect } from "react";
import { 
  PlusSquare, 
  Search, 
  ArrowRight, 
  CheckCircle2, 
  AlertTriangle, 
  Skull,
  History,
  Zap,
  X,
  Truck,
  Building,
  Wrench,
  Check,
  Eye,
  SlidersHorizontal,
  FileSpreadsheet,
  Trash2,
  Edit
} from "lucide-react";
import { Item, Transaction, UOM, Supplier, Vehicle } from "../types";
import * as XLSX from "xlsx";

interface TransaksiViewProps {
  searchQuery: string;
  user?: {
    username: string;
    name: string;
    role: string;
    email: string;
  } | null;
}

export default function TransaksiView({ searchQuery, user }: TransaksiViewProps) {
  // Master lists
  const [items, setItems] = useState<Item[]>([]);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  
  const [loading, setLoading] = useState(false);

  // Safety stats
  const [stats, setStats] = useState({
    aman: 0,
    warning: 0,
    kritis: 0
  });

  // Entry Form State
  const [txType, setTxType] = useState<"IN" | "OUT" | "ADJUST">("IN");
  
  // Custom Search States
  const [partNumberInput, setPartNumberInput] = useState("");
  const [showSKUDropdown, setShowSKUDropdown] = useState(false);

  // Auto-creation flag and states if SKU is typed but doesn't exist
  const [isNewSKU, setIsNewSKU] = useState(false);
  const [newSKUDetails, setNewSKUDetails] = useState({
    itemName: "",
    category: "General",
    uom: "Pcs"
  });

  // Autocomplete for Supplier (IN)
  const [supplierInput, setSupplierInput] = useState("");
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);

  // Autocomplete for Vehicle / Nopol (OUT)
  const [nopolInput, setNopolInput] = useState("");
  const [showNopolDropdown, setShowNopolDropdown] = useState(false);
  const [kmUnitInput, setKmUnitInput] = useState("");

  // Adjustment options (ADJUST)
  const [alasanAdjust, setAlasanAdjust] = useState<"Rusak" | "Return" | "Hilang">("Rusak");

  // Quantity and basic fields
  const [qtyInput, setQtyInput] = useState("");
  const [dateInput, setDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [notesInput, setNotesInput] = useState("");

  // Stock Opname States
  const [activeBottomTab, setActiveBottomTab] = useState<"opname" | "stock_monitor" | "jurnal_logs">("jurnal_logs");
  const [opnameSelections, setOpnameSelections] = useState<string[]>([]);
  const [opnameActuals, setOpnameActuals] = useState<Record<string, string>>({});

  // Local Filter States for Jurnal Logs Tab
  const [jurnalTypeFilter, setJurnalTypeFilter] = useState("All");
  const [jurnalStartDate, setJurnalStartDate] = useState("");
  const [jurnalEndDate, setJurnalEndDate] = useState("");
  const [jurnalPartNumFilter, setJurnalPartNumFilter] = useState("");

  // Filter Monitoring State
  const [monitoringStatusFilter, setMonitoringStatusFilter] = useState("All Statuses");

  // Transaction CRUD States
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

  // Fetch all state
  const loadOperationsData = async () => {
    try {
      setLoading(true);
      const [resItems, resHistory, resUoms, resSuppliers, resVehicles] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/transactions"),
        fetch("/api/uoms"),
        fetch("/api/suppliers"),
        fetch("/api/vehicles")
      ]);

      const itemsData: Item[] = await resItems.json();
      const historyData: Transaction[] = await resHistory.json();
      const uomsData: UOM[] = await resUoms.json();
      const suppliersData: Supplier[] = await resSuppliers.json();
      const vehiclesData: Vehicle[] = await resVehicles.json();

      setItems(itemsData);
      setHistory(historyData);
      setUoms(uomsData);
      setSuppliers(suppliersData);
      setVehicles(vehiclesData);

      // Calc safety stats
      const aman = itemsData.filter(i => i.status === "AMAN").length;
      const warning = itemsData.filter(i => i.status === "WARNING").length;
      const kritis = itemsData.filter(i => i.status === "KRITIS").length;
      setStats({ aman, warning, kritis });
    } catch (err) {
      console.error("Error loading operations hub:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOperationsData();
  }, []);

  const handleClearForm = () => {
    setPartNumberInput("");
    setIsNewSKU(false);
    setNewSKUDetails({ itemName: "", category: "General", uom: "Pcs" });
    setSupplierInput("");
    setNopolInput("");
    setKmUnitInput("");
    setAlasanAdjust("Rusak");
    setQtyInput("");
    setNotesInput("");
    setDateInput(new Date().toISOString().split('T')[0]);
  };

  // Submit transaction
  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!partNumberInput.trim()) {
      triggerAlert("error", "Part Number / SKU Code wajib diisi.");
      return;
    }
    
    if (!qtyInput || Number(qtyInput) <= 0) {
      triggerAlert("error", "Kuantitas barang harus bernilai positif.");
      return;
    }

    // Prepare payload
    const payload: any = {
      type: txType,
      partNumber: partNumberInput.toUpperCase().trim(),
      qty: Number(qtyInput),
      notes: notesInput.trim(),
      date: dateInput
    };

    if (isNewSKU) {
      payload.itemName = newSKUDetails.itemName || partNumberInput;
      payload.category = newSKUDetails.category;
      payload.uom = newSKUDetails.uom;
    }

    if (txType === "IN") {
      if (!supplierInput.trim()) {
        triggerAlert("error", "Supplier wajib diisi untuk transaksi masuk (IN).");
        return;
      }
      payload.supplier = supplierInput.trim();
    } else if (txType === "OUT") {
      if (!nopolInput.trim()) {
        triggerAlert("error", "Nomor Plat Kendaraan (Nopol) wajib diisi untuk pengeluaran (OUT).");
        return;
      }
      payload.nopol = nopolInput.trim();
      payload.kmUnit = kmUnitInput ? Number(kmUnitInput) : 0;
    } else if (txType === "ADJUST") {
      payload.alasanAdjust = alasanAdjust;
    }

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Gagal menyimpan transaksi.");
      }

      triggerAlert("success", `Transaksi berhasil didaftarkan! Master data terupdate.`);
      handleClearForm();
      loadOperationsData();
    } catch (err: any) {
      triggerAlert("error", err.message);
    }
  };

  // Stock Opname: Select items for Cycle Count
  const handleToggleOpnameSelect = (partNumber: string) => {
    if (opnameSelections.includes(partNumber)) {
      setOpnameSelections(opnameSelections.filter(p => p !== partNumber));
    } else {
      setOpnameSelections([...opnameSelections, partNumber]);
    }
  };

  const handleActualQtyChange = (partNumber: string, value: string) => {
    setOpnameActuals({
      ...opnameActuals,
      [partNumber]: value
    });
  };

  // Commit Cycle Count Batch Adjustment
  const handleProcessAutoAdjust = async () => {
    if (opnameSelections.length === 0) {
      triggerAlert("error", "Pilih minimal satu item untuk koreksi.");
      return;
    }

    const adjustments = opnameSelections.map(pn => {
      const actualVal = opnameActuals[pn];
      if (actualVal === undefined || actualVal.trim() === "") {
        return null;
      }
      return {
        partNumber: pn,
        actualQty: Number(actualVal),
        user: "admin_budi"
      };
    }).filter(Boolean);

    if (adjustments.length === 0) {
      triggerAlert("error", "Silakan masukkan angka kuantitas fisik aktual.");
      return;
    }

    try {
      const res = await fetch("/api/stock-opname/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adjustments })
      });

      if (!res.ok) throw new Error("Gagal memproses auto-adjust.");

      const result = await res.json();
      triggerAlert("success", result.message);
      setOpnameSelections([]);
      setOpnameActuals({});
      loadOperationsData();
    } catch (err: any) {
      triggerAlert("error", err.message);
    }
  };

  // Transaction CRUD handlers
  const handleEditClick = (h: Transaction) => {
    setEditingTxId(h.id);
    setEditFormData({
      qty: h.qty < 0 ? -h.qty : h.qty, // Keep absolute quantity for inline edit input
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
      triggerAlert("success", "Transaksi berhasil diperbarui.");
      setEditingTxId(null);
      setEditFormData(null);
      loadOperationsData();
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
        triggerAlert("success", "Transaksi berhasil dihapus.");
      } else {
        const res = await fetch(`/api/transactions/bulk-delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: deleteIds })
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Gagal menghapus transaksi secara massal.");
        }
        triggerAlert("success", `${deleteIds.length} transaksi berhasil dihapus.`);
      }
      setSelectedTxIds([]);
      setDeleteIds([]);
      setShowDeleteConfirm(false);
      loadOperationsData();
    } catch (err: any) {
      triggerAlert("error", err.message);
      setShowDeleteConfirm(false);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedTxIds(filteredHistory.map(h => h.id));
    } else {
      setSelectedTxIds([]);
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedTxIds(prev => [...prev, id]);
    } else {
      setSelectedTxIds(prev => prev.filter(x => x !== id));
    }
  };

  // Filters for Monitoring & History Tables
  const finalSearch = searchQuery.toLowerCase();

  const filteredMonitoringItems = items.filter(item => {
    const matchSearch = item.partNumber.toLowerCase().includes(finalSearch) ||
                        item.itemName.toLowerCase().includes(finalSearch);
    
    const matchStatus = monitoringStatusFilter === "All Statuses" || 
                         (monitoringStatusFilter === "Kritis Only" && item.status === "KRITIS") ||
                         (monitoringStatusFilter === "Warning Only" && item.status === "WARNING");
    return matchSearch && matchStatus;
  });

  const filteredHistory = history.filter(trx => {
    const matchesSearch = !finalSearch || 
      trx.id.toLowerCase().includes(finalSearch) ||
      trx.partNumber.toLowerCase().includes(finalSearch) ||
      (trx.notes && trx.notes.toLowerCase().includes(finalSearch)) ||
      (trx.supplier && trx.supplier.toLowerCase().includes(finalSearch)) ||
      (trx.nopol && trx.nopol.toLowerCase().includes(finalSearch)) ||
      (trx.alasanAdjust && trx.alasanAdjust.toLowerCase().includes(finalSearch));

    const matchesType = jurnalTypeFilter === "All" || trx.type === jurnalTypeFilter;

    let matchesDate = true;
    if (jurnalStartDate) matchesDate = matchesDate && trx.date >= jurnalStartDate;
    if (jurnalEndDate) matchesDate = matchesDate && trx.date <= jurnalEndDate;

    const matchesPartNum = !jurnalPartNumFilter || trx.partNumber.toLowerCase().includes(jurnalPartNumFilter.toLowerCase());

    return matchesSearch && matchesType && matchesDate && matchesPartNum;
  }).reverse(); // Show latest first

  // Autocomplete lists filtered
  const filteredSKUs = items.filter(item => 
    item.partNumber.toLowerCase().includes(partNumberInput.toLowerCase()) ||
    item.itemName.toLowerCase().includes(partNumberInput.toLowerCase())
  );

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(supplierInput.toLowerCase())
  );

  const filteredVehicles = vehicles.filter(v => 
    v.plateNumber.toLowerCase().includes(nopolInput.toLowerCase())
  );

  // Handle SKU selected from autocomplete list
  const selectSKU = (item: Item) => {
    setPartNumberInput(item.partNumber);
    setIsNewSKU(false);
    setShowSKUDropdown(false);
  };

  // Check if typed SKU exists
  const handleSKUBlurAndCheck = () => {
    setTimeout(() => {
      if (!partNumberInput.trim()) return;
      const found = items.find(i => i.partNumber.toLowerCase() === partNumberInput.trim().toLowerCase());
      if (!found) {
        setIsNewSKU(true);
      } else {
        setIsNewSKU(false);
      }
    }, 200);
  };

  // Print custom summary layout with custom watermark, branding and detailed metadata
  const handlePrintSummary = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      triggerAlert("error", "Pop-up blocker terdeteksi. Izinkan popup untuk mencetak.");
      return;
    }

    const tableRows = filteredHistory.map(tx => `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 10px; font-family: monospace; font-weight: bold; color: #1e3a8a;">${tx.id}</td>
        <td style="padding: 10px;">
          <span style="font-weight: bold; padding: 3px 8px; border-radius: 4px; font-size: 10px; text-transform: uppercase; ${
            tx.type === 'IN' ? 'background: #dcfce7; color: #15803d;' : tx.type === 'OUT' ? 'background: #dbeafe; color: #1d4ed8;' : 'background: #fef3c7; color: #b45309;'
          }">
            ${tx.type}
          </span>
        </td>
        <td style="padding: 10px; font-family: monospace; font-weight: bold;">${tx.partNumber}</td>
        <td style="padding: 10px; text-align: right; font-weight: bold; font-family: monospace; color: ${tx.qty > 0 ? '#15803d' : '#b91c1c'};">
          ${tx.qty > 0 ? '+' + tx.qty : tx.qty}
        </td>
        <td style="padding: 10px; font-weight: 500;">
          ${tx.supplier ? '<span style="color: #15803d; font-weight: 700;">Supplier:</span> ' + tx.supplier : ''}
          ${tx.nopol ? '<span style="color: #1d4ed8; font-weight: 700;">Armada:</span> ' + tx.nopol + ' <span style="font-family: monospace; color: #64748b;">(' + (tx.kmUnit || 0) + ' KM)</span>' : ''}
          ${tx.alasanAdjust ? '<span style="color: #b45309; font-weight: 700;">Adjust:</span> ' + tx.alasanAdjust : ''}
          ${!tx.supplier && !tx.nopol && !tx.alasanAdjust ? '<span style="color: #94a3b8;">-</span>' : ''}
        </td>
        <td style="padding: 10px; color: #475569; font-weight: 600;">${tx.user}</td>
        <td style="padding: 10px; font-family: monospace; color: #64748b;">${tx.date} <span style="font-size: 10px; color: #94a3b8;">${tx.time || ""}</span></td>
        <td style="padding: 10px; color: #475569; font-style: italic;">${tx.notes || "-"}</td>
      </tr>
    `).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Laporan Jurnal Transaksi - WMSystem Inventory</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1e293b; margin: 40px; }
            .header-container { border-bottom: 3px double #cbd5e1; padding-bottom: 15px; margin-bottom: 25px; position: relative; }
            .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg); font-size: 70px; color: rgba(15, 23, 42, 0.04); font-weight: 900; z-index: -1000; font-family: sans-serif; pointer-events: none; white-space: nowrap; }
            .logo { font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #1e3a8a; }
            .subtitle { font-size: 11px; text-transform: uppercase; font-family: monospace; letter-spacing: 2px; color: #64748b; margin-top: 4px; }
            .headline { font-size: 18px; font-weight: bold; color: #0f172a; margin-top: 20px; text-transform: uppercase; letter-spacing: 0.5px; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 15px; font-size: 11px; font-weight: 500; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; }
            .meta-label { color: #64748b; font-family: monospace; text-transform: uppercase; }
            .meta-val { font-weight: bold; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; text-align: left; }
            th { background-color: #f1f5f9; color: #475569; font-size: 10px; font-family: monospace; text-transform: uppercase; padding: 12px 10px; border-bottom: 2px solid #cbd5e1; }
            .footer { margin-top: 45px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 10px; text-align: center; color: #64748b; font-family: monospace; }
          </style>
        </head>
        <body>
          <div class="watermark">WMSYSTEM SECURE RECON</div>
          
          <div class="header-container">
            <div class="logo">🏢 WMSystem Inventory</div>
            <div class="subtitle">Logistics and Smart Inventory Control Platform</div>
            <div class="headline">Laporan Rekonsiliasi Jurnal Transaksi (Summary Audit)</div>
            
            <div class="meta-grid">
              <div>
                <span class="meta-label">Status Pencarian Global:</span>
                <span class="meta-val">${searchQuery ? '"' + searchQuery + '"' : "Semua Transaksi"}</span>
              </div>
              <div>
                <span class="meta-label">Total Transaksi Dicetak:</span>
                <span class="meta-val">${filteredHistory.length} Log Mutasi</span>
              </div>
              <div>
                <span class="meta-label">Dicetak Oleh:</span>
                <span class="meta-val">${user?.name || "Administrator"}</span>
              </div>
              <div>
                <span class="meta-label">Waktu Ekstraksi Rekon:</span>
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
                <th>Relasi Alokasi / Unit Armada</th>
                <th>Operator</th>
                <th>Tanggal & Jam</th>
                <th>Keterangan / Notes</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows || `<tr><td colSpan="8" style="padding: 20px; text-align: center; color: #64748b; font-style: italic;">Tidak ada log transaksi mutasi logistik terdaftar.</td></tr>`}
            </tbody>
          </table>

          <!-- Place of Approval Footer -->
          <div style="margin-top: 50px; display: flex; justify-content: flex-end; font-size: 11px; page-break-inside: avoid;">
            <div style="text-align: left; padding-right: 50px; min-width: 250px;">
              <p style="color: #64748b; margin-bottom: 50px;">Disiapkan & Diotorisasi Oleh:</p>
              <p style="font-weight: bold; border-top: 1px solid #cbd5e1; display: inline-block; min-width: 200px; padding-top: 5px;">
                ${user?.name || "Administrator"}
              </p>
              <p style="font-size: 9px; color: #94a3b8; margin: 2px 0 0 0;">Petugas Otorisasi Ekspor - WMSystem App</p>
            </div>
          </div>

          <div class="footer">
            Dokumen ini dicetak secara sah melalui modul Operations Hub & Jurnal Transaksi. ID: WM-RECON-${Math.floor(100000 + Math.random() * 900000)}
          </div>

          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Export Stock card history to Excel
  const handleExportHistoryToExcel = () => {
    const dataToExport = filteredHistory.map(trx => ({
      "ID Transaksi": trx.id,
      "Tipe Transaksi": trx.type,
      "Part Number / SKU": trx.partNumber,
      "Qty Perubahan": trx.qty,
      "Alasan (Jika Adjust)": trx.alasanAdjust || "-",
      "Penerimaan Supplier (IN)": trx.supplier || "-",
      "Nopol Pengirim (OUT)": trx.nopol || "-",
      "KM Unit": trx.kmUnit || "-",
      "Nama Operator": trx.user,
      "Tanggal": trx.date,
      "Waktu": trx.time,
      "Notes / Keterangan": trx.notes || ""
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "TRANSAKSI JURNAL");
    XLSX.writeFile(workbook, `WMS_Journal_History_${dateInput}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">Operations Hub</h1>
          <p className="text-sm text-on-surface-variant">Kelola transaksi barang masuk (IN), keluar (OUT), audit stok fisik (Opname), serta pemantauan stok real-time.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <button 
            onClick={handlePrintSummary}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 border border-outline rounded-lg text-on-surface hover:bg-surface-container transition-colors font-sans text-xs cursor-pointer shadow-sm bg-white"
          >
            <History className="w-4 h-4" />
            <span>Print Summary</span>
          </button>
          <button 
            onClick={handleExportHistoryToExcel}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 border border-green-300 hover:bg-green-50 text-green-700 rounded-lg transition-colors font-sans text-xs cursor-pointer shadow-sm bg-white"
          >
            <FileSpreadsheet className="w-4 h-4 text-green-600" />
            <span>Export Journal Excel</span>
          </button>
        </div>
      </div>

      {/* Alert element */}
      {alert && (
        <div className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold animate-fade-in shadow-sm ${
          alert.type === "success" ? "bg-green-50 border border-green-200 text-green-800" : "bg-red-50 border border-red-200 text-error"
        }`}>
          <span>{alert.message}</span>
          <button onClick={() => setAlert(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Bento Grid layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: New Transaction Form */}
        <div className="lg:col-span-1 bg-white border border-outline-variant rounded-2xl shadow-sm flex flex-col min-h-[550px] overflow-hidden">
          <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-surface-bright">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
              <PlusSquare className="w-5 h-5 text-primary" />
              <span>Pencatatan Transaksi</span>
            </h2>
          </div>

          {/* Selector Tabs: IN, OUT, ADJUST */}
          <div className="px-5 pt-4">
            <div className="flex p-1 bg-surface-container rounded-lg font-sans">
              <button 
                type="button"
                onClick={() => { setTxType("IN"); setIsNewSKU(false); }}
                className={`flex-1 py-1.5 rounded-md font-semibold text-xs cursor-pointer transition-all ${
                  txType === "IN" 
                    ? "bg-white text-primary shadow-sm border border-outline-variant/50" 
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                IN (Masuk)
              </button>
              <button 
                type="button"
                onClick={() => { setTxType("OUT"); setIsNewSKU(false); }}
                className={`flex-1 py-1.5 rounded-md font-semibold text-xs cursor-pointer transition-all ${
                  txType === "OUT" 
                    ? "bg-white text-primary shadow-sm border border-outline-variant/50" 
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                OUT (Keluar)
              </button>
              <button 
                type="button"
                onClick={() => { setTxType("ADJUST"); setIsNewSKU(false); }}
                className={`flex-1 py-1.5 rounded-md font-semibold text-xs cursor-pointer transition-all ${
                  txType === "ADJUST" 
                    ? "bg-white text-primary shadow-sm border border-outline-variant/50" 
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                ADJUST (Koreksi)
              </button>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmitTransaction} className="p-5 flex-1 space-y-4 overflow-y-auto">
            {/* SEARCHABLE SKU INPUT */}
            <div className="space-y-1 relative">
              <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                Part Number / SKU Code <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="Ketik Part Number atau cari..."
                  value={partNumberInput}
                  onChange={(e) => {
                    setPartNumberInput(e.target.value);
                    setShowSKUDropdown(true);
                  }}
                  onBlur={handleSKUBlurAndCheck}
                  onFocus={() => setShowSKUDropdown(true)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-mono font-bold"
                />
                <Search className="absolute right-3 top-2.5 w-4 h-4 text-outline" />
              </div>

              {/* Autocomplete SKU drop-down */}
              {showSKUDropdown && partNumberInput.trim() && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-outline-variant shadow-lg rounded-lg max-h-40 overflow-y-auto z-50 divide-y divide-outline-variant/30 text-xs">
                  {filteredSKUs.length > 0 ? (
                    filteredSKUs.map(item => (
                      <button
                        key={item.partNumber}
                        type="button"
                        onMouseDown={() => selectSKU(item)}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors flex justify-between font-mono font-semibold"
                      >
                        <span className="text-primary">{item.partNumber}</span>
                        <span className="text-on-surface-variant font-sans text-[11px] font-medium truncate max-w-[150px]">{item.itemName}</span>
                      </button>
                    ))
                  ) : (
                    <div className="p-2 text-amber-700 bg-amber-50 font-sans text-[10px] font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>SKU Baru terdeteksi! Sistem akan auto-create data baru.</span>
                    </div>
                  )}
                </div>
              )}

              {/* Auto Create Warning & Helper Fields if isNewSKU */}
              {isNewSKU && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs space-y-2 animate-fade-in">
                  <div className="flex items-center gap-1.5 text-amber-900 font-bold text-[10px]">
                    <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>PROSES AUTO-CREATE MASTER BARANG</span>
                  </div>
                  <p className="text-[10px] text-amber-700 font-sans">
                    SKU <strong>{partNumberInput}</strong> tidak terdaftar. Isikan deskripsi & satuan untuk auto-create ke Master Data.
                  </p>
                  
                  <div className="space-y-2.5 pt-1.5">
                    <input
                      type="text"
                      placeholder="Nama / Deskripsi Barang"
                      required
                      value={newSKUDetails.itemName}
                      onChange={(e) => setNewSKUDetails({ ...newSKUDetails, itemName: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-amber-300 rounded text-xs bg-white focus:outline-none"
                    />
                    
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newSKUDetails.category}
                        onChange={(e) => setNewSKUDetails({ ...newSKUDetails, category: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-amber-300 rounded text-xs bg-white focus:outline-none"
                      >
                        <option value="General">General</option>
                        <option value="Electronics">Electronics</option>
                        <option value="Hardware">Hardware</option>
                        <option value="Mechanical">Mechanical</option>
                      </select>

                      <input
                        type="text"
                        placeholder="Satuan UOM (e.g. Pcs)"
                        required
                        value={newSKUDetails.uom}
                        onChange={(e) => setNewSKUDetails({ ...newSKUDetails, uom: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-amber-300 rounded text-xs bg-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SUPPLIER INPUT WITH AUTO-COMPLETE (FOR IN TRANSACTIONS ONLY) */}
            {txType === "IN" && (
              <div className="space-y-1 relative">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  Nama Supplier / Vendor <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Ketik supplier (e.g. PT Astra)"
                    value={supplierInput}
                    onChange={(e) => {
                      setSupplierInput(e.target.value);
                      setShowSupplierDropdown(true);
                    }}
                    onFocus={() => setShowSupplierDropdown(true)}
                    onBlur={() => setTimeout(() => setShowSupplierDropdown(false), 200)}
                    className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-semibold"
                  />
                  <Building className="absolute right-3 top-2.5 w-4 h-4 text-outline" />
                </div>

                {showSupplierDropdown && supplierInput.trim() && (
                  <div className="absolute left-0 right-0 mt-1 bg-white border border-outline-variant shadow-lg rounded-lg max-h-32 overflow-y-auto z-40 divide-y divide-outline-variant/30 text-xs">
                    {filteredSuppliers.length > 0 ? (
                      filteredSuppliers.map(sup => (
                        <button
                          key={sup.id}
                          type="button"
                          onMouseDown={() => {
                            setSupplierInput(sup.name);
                            setShowSupplierDropdown(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors font-semibold text-primary"
                        >
                          {sup.name}
                        </button>
                      ))
                    ) : (
                      <div className="p-2 text-amber-700 bg-amber-50 font-sans text-[10px] font-semibold flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Supplier baru akan di-auto create ke database!</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* VEHICLE PLATE (NOPOL) & KM UNIT (FOR OUT TRANSACTIONS ONLY) */}
            {txType === "OUT" && (
              <div className="space-y-3">
                <div className="space-y-1 relative">
                  <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                    Nomor Plat Armada (Nopol) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="e.g. B 1234 XY"
                      value={nopolInput}
                      onChange={(e) => {
                        setNopolInput(e.target.value);
                        setShowNopolDropdown(true);
                      }}
                      onFocus={() => setShowNopolDropdown(true)}
                      onBlur={() => setTimeout(() => setShowNopolDropdown(false), 200)}
                      className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-mono font-bold"
                    />
                    <Truck className="absolute right-3 top-2.5 w-4 h-4 text-outline" />
                  </div>

                  {showNopolDropdown && nopolInput.trim() && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-outline-variant shadow-lg rounded-lg max-h-32 overflow-y-auto z-40 divide-y divide-outline-variant/30 text-xs">
                      {filteredVehicles.length > 0 ? (
                        filteredVehicles.map(veh => (
                          <button
                            key={veh.id}
                            type="button"
                            onMouseDown={() => {
                              setNopolInput(veh.plateNumber);
                              setShowNopolDropdown(false);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors font-semibold text-primary font-mono"
                          >
                            {veh.plateNumber} ({veh.driver})
                          </button>
                        ))
                      ) : (
                        <div className="p-2 text-amber-700 bg-amber-50 font-sans text-[10px] font-semibold flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          <span>Nopol baru akan di-auto create ke database!</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                    Kilometer Armada (KM Unit)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 15400"
                    value={kmUnitInput}
                    onChange={(e) => setKmUnitInput(e.target.value)}
                    className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* ADJUSTMENT REASONS (FOR ADJUST TRANSACTIONS ONLY) */}
            {txType === "ADJUST" && (
              <div className="space-y-1">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  Alasan Penyesuaian (Reason) <span className="text-red-500">*</span>
                </label>
                <select
                  value={alasanAdjust}
                  onChange={(e) => setAlasanAdjust(e.target.value as any)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-semibold cursor-pointer"
                >
                  <option value="Rusak">Rusak (Broken)</option>
                  <option value="Return">Return (Barang Kembali)</option>
                  <option value="Hilang">Hilang (Lost / Missing)</option>
                </select>
              </div>
            )}

            {/* QTY & DATE ROW */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  {txType === "ADJUST" ? "Kuantitas Baru" : "Quantity *"}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="0"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono text-right font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono font-semibold"
                />
              </div>
            </div>

            {/* NOTES */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                Catatan (Notes)
              </label>
              <textarea
                placeholder="Keterangan tambahan logistik..."
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs resize-none"
              ></textarea>
            </div>
          </form>

          {/* Form Actions Footer */}
          <div className="p-4 border-t border-outline-variant bg-surface-bright flex gap-2">
            <button 
              type="button" 
              onClick={handleClearForm}
              className="flex-1 py-2 border border-outline rounded-lg text-on-surface font-semibold text-xs hover:bg-surface-container transition-colors cursor-pointer bg-white"
            >
              Clear
            </button>
            <button 
              type="submit"
              onClick={handleSubmitTransaction}
              className="flex-1 py-2 bg-primary text-on-primary rounded-lg font-bold text-xs hover:bg-primary/95 transition-colors shadow-sm cursor-pointer"
            >
              Submit Record
            </button>
          </div>
        </div>

        {/* Right Column: Live safety indicators + Stock monitoring */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          
          {/* Top Row: Quick Safety Indicators */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs border-l-4 border-l-green-600 flex flex-col justify-center">
              <p className="font-mono text-[9px] uppercase font-bold tracking-wider text-on-surface-variant flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span>Aman (Safe)</span>
              </p>
              <h3 className="font-display text-xl font-black text-on-surface mt-1">{stats.aman} SKUs</h3>
            </div>
            
            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs border-l-4 border-l-amber-500 flex flex-col justify-center">
              <p className="font-mono text-[9px] uppercase font-bold tracking-wider text-on-surface-variant flex items-center gap-1">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Warning</span>
              </p>
              <h3 className="font-display text-xl font-black text-amber-700 mt-1">{stats.warning} SKUs</h3>
            </div>

            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs border-l-4 border-l-error flex flex-col justify-center">
              <p className="font-mono text-[9px] uppercase font-bold tracking-wider text-on-surface-variant flex items-center gap-1">
                <Skull className="w-4 h-4 text-error" />
                <span>Kritis (Critical)</span>
              </p>
              <h3 className="font-display text-xl font-black text-error mt-1">{stats.kritis} SKUs</h3>
            </div>
          </div>

          {/* Bottom Row: Stock Monitoring Table */}
          <div className="flex-1 bg-white border border-outline-variant rounded-2xl shadow-sm overflow-hidden flex flex-col h-[385px]">
            <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-surface-bright">
              <h2 className="font-display text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-primary" />
                <span>Stock Monitoring (AI Safety Status)</span>
              </h2>
              <div className="relative w-40">
                <select 
                  value={monitoringStatusFilter}
                  onChange={(e) => setMonitoringStatusFilter(e.target.value)}
                  className="w-full pl-3 pr-8 py-1 bg-white border border-outline-variant rounded-lg text-on-surface font-sans text-xs focus:border-primary outline-none cursor-pointer font-bold"
                >
                  <option>All Statuses</option>
                  <option>Kritis Only</option>
                  <option>Warning Only</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-auto table-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-outline-variant shadow-xs z-10 font-mono text-xs text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-2.5">SKU Part Number</th>
                    <th className="px-4 py-2.5">Nama Barang</th>
                    <th className="px-4 py-2.5 text-right">Stok Aktual</th>
                    <th className="px-4 py-2.5 text-right">Limit AI Min</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30 bg-white">
                  {filteredMonitoringItems.length > 0 ? (
                    filteredMonitoringItems.map(item => (
                      <tr key={item.partNumber} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-2 font-mono font-bold text-primary select-all">{item.partNumber}</td>
                        <td className="px-4 py-2 text-on-surface-variant font-semibold truncate max-w-[180px]">{item.itemName}</td>
                        <td className="px-4 py-2 text-right font-bold font-mono text-primary">{item.currentQty} <span className="text-[10px] text-outline font-normal font-sans">{item.uom}</span></td>
                        <td className="px-4 py-2 text-right font-mono text-amber-700 font-bold">{item.aiMinStock || item.minStock}</td>
                        <td className="px-4 py-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-bold tracking-wider uppercase ${
                            item.status === 'KRITIS' 
                              ? 'bg-error-container text-on-error-container' 
                              : item.status === 'WARNING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-green-100 text-green-800'
                          }`}>
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-outline font-semibold">Tidak ada barang yang cocok.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      {/* Cycle Count / Stock Monitor Area */}
      <div className="bg-white border border-outline-variant rounded-2xl shadow-sm overflow-hidden mt-6">
        <div className="flex border-b border-outline-variant px-2 pt-2 bg-slate-50 overflow-x-auto">
          <button 
            type="button"
            onClick={() => setActiveBottomTab("jurnal_logs")}
            className={`px-5 py-2.5 font-bold text-xs border-b-2 rounded-t-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === "jurnal_logs" ? "text-primary border-primary bg-white font-black" : "text-on-surface-variant hover:text-on-surface border-transparent"
            }`}
          >
            📋 Jurnal Transaksi (IN & OUT Logs)
          </button>
          <button 
            type="button"
            onClick={() => setActiveBottomTab("opname")}
            className={`px-5 py-2.5 font-bold text-xs border-b-2 rounded-t-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === "opname" ? "text-primary border-primary bg-white font-black" : "text-on-surface-variant hover:text-on-surface border-transparent"
            }`}
          >
            🔍 Stock Opname (Cycle Count)
          </button>
          <button 
            type="button"
            onClick={() => setActiveBottomTab("stock_monitor")}
            className={`px-5 py-2.5 font-bold text-xs border-b-2 rounded-t-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === "stock_monitor" ? "text-primary border-primary bg-white font-black" : "text-on-surface-variant hover:text-on-surface border-transparent"
            }`}
          >
            📦 Stok & Inventory Monitor
          </button>
        </div>

        {/* Tab content 0: Jurnal Transaksi (IN & OUT Logs) */}
        {activeBottomTab === "jurnal_logs" && (
          <div className="p-5 space-y-4">
            {/* Filter Panel */}
            <div className="bg-slate-50 border border-outline-variant/60 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                  Tipe Transaksi
                </label>
                <select
                  value={jurnalTypeFilter}
                  onChange={(e) => setJurnalTypeFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-outline-variant rounded-lg bg-white text-on-surface text-xs font-semibold focus:border-primary outline-none cursor-pointer"
                >
                  <option value="All">Semua Tipe</option>
                  <option value="IN">IN (Barang Masuk)</option>
                  <option value="OUT">OUT (Barang Keluar)</option>
                  <option value="ADJUST">ADJUST (Penyesuaian)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={jurnalStartDate}
                  onChange={(e) => setJurnalStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-outline-variant rounded-lg bg-white text-on-surface text-xs font-mono font-semibold focus:border-primary outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  value={jurnalEndDate}
                  onChange={(e) => setJurnalEndDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-outline-variant rounded-lg bg-white text-on-surface text-xs font-mono font-semibold focus:border-primary outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                  Cari SKU / Part Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Contoh: PN-8472-A"
                    value={jurnalPartNumFilter}
                    onChange={(e) => setJurnalPartNumFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-outline-variant rounded-lg bg-white text-on-surface text-xs font-semibold focus:border-primary outline-none"
                  />
                  {jurnalPartNumFilter && (
                    <button
                      onClick={() => setJurnalPartNumFilter("")}
                      className="absolute right-2.5 top-1/2 transform -translate-y-1/2 text-outline hover:text-on-surface text-[10px] font-mono font-black"
                    >
                      X
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Actions & Selection Count */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="text-xs text-on-surface-variant font-medium">
                {selectedTxIds.length > 0 ? (
                  <span className="bg-primary/10 text-primary border border-primary/20 px-3 py-1.5 rounded-lg font-bold">
                    Terpilih {selectedTxIds.length} dari {filteredHistory.length} data transaksi
                  </span>
                ) : (
                  <span>Menampilkan {filteredHistory.length} data riwayat transaksi mutasi.</span>
                )}
              </div>

              <div className="flex gap-2 w-full sm:w-auto">
                {selectedTxIds.length > 0 && (
                  <button
                    onClick={handleBulkDeleteClick}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg font-sans text-xs hover:bg-red-700 font-bold transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus Terpilih ({selectedTxIds.length})</span>
                  </button>
                )}
                
                {(jurnalTypeFilter !== "All" || jurnalStartDate || jurnalEndDate || jurnalPartNumFilter) && (
                  <button
                    onClick={() => {
                      setJurnalTypeFilter("All");
                      setJurnalStartDate("");
                      setJurnalEndDate("");
                      setJurnalPartNumFilter("");
                    }}
                    className="px-4 py-2 border border-outline text-on-surface hover:bg-slate-50 transition-colors font-sans text-xs rounded-lg flex items-center gap-1.5 cursor-pointer bg-white font-bold"
                  >
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {/* Transactions Log Table */}
            <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto table-scroll">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead className="bg-slate-50 border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3 w-10 text-center">
                      <input
                        type="checkbox"
                        onChange={handleSelectAll}
                        checked={filteredHistory.length > 0 && selectedTxIds.length === filteredHistory.length}
                        className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer w-4 h-4"
                      />
                    </th>
                    <th className="px-4 py-3">ID Transaksi</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">SKU / Part Number</th>
                    <th className="px-4 py-3">Deskripsi Barang</th>
                    <th className="px-4 py-3 text-right">Jumlah (Qty)</th>
                    <th className="px-4 py-3">Penerima / Unit Armada / Detail</th>
                    <th className="px-4 py-3">Operator</th>
                    <th className="px-4 py-3">Tanggal & Jam</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-outline-variant/30">
                  {filteredHistory.length > 0 ? (
                    filteredHistory.map(tx => {
                      const isSelected = selectedTxIds.includes(tx.id);
                      const matchedItem = items.find(i => i.partNumber.toLowerCase() === tx.partNumber.toLowerCase());
                      const itemName = matchedItem ? matchedItem.itemName : "-";
                      const itemUom = matchedItem ? matchedItem.uom : "Pcs";

                      return (
                        <tr key={tx.id} className={`hover:bg-slate-50/50 transition-colors ${isSelected ? 'bg-primary/5' : ''}`}>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => handleSelectRow(tx.id, e.target.checked)}
                              className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer w-4 h-4"
                            />
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-700">{tx.id}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              tx.type === "IN" 
                                ? "bg-green-100 text-green-800" 
                                : tx.type === "OUT" 
                                  ? "bg-blue-100 text-blue-800" 
                                  : "bg-amber-100 text-amber-800"
                            }`}>
                              {tx.type}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-primary">{tx.partNumber}</td>
                          <td className="px-4 py-3 font-semibold text-on-surface truncate max-w-[150px]">{itemName}</td>
                          <td className={`px-4 py-3 text-right font-mono font-bold ${
                            tx.qty > 0 ? 'text-green-600' : 'text-error'
                          }`}>
                            {tx.qty > 0 ? `+${tx.qty}` : tx.qty} <span className="text-[10px] text-outline font-normal font-sans">{itemUom}</span>
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {tx.supplier && (
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] bg-green-50 text-green-700 border border-green-100 px-1.5 py-0.5 rounded font-bold uppercase">SUPPLIER:</span>
                                <span className="text-on-surface-variant">{tx.supplier}</span>
                              </div>
                            )}
                            {tx.nopol && (
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded font-bold uppercase">ARMADA:</span>
                                  <span className="font-mono text-on-surface font-bold">{tx.nopol}</span>
                                </div>
                                {tx.kmUnit !== undefined && (
                                  <span className="text-[10px] text-outline font-mono">Spedometer: {tx.kmUnit} KM</span>
                                )}
                              </div>
                            )}
                            {tx.alasanAdjust && (
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-100 px-1.5 py-0.5 rounded font-bold uppercase">ADJUST:</span>
                                <span className="text-on-surface-variant font-bold">{tx.alasanAdjust}</span>
                              </div>
                            )}
                            {!tx.supplier && !tx.nopol && !tx.alasanAdjust && (
                              <span className="text-outline">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-semibold text-on-surface-variant">{tx.user}</td>
                          <td className="px-4 py-3 font-mono text-outline">
                            <div>{tx.date}</div>
                            <div className="text-[10px] text-outline/75">{tx.time || ""}</div>
                          </td>
                          <td className="px-4 py-3 italic text-on-surface-variant max-w-[120px] truncate">{tx.notes || "-"}</td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleEditClick(tx)}
                                className="p-1 border border-outline hover:bg-slate-50 text-primary rounded-lg transition-colors cursor-pointer"
                                title="Edit Transaksi"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteSingle(tx.id)}
                                className="p-1 border border-red-200 hover:bg-red-50 text-error rounded-lg transition-colors cursor-pointer"
                                title="Hapus Transaksi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={11} className="p-10 text-center text-outline font-semibold">
                        Tidak ada log data transaksi yang terdaftar atau cocok dengan kriteria filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab content 1: Stock Opname */}
        {activeBottomTab === "opname" && (
          <div className="p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <p className="text-xs text-on-surface-variant font-medium">Centang item yang dihitung fisiknya secara manual. Selisih dengan data sistem (deviasi) akan dihitung otomatis.</p>
              <div className="flex gap-2 w-full sm:w-auto">
                <button 
                  onClick={handleProcessAutoAdjust}
                  className="flex-1 sm:flex-initial px-4 py-2 bg-red-600 text-white rounded-lg font-sans text-xs hover:bg-red-700 font-bold transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Proses Auto-ADJUST</span>
                </button>
              </div>
            </div>

            <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead className="bg-slate-50 border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3 w-10 text-center">Pilih</th>
                    <th className="px-4 py-3">Part Number</th>
                    <th className="px-4 py-3">Deskripsi Barang</th>
                    <th className="px-4 py-3 text-right">System Qty</th>
                    <th className="px-4 py-3 text-center w-40">Actual Physical Qty</th>
                    <th className="px-4 py-3 text-right">Deviasi (Selisih)</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-outline-variant/30">
                  {items.map(item => {
                    const isChecked = opnameSelections.includes(item.partNumber);
                    const actualVal = opnameActuals[item.partNumber] || "";
                    const actualNum = actualVal !== "" ? Number(actualVal) : null;
                    const diff = actualNum !== null ? actualNum - item.currentQty : null;

                    return (
                      <tr key={item.partNumber} className={`hover:bg-slate-50 transition-colors ${isChecked ? 'bg-primary/5' : ''}`}>
                        <td className="px-4 py-2 text-center">
                          <input 
                            type="checkbox" 
                            checked={isChecked}
                            onChange={() => handleToggleOpnameSelect(item.partNumber)}
                            className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer w-4 h-4" 
                          />
                        </td>
                        <td className="px-4 py-2 font-mono font-bold text-primary">{item.partNumber}</td>
                        <td className="px-4 py-2 text-on-surface-variant font-semibold">{item.itemName}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold">{item.currentQty} {item.uom}</td>
                        <td className="px-4 py-2 text-center">
                          <input 
                            type="number"
                            min={0}
                            placeholder="Hitung Fisik"
                            disabled={!isChecked}
                            value={actualVal}
                            onChange={(e) => handleActualQtyChange(item.partNumber, e.target.value)}
                            className="w-full px-2.5 py-1 text-right border border-outline-variant rounded bg-white text-on-surface text-xs font-mono focus:border-primary outline-none disabled:opacity-50"
                          />
                        </td>
                        <td className={`px-4 py-2 text-right font-mono font-bold ${
                          diff === null 
                            ? 'text-outline' 
                            : diff < 0 
                              ? 'text-error' 
                              : diff > 0 
                                ? 'text-green-600' 
                                : 'text-primary'
                        }`}>
                          {diff === null ? "-" : (diff > 0 ? `+${diff}` : diff)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab content 2: Stok & Inventory Monitor */}
        {activeBottomTab === "stock_monitor" && (
          <div className="p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <p className="text-xs text-on-surface-variant font-medium font-semibold">
                  Sistem monitoring stok pergudangan terpadu dengan safety status bertenaga AI.
                </p>
              </div>
            </div>

            <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto table-scroll">
              <table className="w-full text-left border-collapse min-w-[950px]">
                <thead className="bg-slate-50 border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                  <tr>
                    <th className="px-5 py-3">SKU Part Number</th>
                    <th className="px-5 py-3">Nama Barang</th>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3 text-right">Ambang Tradisional</th>
                    <th className="px-5 py-3 text-right">Limit AI Min</th>
                    <th className="px-5 py-3 text-right">Limit AI Max</th>
                    <th className="px-5 py-3 text-right">Stok Fisik Saat Ini</th>
                    <th className="px-5 py-3 text-center">Status Keamanan (AI)</th>
                    <th className="px-5 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-outline-variant/30">
                  {items.length > 0 ? (
                    items.map(item => (
                      <tr key={item.partNumber} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 font-mono font-bold text-primary select-all">{item.partNumber}</td>
                        <td className="px-5 py-3 font-semibold text-on-surface">{item.itemName}</td>
                        <td className="px-5 py-3 text-on-surface-variant font-semibold">{item.category}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-outline">{item.minStock}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-amber-700">{item.aiMinStock || item.minStock}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-blue-700">{item.aiMaxStock || (item.minStock * 2.5)}</td>
                        <td className={`px-5 py-3 text-right font-mono font-black text-md ${
                          item.status === 'KRITIS' ? 'text-error' : item.status === 'WARNING' ? 'text-amber-700' : 'text-primary'
                        }`}>{item.currentQty} <span className="text-[10px] text-outline font-normal font-sans">{item.uom}</span></td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                            item.status === 'KRITIS' 
                              ? 'bg-error-container text-on-error-container' 
                              : item.status === 'WARNING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-green-100 text-green-800'
                          }`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setPartNumberInput(item.partNumber);
                              setIsNewSKU(false);
                              setTxType("IN");
                              window.scrollTo({ top: 0, behavior: "smooth" });
                              triggerAlert("success", `Barang ${item.partNumber} terpilih. Form transaksi masuk (IN) diaktifkan.`);
                            }}
                            className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-outline text-primary rounded-lg text-[11px] font-bold flex items-center gap-1 mx-auto cursor-pointer shadow-xs transition-colors"
                          >
                            <span>Reorder</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-outline font-semibold">Tidak ada barang monitor terdaftar.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Warning Delete Confirmation Popup Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-[100] animate-fade-in">
          <div className="bg-white border border-outline-variant rounded-2xl p-6 max-w-md w-full shadow-2xl animate-scale-up space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-8 h-8 animate-bounce" />
              <div>
                <h3 className="font-display text-base font-bold text-on-surface">WARNING: Tindakan Tidak Bisa Dibatalkan!</h3>
                <p className="text-xs text-outline font-semibold mt-0.5">Konfirmasi Penghapusan Log Transaksi</p>
              </div>
            </div>
            
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Anda mendeteksi permintaan untuk menghapus <strong>{deleteIds.length} baris riwayat transaksi</strong>. 
              Menghapus log transaksi akan membalikkan jumlah stok aktual barang ke kondisi sebelum transaksi dilakukan secara otomatis.
            </p>

            <div className="p-3.5 bg-red-50 rounded-xl border border-red-100 text-[11px] text-red-800 leading-relaxed font-semibold">
              ⚠️ <strong>PENTING:</strong> Pastikan Anda telah memeriksa keselarasan fisik gudang sebelum mengeksekusi penghapusan ini untuk menghindari selisih data stok.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteIds([]);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-on-surface font-bold text-xs rounded-lg transition-colors cursor-pointer bg-white"
              >
                Batal (Cancel)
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

      {/* Edit Transaction Modal */}
      {editingTxId !== null && editFormData && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-[100] animate-fade-in">
          <div className="bg-white border border-outline-variant rounded-2xl p-6 max-w-md w-full shadow-2xl animate-scale-up space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-on-surface">Edit Data Transaksi</h3>
                <p className="text-[10px] text-outline font-semibold font-mono mt-0.5">ID: {editingTxId}</p>
              </div>
              <button 
                onClick={() => {
                  setEditingTxId(null);
                  setEditFormData(null);
                }}
                className="p-1 rounded-lg border border-outline-variant hover:bg-slate-50 text-outline cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 max-h-[400px] overflow-y-auto pr-1">
              <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-lg text-[11px] text-blue-800 leading-relaxed font-semibold">
                ℹ️ Mengubah kuantitas transaksi akan otomatis memperbarui nilai stok fisik barang saat ini.
              </div>

              {/* QTY FIELD */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  Kuantitas (Quantity)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editFormData.qty}
                  onChange={(e) => setEditFormData({ ...editFormData, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono font-semibold focus:border-primary outline-none"
                />
              </div>

              {/* SUPPLIER (If IN) */}
              {history.find(h => h.id === editingTxId)?.type === "IN" && (
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                    Supplier Pengirim
                  </label>
                  <input
                    type="text"
                    value={editFormData.supplier}
                    onChange={(e) => setEditFormData({ ...editFormData, supplier: e.target.value })}
                    className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-semibold focus:border-primary outline-none"
                  />
                </div>
              )}

              {/* VEHICLE / NOPOL (If OUT) */}
              {history.find(h => h.id === editingTxId)?.type === "OUT" && (
                <>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                      No. Polisi Armada
                    </label>
                    <input
                      type="text"
                      value={editFormData.nopol}
                      onChange={(e) => setEditFormData({ ...editFormData, nopol: e.target.value })}
                      className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono font-semibold focus:border-primary outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                      Spedometer Armada (KM)
                    </label>
                    <input
                      type="number"
                      value={editFormData.kmUnit}
                      onChange={(e) => setEditFormData({ ...editFormData, kmUnit: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-mono font-semibold focus:border-primary outline-none"
                    />
                  </div>
                </>
              )}

              {/* ALASAN ADJUST (If ADJUST) */}
              {history.find(h => h.id === editingTxId)?.type === "ADJUST" && (
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                    Alasan Koreksi
                  </label>
                  <select
                    value={editFormData.alasanAdjust}
                    onChange={(e) => setEditFormData({ ...editFormData, alasanAdjust: e.target.value })}
                    className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs font-semibold focus:border-primary outline-none"
                  >
                    <option value="Rusak">Rusak</option>
                    <option value="Return">Return</option>
                    <option value="Hilang">Hilang</option>
                  </select>
                </div>
              )}

              {/* NOTES */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold font-mono uppercase tracking-wider text-on-surface-variant">
                  Keterangan / Notes
                </label>
                <textarea
                  value={editFormData.notes}
                  onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg bg-surface text-on-surface text-xs focus:border-primary outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/30">
              <button
                onClick={() => {
                  setEditingTxId(null);
                  setEditFormData(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-on-surface font-bold text-xs rounded-lg transition-colors cursor-pointer bg-white"
              >
                Batal
              </button>
              <button
                onClick={() => handleSaveEdit(editingTxId)}
                className="px-4 py-2 bg-primary text-on-primary font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-md"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
