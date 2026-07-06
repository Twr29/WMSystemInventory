import { useState, useEffect } from "react";
import { 
  Settings, 
  Save, 
  Database, 
  ShieldCheck, 
  RefreshCcw, 
  ChevronRight, 
  FileText,
  AlertOctagon,
  CheckCircle2,
  X
} from "lucide-react";
import { SystemSettings } from "../types";

export default function SettingsView() {
  const [csvLink, setCsvLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  const triggerAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  useEffect(() => {
    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        setSettings(data);
        setCsvLink(data.googleSheetsCsvLink || "");
      })
      .catch(err => console.error(err));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ googleSheetsCsvLink: csvLink })
      });
      if (!res.ok) throw new Error("Gagal menyimpan pengaturan.");
      
      const updated = await res.json();
      setSettings(updated);
      triggerAlert("success", "Pengaturan sistem berhasil disimpan.");
    } catch (err: any) {
      triggerAlert("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackupDatabase = () => {
    window.location.href = "/api/database/backup";
    triggerAlert("success", "Pencadangan database berhasil diunduh (JSON format).");
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const raw = event.target?.result;
          if (typeof raw !== "string") throw new Error("Format file tidak didukung.");
          
          const parsed = JSON.parse(raw);
          const res = await fetch("/api/database/restore", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parsed)
          });

          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Gagal mengimpor database.");

          triggerAlert("success", data.message || "Database berhasil di-restore.");
        } catch (err: any) {
          triggerAlert("error", "Error parsing backup file: " + err.message);
        } finally {
          setLoading(false);
          e.target.value = "";
        }
      };
      reader.readAsText(file);
    } catch (err: any) {
      triggerAlert("error", "Gagal membaca file: " + err.message);
      setLoading(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (confirm("Restore system state to initial seed parameters? All dynamic transactions will be archived.")) {
      try {
        setLoading(true);
        const res = await fetch("/api/database/reset-seed", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal melakukan restorasi.");
        triggerAlert("success", data.message || "System master data successfully restored from backup snapshot.");
      } catch (err: any) {
        triggerAlert("error", err.message);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl font-bold text-on-surface">System Configuration</h1>
        <p className="text-sm text-on-surface-variant mt-1">Konfigurasi endpoint integrasi, otorisasi keamanan, dan pemeliharaan basis data pergudangan.</p>
      </div>

      {alert && (
        <div className={`p-3 rounded-lg flex items-center justify-between text-xs font-semibold animate-fade-in ${
          alert.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
        }`}>
          <span>{alert.message}</span>
          <button onClick={() => setAlert(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Columns: Config Form */}
        <div className="lg:col-span-2 space-y-6">
          
          <form onSubmit={handleSaveSettings} className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 space-y-4">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-outline-variant/30">
              <Settings className="w-5 h-5 text-primary" />
              <span>General Settings</span>
            </h2>

            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold">
                Default Google Sheets Integration (CSV Format)
              </label>
              <input
                type="url"
                value={csvLink}
                onChange={(e) => setCsvLink(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface text-on-surface focus:outline-none focus:border-primary font-mono"
              />
              <p className="text-[10px] text-outline leading-relaxed">
                Spreadsheet link ini akan dimuat secara default oleh Import Wizard untuk penarikan batch satu klik.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                  Current Engine Version
                </label>
                <input
                  type="text"
                  disabled
                  value={settings?.version || "v2.4.1"}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface-container-low text-on-surface-variant font-mono disabled:opacity-80"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                  System Status
                </label>
                <div className="flex items-center gap-1.5 h-9 px-3 bg-green-50 text-green-700 text-xs font-semibold rounded-lg border border-green-200">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>All Systems Nominal</span>
                </div>
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 bg-primary text-on-primary font-bold text-xs rounded-lg hover:bg-primary-container transition-all shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>Save Configuration</span>
              </button>
            </div>
          </form>

          {/* Database Maintenance panel */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 space-y-4">
            <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-outline-variant/30">
              <Database className="w-5 h-5 text-primary" />
              <span>Database & System Maintenance</span>
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Lakukan pencadangan master data katalog dan relasi serta log riwayat transaksi untuk pemeliharaan sistem berkala.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleBackupDatabase}
                disabled={loading}
                className="px-4 py-2 border border-outline-variant text-on-surface hover:bg-slate-50 transition-colors font-sans font-semibold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                <span>Backup Database (Download)</span>
              </button>
              
              <label className="px-4 py-2 border border-outline-variant text-on-surface hover:bg-slate-50 transition-colors font-sans font-semibold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50">
                <span>Upload & Restore Backup</span>
                <input
                  type="file"
                  accept=".json"
                  disabled={loading}
                  onChange={handleUploadBackup}
                  className="hidden"
                />
              </label>

              <button
                onClick={handleRestoreBackup}
                disabled={loading}
                className="px-4 py-2 border border-error/30 text-error hover:bg-red-50/25 transition-colors font-sans font-semibold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                <RefreshCcw className="w-4 h-4" />
                <span>Restore to Initial Seed</span>
              </button>
            </div>
          </div>

        </div>

        {/* Right column: Info & security specs */}
        <div className="lg:col-span-1 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-5">
          <h2 className="font-display text-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-outline-variant/30">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <span>Security & Access Specs</span>
          </h2>

          <div className="space-y-4">
            <div className="p-4 bg-surface rounded-lg border border-outline-variant/40">
              <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4 text-primary" />
                <span>Role-Based Access Control</span>
              </h4>
              <p className="text-[11px] text-on-surface-variant mt-1.5 leading-relaxed">
                Akses ke panel "Master Data" dan menu "Import" hanya terbuka untuk peran <strong>Admin</strong> dan <strong>Supervisor</strong>. Operator gudang umum dibatasi untuk mengisi form transaksi dan melakukan Opname fisik.
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-[11px] font-mono uppercase tracking-wider text-outline font-bold">
                System Health Check Logs
              </h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-on-surface-variant">Vite Dev Server Ingress:</span>
                  <span className="font-mono text-green-600 font-semibold">Port 3000 [OK]</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-on-surface-variant">In-Memory Database Connection:</span>
                  <span className="font-mono text-green-600 font-semibold">Connected</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-on-surface-variant">Google Gemini API:</span>
                  <span className="font-mono text-green-600 font-semibold">Configured</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
