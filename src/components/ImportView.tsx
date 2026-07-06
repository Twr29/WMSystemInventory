import { useState, useEffect } from "react";
import { 
  Upload, 
  FileSpreadsheet, 
  RefreshCw, 
  CheckCircle, 
  AlertTriangle, 
  Download, 
  Trash2,
  X,
  FileCheck,
  Building,
  Truck,
  Layers,
  Package2
} from "lucide-react";
import * as XLSX from "xlsx";
import { Item, Supplier, Vehicle, UOM } from "../types";

interface ImportViewProps {
  onRefreshAll: () => void;
}

type ModuleOption = "items" | "suppliers" | "vehicles" | "uoms" | "transactions_in" | "transactions_out";

interface ImportPreviewRow {
  rowId: number;
  primaryKey: string;  // partNumber / name / plateNumber / code
  field1: string;      // itemName / contact / driver / name
  field2: string;      // category / phone / type / -
  field3: string;      // uom / address / status / -
  field4: string;      // minStock / - / - / -
  field5: string;      // currentQty / - / - / -
  action: "ADD" | "UPDATE" | "SKIP";
  message: string;
  originalData: any;
}

export default function ImportView({ onRefreshAll }: ImportViewProps) {
  const [selectedModule, setSelectedModule] = useState<ModuleOption>("items");
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // Existing master lists (for duplicate / update detection)
  const [existingItems, setExistingItems] = useState<Item[]>([]);
  const [existingSuppliers, setExistingSuppliers] = useState<Supplier[]>([]);
  const [existingVehicles, setExistingVehicles] = useState<Vehicle[]>([]);
  const [existingUoms, setExistingUoms] = useState<UOM[]>([]);

  // Preview state
  const [previewRows, setPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const triggerAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 5000);
  };

  // Load existing master data for detection
  const loadMasterData = async () => {
    try {
      const [resItems, resSuppliers, resVehicles, resUoms] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/suppliers"),
        fetch("/api/vehicles"),
        fetch("/api/uoms")
      ]);
      setExistingItems(await resItems.json());
      setExistingSuppliers(await resSuppliers.json());
      setExistingVehicles(await resVehicles.json());
      setExistingUoms(await resUoms.json());
    } catch (err) {
      console.error("Error loading master data for importer:", err);
    }
  };

  useEffect(() => {
    loadMasterData();
  }, []);

  // Whenever selected module changes, clear current preview and selected file
  const handleModuleChange = (module: ModuleOption) => {
    setSelectedModule(module);
    setSelectedFile(null);
    setPreviewRows([]);
  };

  // Generate and download Excel (.xlsx) template dynamically
  const handleDownloadTemplate = () => {
    let headers: string[] = [];
    let mockData: any[] = [];
    let filename = "";

    if (selectedModule === "items") {
      headers = ["PartNumber", "ItemName", "Category", "UOM", "MinStock", "CurrentQty"];
      mockData = [
        ["PN-99001-B", "Heavy Load Gasket Steel", "Mechanical", "Pcs", "25", "10"],
        ["PN-99002-C", "Switch Circuit Relay Pro", "Electronics", "Unit", "15", "40"]
      ];
      filename = "Template_Master_Barang.xlsx";
    } else if (selectedModule === "suppliers") {
      headers = ["Name", "Contact", "Phone", "Address"];
      mockData = [
        ["PT Astra Otoparts Tbk", "Budi Cahyono", "021-898231", "Kawasan Industri Cikarang Blok C-10"],
        ["CV Elektrika Perkasa", "Siti Rahma", "0812-3456-7890", "Jl. Gajah Mada No. 42, Jakarta"]
      ];
      filename = "Template_Master_Supplier.xlsx";
    } else if (selectedModule === "vehicles") {
      headers = ["PlateNumber", "Driver", "Type", "Status", "ChassisNumber", "EngineNumber", "Year"];
      mockData = [
        ["B 9042 CXS", "Ahmad Fauzi", "Wingbox Truck", "Available", "MHRMF100X99882211", "ENG-882211", "2021"],
        ["B 1102 KLA", "Slamet Santoso", "CDD Long Box", "In-Use", "MHRMF200X77663344", "ENG-776633", "2022"]
      ];
      filename = "Template_Master_Armada.xlsx";
    } else if (selectedModule === "uoms") {
      headers = ["Code", "Name"];
      mockData = [
        ["Drum", "Drum Logistik"],
        ["Can", "Canister Kaleng"]
      ];
      filename = "Template_Master_UOM.xlsx";
    } else if (selectedModule === "transactions_in") {
      headers = ["PartNumber", "ItemName", "UOM", "Qty", "Supplier", "User", "Date", "Notes"];
      mockData = [
        ["PN-8472-A", "Hydraulic Valve Assembly", "Pcs", "25", "PT Astra Otoparts Tbk", "admin_budi", "2026-07-06", "Urgent assembly replenishment"],
        ["PN-8472-C", "Pneumatic Cylinder Blue", "Unit", "10", "CV Elektrika Perkasa", "admin_budi", "2026-07-06", "Safety stock buffer load"]
      ];
      filename = "Template_Transaksi_IN.xlsx";
    } else if (selectedModule === "transactions_out") {
      headers = ["PartNumber", "ItemName", "UOM", "Qty", "PlateNumber", "KMUnit", "User", "Date", "Notes"];
      mockData = [
        ["PN-8472-A", "Hydraulic Valve Assembly", "Pcs", "5", "B 9042 CXS", "15400", "admin_budi", "2026-07-06", "Standard dispatch to assembly line"],
        ["PN-3391-B", "Sensor Proximity Inductive", "Pcs", "15", "B 1102 KLA", "8200", "admin_budi", "2026-07-06", "Periodic replenishment dispatch"]
      ];
      filename = "Template_Transaksi_OUT.xlsx";
    }

    // Use xlsx library to build a real Excel sheet
    const ws = XLSX.utils.aoa_to_sheet([headers, ...mockData]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TEMPLATE");
    XLSX.writeFile(wb, filename);
    triggerAlert("success", `Berhasil mengunduh template Excel untuk: ${selectedModule.toUpperCase()}`);
  };

  // Drag & drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === "xlsx" || ext === "xls" || ext === "csv") {
        setSelectedFile(file);
        parseExcelFile(file);
      } else {
        triggerAlert("error", "Hanya mendukung file format Excel (.xlsx, .xls) atau CSV (.csv).");
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === "xlsx" || ext === "xls" || ext === "csv") {
        setSelectedFile(file);
        parseExcelFile(file);
      } else {
        triggerAlert("error", "Hanya mendukung file format Excel (.xlsx, .xls) atau CSV (.csv).");
      }
    }
  };

  // Universal Excel & CSV Parser
  const parseExcelFile = (file: File) => {
    setLoading(true);
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary", cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert rows to raw JSON objects
        const rawRows = XLSX.utils.sheet_to_json<any>(worksheet, { header: 1 });
        
        if (rawRows.length < 2) {
          throw new Error("File Excel kosong atau tidak memiliki baris data.");
        }

        const headers = rawRows[0].map((h: any) => String(h).trim().toLowerCase());
        const dataRows = rawRows.slice(1);
        const parsedRows: ImportPreviewRow[] = [];

        dataRows.forEach((row: any, idx: number) => {
          // If the row is totally empty, skip
          if (!row || row.length === 0 || row.every((val: any) => val === undefined || val === null || String(val).trim() === "")) {
            return;
          }

          // Read column value by mapping header indices
          const getValueByHeader = (expectedHeaders: string[]): string => {
            const index = headers.findIndex((h: string) => expectedHeaders.includes(h));
            if (index !== -1 && row[index] !== undefined && row[index] !== null) {
              return String(row[index]).trim();
            }
            return "";
          };

          // Read date column specifically, preventing Excel serial date numbers
          const getDateValueByHeader = (expectedHeaders: string[]): string => {
            const index = headers.findIndex((h: string) => expectedHeaders.includes(h));
            if (index !== -1 && row[index] !== undefined && row[index] !== null) {
              const val = row[index];
              if (val instanceof Date) {
                const year = val.getFullYear();
                const month = String(val.getMonth() + 1).padStart(2, '0');
                const day = String(val.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
              }
              // Convert Excel serial number to YYYY-MM-DD
              if (typeof val === "number" && val > 30000 && val < 60000) {
                const date = new Date((val - 25569) * 86400 * 1000);
                const year = date.getUTCFullYear();
                const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                const day = String(date.getUTCDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
              }
              return String(val).trim();
            }
            return "";
          };

          let primaryKey = "";
          let field1 = "";
          let field2 = "";
          let field3 = "";
          let field4 = "";
          let field5 = "";
          let action: "ADD" | "UPDATE" | "SKIP" = "ADD";
          let message = "";
          let originalData: any = {};

          if (selectedModule === "items") {
            primaryKey = getValueByHeader(["partnumber", "sku", "sku code"]);
            field1 = getValueByHeader(["itemname", "nama barang", "nama", "description"]);
            field2 = getValueByHeader(["category", "kategori"]);
            field3 = getValueByHeader(["uom", "satuan"]);
            field4 = getValueByHeader(["minstock", "safety stock", "safety", "minimum"]);
            field5 = getValueByHeader(["currentqty", "stock", "stok", "kuantitas"]);

            if (!primaryKey) {
              action = "SKIP";
              message = "SKIP: SKU / Part Number tidak boleh kosong.";
            } else {
              const exists = existingItems.some(i => i.partNumber.toLowerCase() === primaryKey.toLowerCase());
              action = exists ? "UPDATE" : "ADD";
              message = exists ? "UPDATE: Barang sudah ada, detail akan diperbarui." : "ADD: SKU baru, akan ditambahkan ke Master Data.";
              originalData = {
                partNumber: primaryKey.toUpperCase(),
                itemName: field1 || primaryKey,
                category: field2 || "General",
                uom: field3 || "Pcs",
                minStock: Number(field4) || 10,
                currentQty: Number(field5) || 0
              };
            }

          } else if (selectedModule === "suppliers") {
            primaryKey = getValueByHeader(["name", "nama supplier", "nama", "supplier"]);
            field1 = getValueByHeader(["contact", "contact person", "kontak", "pic"]);
            field2 = getValueByHeader(["phone", "telepon", "no telp", "hp"]);
            field3 = getValueByHeader(["address", "alamat"]);

            if (!primaryKey) {
              action = "SKIP";
              message = "SKIP: Nama Supplier tidak boleh kosong.";
            } else {
              const exists = existingSuppliers.some(s => s.name.toLowerCase() === primaryKey.toLowerCase());
              action = exists ? "UPDATE" : "ADD";
              message = exists ? "UPDATE: Supplier sudah terdaftar, info kontak diperbarui." : "ADD: Supplier baru, akan didaftarkan.";
              
              // Get existing ID if updating
              const existingId = existingSuppliers.find(s => s.name.toLowerCase() === primaryKey.toLowerCase())?.id;
              originalData = {
                id: existingId || "",
                name: primaryKey,
                contact: field1 || "PIC",
                phone: field2 || "-",
                address: field3 || "-"
              };
            }

          } else if (selectedModule === "vehicles") {
            primaryKey = getValueByHeader(["platenumber", "plat nomor", "nopol", "plat"]);
            field1 = getValueByHeader(["driver", "supir", "nama supir"]);
            field2 = getValueByHeader(["type", "tipe", "tipe kendaraan"]);
            field3 = getValueByHeader(["status", "keadaan"]);
            const fChassis = getValueByHeader(["chassisnumber", "no rangka", "rangka"]);
            const fEngine = getValueByHeader(["enginenumber", "no mesin", "mesin"]);
            const fYear = getValueByHeader(["year", "tahun", "tahun pembuatan"]);

            if (!primaryKey) {
              action = "SKIP";
              message = "SKIP: Plat Nomor tidak boleh kosong.";
            } else {
              const exists = existingVehicles.some(v => v.plateNumber.toLowerCase() === primaryKey.toLowerCase());
              action = exists ? "UPDATE" : "ADD";
              message = exists ? "UPDATE: Armada sudah ada, status & data diperbarui." : "ADD: Armada baru, didaftarkan.";
              
              const existingId = existingVehicles.find(v => v.plateNumber.toLowerCase() === primaryKey.toLowerCase())?.id;
              originalData = {
                id: existingId || "",
                plateNumber: primaryKey.toUpperCase(),
                driver: field1 || "Driver",
                type: field2 || "Wingbox Truck",
                status: (field3 || "Available") as any,
                chassisNumber: fChassis || "-",
                engineNumber: fEngine || "-",
                year: parseInt(fYear) || new Date().getFullYear()
              };
            }

          } else if (selectedModule === "uoms") {
            primaryKey = getValueByHeader(["code", "kode", "kode satuan"]);
            field1 = getValueByHeader(["name", "nama satuan", "keterangan"]);

            if (!primaryKey) {
              action = "SKIP";
              message = "SKIP: Kode UOM tidak boleh kosong.";
            } else {
              const exists = existingUoms.some(u => u.code.toLowerCase() === primaryKey.toLowerCase());
              action = exists ? "UPDATE" : "ADD";
              message = exists ? "UPDATE: Satuan UOM sudah ada, nama deskripsi diperbarui." : "ADD: UOM baru, didaftarkan.";
              
              const existingId = existingUoms.find(u => u.code.toLowerCase() === primaryKey.toLowerCase())?.id;
              originalData = {
                id: existingId || "",
                code: primaryKey,
                name: field1 || `${primaryKey} Unit`
              };
            }
          } else if (selectedModule === "transactions_in") {
            primaryKey = getValueByHeader(["partnumber", "sku", "sku code"]);
            field1 = getValueByHeader(["qty", "quantity", "jumlah", "kuantitas"]);
            field2 = getValueByHeader(["supplier", "vendor", "nama supplier"]);
            field3 = getValueByHeader(["user", "operator", "petugas"]);
            field4 = getDateValueByHeader(["date", "tanggal"]);
            field5 = getValueByHeader(["notes", "catatan", "keterangan"]);
            const parsedItemName = getValueByHeader(["itemname", "nama barang", "nama", "description"]);
            const parsedUom = getValueByHeader(["uom", "satuan"]);
 
            if (!primaryKey || !field1) {
              action = "SKIP";
              message = "SKIP: Part Number & Qty tidak boleh kosong.";
            } else {
              action = "ADD";
              message = "ADD: Transaksi IN akan dicatatkan, stok akan bertambah.";
              originalData = {
                type: "IN",
                partNumber: primaryKey.toUpperCase(),
                qty: Number(field1) || 1,
                supplier: field2 || undefined,
                user: field3 || "admin_budi",
                date: field4 || new Date().toISOString().split('T')[0],
                notes: field5 || "",
                itemName: parsedItemName || undefined,
                uom: parsedUom || undefined
              };
            }
          } else if (selectedModule === "transactions_out") {
            primaryKey = getValueByHeader(["partnumber", "sku", "sku code"]);
            field1 = getValueByHeader(["qty", "quantity", "jumlah", "kuantitas"]);
            field2 = getValueByHeader(["platenumber", "plat nomor", "nopol", "plat"]);
            field3 = getValueByHeader(["kmunit", "kilometer", "km"]);
            field4 = getValueByHeader(["user", "operator", "petugas"]);
            field5 = getDateValueByHeader(["date", "tanggal"]);
            let fieldNotes = getValueByHeader(["notes", "catatan", "keterangan"]);
            const parsedItemName = getValueByHeader(["itemname", "nama barang", "nama", "description"]);
            const parsedUom = getValueByHeader(["uom", "satuan"]);
 
            if (!primaryKey || !field1) {
              action = "SKIP";
              message = "SKIP: Part Number & Qty tidak boleh kosong.";
            } else {
              action = "ADD";
              message = "ADD: Transaksi OUT akan dicatatkan, stok akan berkurang.";
              originalData = {
                type: "OUT",
                partNumber: primaryKey.toUpperCase(),
                qty: Number(field1) || 1,
                nopol: field2 || undefined,
                kmUnit: field3 ? Number(field3) : undefined,
                user: field4 || "admin_budi",
                date: field5 || new Date().toISOString().split('T')[0],
                notes: fieldNotes || "",
                itemName: parsedItemName || undefined,
                uom: parsedUom || undefined
              };
            }
          }

          parsedRows.push({
            rowId: idx + 1,
            primaryKey,
            field1,
            field2,
            field3,
            field4,
            field5,
            action,
            message,
            originalData
          });
        });

        setPreviewRows(parsedRows);
        triggerAlert("success", `File ${file.name} berhasil diproses. Mengidentifikasi ${parsedRows.length} baris.`);
      } catch (err: any) {
        triggerAlert("error", `Format file Excel rusak atau kolom tidak terdeteksi: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    reader.readAsBinaryString(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setPreviewRows([]);
  };

  // Commit dynamic parsed records to the backend database
  const handleCommitData = async () => {
    const validRows = previewRows.filter(row => row.action !== "SKIP" && row.primaryKey);
    if (validRows.length === 0) {
      triggerAlert("error", "Tidak ada baris data valid yang siap disinkronisasikan.");
      return;
    }

    setLoading(true);
    let successCount = 0;

    try {
      for (const row of validRows) {
        const url = `/api/${selectedModule}`;
        
        if (selectedModule === "transactions_in" || selectedModule === "transactions_out") {
          // POST Request to transaction register
          const res = await fetch("/api/transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(row.originalData)
          });
          if (res.ok) successCount++;
        } else if (row.action === "ADD") {
          // POST Request to create
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(row.originalData)
          });
          if (res.ok) successCount++;
        } else if (row.action === "UPDATE") {
          // PUT Request to update
          const updateUrl = selectedModule === "items" 
            ? `${url}/${encodeURIComponent(row.primaryKey)}` 
            : `${url}/${encodeURIComponent(row.originalData.id)}`;

          const res = await fetch(updateUrl, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(row.originalData)
          });
          if (res.ok) successCount++;
        }
      }

      triggerAlert("success", `Sinkronisasi batch selesai! ${successCount} data master berhasil dipasang.`);
      setPreviewRows([]);
      setSelectedFile(null);
      loadMasterData();
      onRefreshAll();
    } catch (err: any) {
      triggerAlert("error", `Gagal memproses sinkronisasi: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Stats for preview
  const addCount = previewRows.filter(r => r.action === "ADD").length;
  const updateCount = previewRows.filter(r => r.action === "UPDATE").length;
  const skipCount = previewRows.filter(r => r.action === "SKIP").length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">Excel Import Wizard</h1>
          <p className="text-sm text-on-surface-variant mt-1">Sinkronisasikan katalog pergudangan secara batch menggunakan template Excel untuk tiap Opsi Modul.</p>
        </div>
        <button 
          onClick={handleDownloadTemplate}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 border border-primary rounded-lg text-primary hover:bg-surface transition-colors font-sans text-xs font-bold cursor-pointer shadow-xs bg-white"
        >
          <Download className="w-4 h-4" />
          <span>Download Excel Template</span>
        </button>
      </div>

      {/* Alert element */}
      {alert && (
        <div className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold animate-fade-in shadow-xs ${
          alert.type === "success" ? "bg-green-50 border border-green-200 text-green-800" : "bg-red-50 border border-red-200 text-error"
        }`}>
          <span>{alert.message}</span>
          <button onClick={() => setAlert(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Selector layout for module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Option Selection & Info */}
        <div className="lg:col-span-4 bg-white border border-outline-variant rounded-2xl shadow-sm p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              <span>Opsi Modul Impor</span>
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Silakan pilih modul target yang ingin Anda impor datanya secara batch. Format template Excel akan menyesuaikan pilihan Anda.
            </p>

            <div className="space-y-2">
              <button
                onClick={() => handleModuleChange("items")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "items" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <Package2 className="w-4 h-4" />
                  <span>1. Master Barang (Items)</span>
                </span>
                <span className="text-[10px] font-mono text-outline">{existingItems.length} SKUs</span>
              </button>

              <button
                onClick={() => handleModuleChange("suppliers")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "suppliers" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <Building className="w-4 h-4" />
                  <span>2. Master Supplier</span>
                </span>
                <span className="text-[10px] font-mono text-outline">{existingSuppliers.length} Sup</span>
              </button>

              <button
                onClick={() => handleModuleChange("vehicles")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "vehicles" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <Truck className="w-4 h-4" />
                  <span>3. Master Armada (Vehicles)</span>
                </span>
                <span className="text-[10px] font-mono text-outline">{existingVehicles.length} Arm</span>
              </button>

              <button
                onClick={() => handleModuleChange("uoms")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "uoms" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <Layers className="w-4 h-4" />
                  <span>4. Satuan Ukur (UOM)</span>
                </span>
                <span className="text-[10px] font-mono text-outline">{existingUoms.length} UOMs</span>
              </button>

              <button
                onClick={() => handleModuleChange("transactions_in")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "transactions_in" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <FileCheck className="w-4 h-4 text-green-600" />
                  <span>5. Transaksi Masuk (IN)</span>
                </span>
                <span className="text-[10px] font-mono text-outline">Import IN</span>
              </button>

              <button
                onClick={() => handleModuleChange("transactions_out")}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  selectedModule === "transactions_out" 
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs" 
                    : "border-outline-variant hover:border-primary text-on-surface bg-white"
                }`}
              >
                <span className="flex items-center gap-2 text-xs">
                  <FileCheck className="w-4 h-4 text-blue-600" />
                  <span>6. Transaksi Keluar (OUT)</span>
                </span>
                <span className="text-[10px] font-mono text-outline">Import OUT</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 border border-outline-variant/50 p-4 rounded-xl text-[10px] text-on-surface-variant font-medium leading-relaxed">
            💡 <strong>Sistem Validasi Pintar:</strong> Setiap baris yang diunggah akan dianalisis terhadap data master yang sudah ada di pergudangan untuk mencocokkan status <strong>ADD</strong> atau <strong>UPDATE</strong> secara otomatis.
          </div>
        </div>

        {/* Right Side: File Drag-and-Drop Area */}
        <div className="lg:col-span-8 bg-white border border-outline-variant rounded-2xl shadow-sm p-6 flex flex-col justify-between min-h-[300px]">
          <div className="space-y-4">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              <span>Unggah Spreadsheet Excel / CSV</span>
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Silakan unduh template Excel terlebih dahulu, lengkapi baris data, lalu seret & lepas file Anda ke sini. Mendukung ekstensi berkas <code>.xlsx</code>, <code>.xls</code>, atau <code>.csv</code>.
            </p>

            <div 
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-3 transition-all ${
                dragActive 
                  ? "border-primary bg-primary/5" 
                  : selectedFile 
                    ? "border-green-500 bg-green-50/20" 
                    : "border-outline-variant hover:border-primary bg-slate-50/50"
              }`}
            >
              {selectedFile ? (
                <FileCheck className="w-14 h-14 text-green-600 animate-bounce" />
              ) : (
                <FileSpreadsheet className="w-14 h-14 text-outline" />
              )}
              
              <div>
                <p className="text-xs font-bold text-on-surface">
                  {selectedFile ? selectedFile.name : `Seret File Impor ${selectedModule.toUpperCase()} ke Sini`}
                </p>
                <p className="text-[10px] text-outline mt-1 font-medium">
                  {selectedFile ? `Ukuran File: ${(selectedFile.size / 1024).toFixed(2)} KB` : "atau klik tombol di bawah untuk memilih berkas secara manual"}
                </p>
              </div>

              {!selectedFile && (
                <label className="px-4 py-2 bg-white border border-outline text-on-surface font-bold text-xs rounded-lg cursor-pointer hover:bg-slate-50 transition-colors shadow-xs">
                  <span>Pilih Berkas</span>
                  <input 
                    type="file" 
                    accept=".xlsx,.xls,.csv"
                    className="hidden" 
                    onChange={handleFileSelect} 
                  />
                </label>
              )}
            </div>
          </div>

          {selectedFile && (
            <div className="pt-4 flex gap-2">
              <button 
                onClick={handleClearFile}
                className="flex-1 py-2.5 border border-error text-error font-bold text-xs rounded-lg hover:bg-red-50/40 transition-colors flex items-center justify-center gap-1.5 cursor-pointer bg-white"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus & Reset File</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Parsed spreadsheet preview comparison layout */}
      {previewRows.length > 0 && (
        <div className="bg-white border border-outline-variant rounded-2xl shadow-sm overflow-hidden mt-6 animate-scale-up">
          <div className="p-5 border-b border-outline-variant flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-surface-bright">
            <div>
              <h2 className="font-display text-sm font-bold text-on-surface">Review Data Impor ({selectedModule.toUpperCase()})</h2>
              <p className="text-[10px] text-outline font-semibold mt-0.5">Analisis pencocokan status: <span className="text-green-700 font-bold">{addCount} Baru (ADD)</span>, <span className="text-blue-700 font-bold">{updateCount} Update (UPDATE)</span>, <span className="text-amber-700 font-bold">{skipCount} Lewati (SKIP)</span>.</p>
            </div>
            
            <button 
              onClick={handleCommitData}
              disabled={loading}
              className="w-full sm:w-auto px-5 py-2.5 bg-green-600 text-white font-bold text-xs rounded-lg hover:bg-green-700 transition-colors shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Commit & Sinkronisasikan Data</span>
            </button>
          </div>

          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  <th className="px-5 py-3 text-center w-12">Baris</th>
                  <th className="px-5 py-3">ID / Primary Key</th>
                  {selectedModule === "items" && (
                    <>
                      <th className="px-5 py-3">Nama Barang</th>
                      <th className="px-5 py-3">Kategori</th>
                      <th className="px-5 py-3">UOM</th>
                      <th className="px-5 py-3 text-right">Min Stock</th>
                      <th className="px-5 py-3 text-right">Stok Fisik</th>
                    </>
                  )}
                  {selectedModule === "suppliers" && (
                    <>
                      <th className="px-5 py-3">Contact Person</th>
                      <th className="px-5 py-3">No Telepon</th>
                      <th className="px-5 py-3">Alamat</th>
                    </>
                  )}
                  {selectedModule === "vehicles" && (
                    <>
                      <th className="px-5 py-3">Driver</th>
                      <th className="px-5 py-3">Tipe Armada</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">No Rangka</th>
                      <th className="px-5 py-3">No Mesin</th>
                      <th className="px-5 py-3 text-center">Tahun</th>
                    </>
                  )}
                  {selectedModule === "uoms" && (
                    <>
                      <th className="px-5 py-3">Nama Satuan</th>
                    </>
                  )}
                  {selectedModule === "transactions_in" && (
                    <>
                      <th className="px-5 py-3">Nama Barang</th>
                      <th className="px-5 py-3 text-center">UOM</th>
                      <th className="px-5 py-3 text-right">Qty IN</th>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Operator</th>
                      <th className="px-5 py-3 font-mono text-[11px]">Tanggal</th>
                      <th className="px-5 py-3">Catatan</th>
                    </>
                  )}
                  {selectedModule === "transactions_out" && (
                    <>
                      <th className="px-5 py-3">Nama Barang</th>
                      <th className="px-5 py-3 text-center">UOM</th>
                      <th className="px-5 py-3 text-right">Qty OUT</th>
                      <th className="px-5 py-3">Plat Nomor (Nopol)</th>
                      <th className="px-5 py-3 text-right">KM Unit</th>
                      <th className="px-5 py-3">Operator</th>
                      <th className="px-5 py-3 font-mono text-[11px]">Tanggal</th>
                      <th className="px-5 py-3">Catatan</th>
                    </>
                  )}
                  <th className="px-5 py-3 text-center">Status Aksi</th>
                  <th className="px-5 py-3">Keterangan Analis</th>
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {previewRows.map((row) => (
                  <tr key={row.rowId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3 text-center text-outline font-mono font-semibold">{row.rowId}</td>
                    <td className="px-5 py-3 font-mono font-bold text-primary select-all">
                      {row.primaryKey || <span className="text-red-500 italic font-sans font-semibold">KOSONG</span>}
                    </td>
                    
                    {selectedModule === "items" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface">{row.field1 || "-"}</td>
                        <td className="px-5 py-3 font-semibold text-on-surface-variant">{row.field2 || "-"}</td>
                        <td className="px-5 py-3 text-outline font-mono font-bold">{row.field3 || "-"}</td>
                        <td className="px-5 py-3 text-right font-mono text-outline">{row.field4 || "0"}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-primary">{row.field5 || "0"}</td>
                      </>
                    )}

                    {selectedModule === "suppliers" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface">{row.field1 || "-"}</td>
                        <td className="px-5 py-3 text-on-surface-variant font-mono font-bold">{row.field2 || "-"}</td>
                        <td className="px-5 py-3 text-outline truncate max-w-[200px]" title={row.field3}>{row.field3 || "-"}</td>
                      </>
                    )}

                    {selectedModule === "vehicles" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface">{row.field1 || "-"}</td>
                        <td className="px-5 py-3 text-on-surface-variant font-semibold">{row.field2 || "-"}</td>
                        <td className="px-5 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-bold ${
                            row.field3 === 'Available' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {row.field3 || "Available"}
                          </span>
                        </td>
                      </>
                    )}

                    {selectedModule === "uoms" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface">{row.field1 || "-"}</td>
                      </>
                    )}

                    {selectedModule === "transactions_in" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface truncate max-w-[120px]">{row.originalData.itemName || <span className="text-outline italic">No Change</span>}</td>
                        <td className="px-5 py-3 text-center font-mono font-bold text-outline">{row.originalData.uom || <span className="text-outline italic">No Change</span>}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-green-700">+{row.field1}</td>
                        <td className="px-5 py-3 font-semibold text-green-800">{row.field2 || "-"}</td>
                        <td className="px-5 py-3 font-semibold text-on-surface-variant">{row.field3 || "-"}</td>
                        <td className="px-5 py-3 font-mono text-outline">{row.field4 || "-"}</td>
                        <td className="px-5 py-3 text-outline truncate max-w-[200px]" title={row.field5}>{row.field5 || "-"}</td>
                      </>
                    )}
 
                    {selectedModule === "transactions_out" && (
                      <>
                        <td className="px-5 py-3 font-semibold text-on-surface truncate max-w-[120px]">{row.originalData.itemName || <span className="text-outline italic">No Change</span>}</td>
                        <td className="px-5 py-3 text-center font-mono font-bold text-outline">{row.originalData.uom || <span className="text-outline italic">No Change</span>}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-red-600">-{row.field1}</td>
                        <td className="px-5 py-3 font-mono font-bold text-blue-800">{row.field2 || "-"}</td>
                        <td className="px-5 py-3 text-right font-mono text-on-surface-variant">{row.field3 || "-"}</td>
                        <td className="px-5 py-3 font-semibold text-on-surface-variant">{row.field4 || "-"}</td>
                        <td className="px-5 py-3 font-mono text-outline">{row.field5 || "-"}</td>
                        <td className="px-5 py-3 text-outline truncate max-w-[180px]" title={row.field5}>{row.originalData.notes || "-"}</td>
                      </>
                    )}

                    <td className="px-5 py-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase ${
                        row.action === "ADD" 
                          ? "bg-green-100 text-green-800" 
                          : row.action === "UPDATE"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                      }`}>
                        {row.action}
                      </span>
                    </td>
                    <td className={`px-5 py-3 font-semibold ${
                      row.action === "SKIP" ? "text-error" : "text-outline"
                    }`}>
                      {row.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
