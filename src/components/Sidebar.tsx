import { 
  LayoutDashboard, 
  Database, 
  ArrowLeftRight, 
  Package, 
  Upload, 
  BrainCircuit, 
  Settings, 
  LogOut,
  Layers,
  X
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export default function Sidebar({ activeTab, setActiveTab, onLogout, isOpen, setIsOpen }: SidebarProps) {
  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "master-data", label: "Master Data", icon: Database },
    { id: "transaksi", label: "Transaksi", icon: ArrowLeftRight },
    { id: "stok", label: "Stock Card", icon: Package },
    { id: "import", label: "Import", icon: Upload },
    { id: "ai-stok", label: "AI Stok", icon: BrainCircuit },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <>
      {/* Mobile Overlay backdrop */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-black/40 z-40 lg:hidden transition-opacity duration-300"
        />
      )}

      <aside className={`fixed left-0 top-0 h-full w-[260px] bg-white text-on-surface shadow-lg lg:shadow-md z-50 flex flex-col py-6 border-r border-outline-variant transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}>
        {/* Brand Header */}
        <div className="px-6 mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-on-primary">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-primary tracking-tight leading-tight">WMSystem Inventory</h2>
              <p className="font-mono text-[9px] uppercase tracking-wider text-outline font-semibold">Warehouse Admin</p>
            </div>
          </div>
          
          {/* Close button for mobile */}
          <button 
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg border border-outline-variant lg:hidden text-outline hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false); // Close sidebar on mobile item tap
                }}
                className={`w-[calc(100%-16px)] flex items-center gap-3 px-4 py-3 mx-2 transition-all duration-200 rounded-xl font-bold text-xs text-left cursor-pointer ${
                  isActive
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-primary hover:bg-slate-50"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "text-on-primary" : "text-on-surface-variant"}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Logout Action */}
        <div className="px-6 mt-auto border-t border-outline-variant/50 pt-4 flex flex-col gap-4">
          <button
            onClick={onLogout}
            className="flex items-center gap-3 text-on-surface-variant hover:text-error transition-colors duration-200 py-2 w-full text-left font-bold text-xs cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>

          {/* App Info Footer */}
          <div className="border-t border-outline-variant/30 pt-3 text-center">
            <p className="font-sans text-[11px] font-bold text-on-surface">WMSystem Inventory</p>
            <p className="font-mono text-[9px] text-outline font-bold">v1.0.0</p>
            <p className="font-sans text-[9px] text-primary font-semibold mt-0.5">by Firda Maulana</p>
          </div>
        </div>
      </aside>
    </>
  );
}
