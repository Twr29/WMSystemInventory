import { useState, useEffect } from "react";
import { 
  Plus, 
  Search, 
  Printer, 
  Download, 
  Edit, 
  Trash2, 
  X, 
  Tags,
  MapPin,
  Truck,
  Scale,
  Users,
  ShieldAlert,
  CheckSquare,
  Square,
  AlertTriangle,
  FileSpreadsheet
} from "lucide-react";
import { Item, Supplier, Vehicle, UOM, User } from "../types";
import * as XLSX from "xlsx";

interface MasterDataViewProps {
  searchQuery: string;
  user: { id: string; username: string; name: string; role: string; email: string } | null;
}

export default function MasterDataView({ searchQuery, user }: MasterDataViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<"item" | "supplier" | "vehicle" | "uom" | "user">("item");
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  // Selection states for bulk delete
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filter state
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [localSearch, setLocalSearch] = useState("");

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"add" | "edit">("add");
  const [editId, setEditId] = useState<string | null>(null);

  // Warning Popup state
  const [deleteWarning, setDeleteWarning] = useState<{
    type: "single" | "bulk";
    ids: string[];
    labels: string[];
  } | null>(null);

  // Form states for all subtabs
  const [itemForm, setItemForm] = useState({
    partNumber: "",
    itemName: "",
    category: "Electronics",
    uom: "Pcs",
    minStock: 10,
    currentQty: 0
  });

  const [supplierForm, setSupplierForm] = useState({
    name: "",
    contact: "",
    phone: "",
    address: ""
  });

  const [vehicleForm, setVehicleForm] = useState({
    plateNumber: "",
    driver: "",
    type: "Wingbox Truck",
    status: "Available" as "Available" | "In-Use" | "Maintenance",
    chassisNumber: "",
    engineNumber: "",
    year: new Date().getFullYear()
  });

  const [uomForm, setUomForm] = useState({
    code: "",
    name: ""
  });

  const [userForm, setUserForm] = useState({
    username: "",
    name: "",
    role: "Operator" as "Admin" | "Supervisor" | "Operator",
    email: ""
  });

  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isAdmin = user?.role === "Admin";

  // Fetch all tables
  const fetchData = async () => {
    try {
      setLoading(true);
      const [resItems, resSuppliers, resVehicles, resUoms, resUsers] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/suppliers"),
        fetch("/api/vehicles"),
        fetch("/api/uoms"),
        fetch("/api/users")
      ]);

      setItems(await resItems.json());
      setSuppliers(await resSuppliers.json());
      setVehicles(await resVehicles.json());
      setUoms(await resUoms.json());
      setUsers(await resUsers.json());
    } catch (err) {
      console.error("Error loading master data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    setSelectedIds([]); // reset selection on tab change
  }, [activeSubTab]);

  const triggerAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  // Checkbox state calculations
  const finalSearch = (localSearch || searchQuery).toLowerCase();

  const getFilteredDataList = () => {
    switch (activeSubTab) {
      case "item":
        return items.filter(item => {
          const matchSearch = item.partNumber.toLowerCase().includes(finalSearch) || 
                              item.itemName.toLowerCase().includes(finalSearch) || 
                              item.category.toLowerCase().includes(finalSearch);
          const matchCategory = categoryFilter === "All Categories" || item.category === categoryFilter;
          return matchSearch && matchCategory;
        });
      case "supplier":
        return suppliers.filter(sup => 
          sup.name.toLowerCase().includes(finalSearch) ||
          sup.contact.toLowerCase().includes(finalSearch) ||
          sup.address.toLowerCase().includes(finalSearch)
        );
      case "vehicle":
        return vehicles.filter(veh => 
          veh.plateNumber.toLowerCase().includes(finalSearch) ||
          veh.driver.toLowerCase().includes(finalSearch) ||
          veh.type.toLowerCase().includes(finalSearch)
        );
      case "uom":
        return uoms.filter(u => 
          u.code.toLowerCase().includes(finalSearch) ||
          u.name.toLowerCase().includes(finalSearch)
        );
      case "user":
        return users.filter(usr => 
          usr.username.toLowerCase().includes(finalSearch) ||
          usr.name.toLowerCase().includes(finalSearch) ||
          usr.email.toLowerCase().includes(finalSearch) ||
          usr.role.toLowerCase().includes(finalSearch)
        );
    }
  };

  const visibleList = getFilteredDataList();

  const handleSelectAll = () => {
    const listIds = visibleList.map(x => (activeSubTab === "item" ? (x as any).partNumber : x.id));
    const allSelected = listIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(selectedIds.filter(id => !listIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedIds, ...listIds]));
      setSelectedIds(merged);
    }
  };

  const handleSelectRow = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(x => x !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  // Add & Edit Actions Click
  const handleAddClick = () => {
    if (!isAdmin) {
      triggerAlert("error", "Akses Ditolak: Hanya Admin yang dapat menambah master data.");
      return;
    }
    setModalType("add");
    setEditId(null);
    
    // Reset forms
    setItemForm({ partNumber: "", itemName: "", category: "Electronics", uom: "Pcs", minStock: 10, currentQty: 0 });
    setSupplierForm({ name: "", contact: "", phone: "", address: "" });
    setVehicleForm({ plateNumber: "", driver: "", type: "Wingbox Truck", status: "Available", chassisNumber: "", engineNumber: "", year: new Date().getFullYear() });
    setUomForm({ code: "", name: "" });
    setUserForm({ username: "", name: "", role: "Operator", email: "" });

    setIsModalOpen(true);
  };

  const handleEditClick = (record: any) => {
    if (!isAdmin) {
      triggerAlert("error", "Akses Ditolak: Hanya Admin yang dapat mengedit master data.");
      return;
    }
    setModalType("edit");
    
    if (activeSubTab === "item") {
      setEditId(record.partNumber);
      setItemForm({
        partNumber: record.partNumber,
        itemName: record.itemName,
        category: record.category,
        uom: record.uom,
        minStock: record.minStock,
        currentQty: record.currentQty
      });
    } else if (activeSubTab === "supplier") {
      setEditId(record.id);
      setSupplierForm({
        name: record.name,
        contact: record.contact,
        phone: record.phone,
        address: record.address
      });
    } else if (activeSubTab === "vehicle") {
      setEditId(record.id);
      setVehicleForm({
        plateNumber: record.plateNumber,
        driver: record.driver,
        type: record.type,
        status: record.status,
        chassisNumber: record.chassisNumber || "",
        engineNumber: record.engineNumber || "",
        year: record.year || new Date().getFullYear()
      });
    } else if (activeSubTab === "uom") {
      setEditId(record.id);
      setUomForm({
        code: record.code,
        name: record.name
      });
    } else if (activeSubTab === "user") {
      setEditId(record.id);
      setUserForm({
        username: record.username,
        name: record.name,
        role: record.role,
        email: record.email
      });
    }
    setIsModalOpen(true);
  };

  // Form Submission Router
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    try {
      let url = "";
      let method = modalType === "add" ? "POST" : "PUT";
      let payload: any = {};

      if (activeSubTab === "item") {
        url = modalType === "add" ? "/api/items" : `/api/items/${itemForm.partNumber}`;
        payload = itemForm;
      } else if (activeSubTab === "supplier") {
        url = modalType === "add" ? "/api/suppliers" : `/api/suppliers/${editId}`;
        payload = supplierForm;
      } else if (activeSubTab === "vehicle") {
        url = modalType === "add" ? "/api/vehicles" : `/api/vehicles/${editId}`;
        payload = vehicleForm;
      } else if (activeSubTab === "uom") {
        url = modalType === "add" ? "/api/uoms" : `/api/uoms/${editId}`;
        payload = uomForm;
      } else if (activeSubTab === "user") {
        url = modalType === "add" ? "/api/users" : `/api/users/${editId}`;
        payload = userForm;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `Gagal menyimpan data ${activeSubTab}`);
      }

      triggerAlert("success", `Data ${activeSubTab} berhasil ${modalType === "add" ? "ditambahkan" : "diperbarui"}!`);
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      triggerAlert("error", err.message);
    }
  };

  // Single Delete Warning trigger
  const triggerDeleteSingle = (id: string, label: string) => {
    if (!isAdmin) {
      triggerAlert("error", "Akses Ditolak: Hanya Admin yang dapat menghapus master data.");
      return;
    }
    setDeleteWarning({
      type: "single",
      ids: [id],
      labels: [label]
    });
  };

  // Bulk Delete Warning trigger
  const triggerDeleteBulk = () => {
    if (!isAdmin) {
      triggerAlert("error", "Akses Ditolak: Hanya Admin yang dapat menghapus master data.");
      return;
    }
    if (selectedIds.length === 0) return;
    
    // Gather labels
    const labels: string[] = [];
    selectedIds.forEach(id => {
      let found: any = null;
      if (activeSubTab === "item") found = items.find(i => i.partNumber === id);
      else if (activeSubTab === "supplier") found = suppliers.find(s => s.id === id);
      else if (activeSubTab === "vehicle") found = vehicles.find(v => v.id === id);
      else if (activeSubTab === "uom") found = uoms.find(u => u.id === id);
      else if (activeSubTab === "user") found = users.find(u => u.id === id);
      
      if (found) {
        labels.push(activeSubTab === "item" ? found.partNumber : (found.name || found.plateNumber || found.code || found.username));
      }
    });

    setDeleteWarning({
      type: "bulk",
      ids: selectedIds,
      labels
    });
  };

  // Core Delete Execution
  const handleExecuteDelete = async () => {
    if (!deleteWarning || !isAdmin) return;

    try {
      const { type, ids } = deleteWarning;
      if (type === "single") {
        const id = ids[0];
        let url = "";
        if (activeSubTab === "item") url = `/api/items/${encodeURIComponent(id)}`;
        else if (activeSubTab === "supplier") url = `/api/suppliers/${id}`;
        else if (activeSubTab === "vehicle") url = `/api/vehicles/${id}`;
        else if (activeSubTab === "uom") url = `/api/uoms/${id}`;
        else if (activeSubTab === "user") url = `/api/users/${id}`;

        const res = await fetch(url, { method: "DELETE" });
        if (!res.ok) throw new Error("Gagal menghapus record.");
      } else {
        // Bulk delete endpoint
        const res = await fetch(`/api/${activeSubTab}s/bulk-delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(activeSubTab === "item" ? { partNumbers: ids } : { ids })
        });
        if (!res.ok) throw new Error("Gagal melakukan penghapusan massal.");
      }

      triggerAlert("success", `${deleteWarning.labels.length} data ${activeSubTab} berhasil dihapus.`);
      setSelectedIds([]);
      setDeleteWarning(null);
      fetchData();
    } catch (err: any) {
      triggerAlert("error", err.message);
    }
  };

  // Polish Print / Export
  const handleExportExcel = () => {
    let exportData: any[] = [];
    let filename = `Master_Data_${activeSubTab}_Report.xlsx`;

    if (activeSubTab === "item") {
      exportData = items.map(item => ({
        "Part Number / SKU": item.partNumber,
        "Nama Barang": item.itemName,
        "Kategori": item.category,
        "UOM": item.uom,
        "Min Safety Stock": item.minStock,
        "Stok Aktual": item.currentQty,
        "AI Min Limit": item.aiMinStock || item.minStock,
        "Status Keamanan": item.status
      }));
    } else if (activeSubTab === "supplier") {
      exportData = suppliers.map(s => ({
        "ID Supplier": s.id,
        "Nama Supplier": s.name,
        "Kontak Person": s.contact,
        "No Telepon": s.phone,
        "Alamat": s.address
      }));
    } else if (activeSubTab === "vehicle") {
      exportData = vehicles.map(v => ({
        "ID Unit": v.id,
        "No Plat": v.plateNumber,
        "Driver": v.driver,
        "Jenis Kendaraan": v.type,
        "Status": v.status,
        "No Rangka": v.chassisNumber || "-",
        "No Mesin": v.engineNumber || "-",
        "Tahun Pembuatan": v.year || "-"
      }));
    } else if (activeSubTab === "uom") {
      exportData = uoms.map(u => ({
        "ID Satuan": u.id,
        "Kode UOM": u.code,
        "Nama Satuan": u.name
      }));
    } else if (activeSubTab === "user") {
      exportData = users.map(u => ({
        "ID User": u.id,
        "Username": u.username,
        "Nama": u.name,
        "Email": u.email,
        "Role": u.role
      }));
    }

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, activeSubTab.toUpperCase());
    XLSX.writeFile(workbook, filename);
  };

  return (
    <div className="space-y-6">
      {/* Role Restriction Banner */}
      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-amber-900 shadow-sm animate-fade-in">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-xs">Sistem Otorisasi Terbatas (View-Only Mode)</p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              Anda masuk dengan hak akses <strong>{user?.role}</strong>. Sesuai prosedur keamanan, selain akun <strong>Admin</strong> dilarang melakukan operasi tambah, ubah, atau hapus pada database master data logistik.
            </p>
          </div>
        </div>
      )}

      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface mb-1">Master Data Directory</h1>
          <p className="text-sm text-on-surface-variant">Kelola katalog inventaris pusat, supplier, armada pengiriman, dan user di dalam gudang.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button 
            onClick={() => window.print()}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-surface-container-lowest border border-outline-variant text-primary rounded-lg font-sans text-xs font-semibold hover:bg-surface transition-colors shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print List</span>
          </button>
          <button 
            onClick={handleExportExcel}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-surface-container-lowest border border-outline-variant text-[#15803d] rounded-lg font-sans text-xs font-semibold hover:bg-surface transition-colors shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
          {isAdmin && (
            <button 
              onClick={handleAddClick}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-on-primary rounded-lg font-sans text-xs font-bold hover:bg-primary/95 transition-all shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah {activeSubTab.toUpperCase()} Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="border-b border-outline-variant/60 overflow-x-auto scrollbar-none">
        <nav className="flex gap-6 min-w-max pb-1">
          {[
            { id: "item", label: "Item Catalog", icon: Tags },
            { id: "supplier", label: "Suppliers", icon: MapPin },
            { id: "vehicle", label: "Vehicles", icon: Truck },
            { id: "uom", label: "UOM (Satuan)", icon: Scale },
            { id: "user", label: "Users Directory", icon: Users }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`pb-3 font-bold font-sans text-xs border-b-2 px-1 flex items-center gap-1.5 cursor-pointer transition-all ${
                activeSubTab === tab.id 
                  ? "border-primary text-primary" 
                  : "border-transparent text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Alert element */}
      {alert && (
        <div className={`p-3.5 rounded-xl flex items-center justify-between text-xs font-semibold animate-fade-in shadow-sm ${
          alert.type === "success" ? "bg-green-50 border border-green-200 text-green-800" : "bg-red-50 border border-red-200 text-error"
        }`}>
          <span>{alert.message}</span>
          <button onClick={() => setAlert(null)}><X className="w-4 h-4 cursor-pointer" /></button>
        </div>
      )}

      {/* Main Table Container */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant overflow-hidden flex flex-col">
        
        {/* Table Toolbar */}
        <div className="p-4 border-b border-outline-variant flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-surface-bright">
          <div className="flex flex-1 items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-outline w-4 h-4" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={`Search ${activeSubTab}s...`}
                className="w-full pl-9 pr-4 py-1.5 bg-surface border border-outline-variant rounded-lg focus:outline-none focus:border-primary text-xs"
              />
            </div>

            {activeSubTab === "item" && (
              <select 
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-surface-container-low border border-outline-variant px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer focus:outline-none"
              >
                <option value="All Categories">Semua Kategori</option>
                <option value="Electronics">Electronics</option>
                <option value="Hardware">Hardware</option>
                <option value="Mechanical">Mechanical</option>
                <option value="General">General</option>
              </select>
            )}
          </div>
          
          <div className="flex items-center justify-between sm:justify-end gap-4 text-xs font-semibold text-on-surface-variant">
            {selectedIds.length > 0 && isAdmin && (
              <button
                onClick={triggerDeleteBulk}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 rounded-lg cursor-pointer transition-all animate-scale-up"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Terpilih ({selectedIds.length})</span>
              </button>
            )}
            <span>Showing {visibleList.length} records</span>
          </div>
        </div>

        {/* Dynamic Table Body depending on subTab */}
        <div className="overflow-x-auto">
          {activeSubTab === "item" && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  {isAdmin && (
                    <th className="p-4 w-[50px] text-center">
                      <button onClick={handleSelectAll} className="text-primary hover:opacity-80">
                        {visibleList.every(x => selectedIds.includes((x as any).partNumber)) ? (
                          <CheckSquare className="w-4 h-4 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 mx-auto text-outline" />
                        )}
                      </button>
                    </th>
                  )}
                  <th className="p-4">SKU Part Number</th>
                  <th className="p-4">Deskripsi Barang</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">UOM</th>
                  <th className="p-4 text-right">Safety Min</th>
                  <th className="p-4 text-right">AI Min Limit</th>
                  <th className="p-4 text-right">Stok Aktual</th>
                  <th className="p-4 text-center">Status Keamanan</th>
                  {isAdmin && <th className="p-4 text-center w-[120px]">Actions</th>}
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {visibleList.length > 0 ? (
                  (visibleList as Item[]).map(item => {
                    const isChecked = selectedIds.includes(item.partNumber);
                    return (
                      <tr key={item.partNumber} className={`hover:bg-surface-container-low/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <button onClick={() => handleSelectRow(item.partNumber)} className="text-primary hover:opacity-80">
                              {isChecked ? <CheckSquare className="w-4 h-4 mx-auto" /> : <Square className="w-4 h-4 mx-auto text-outline" />}
                            </button>
                          </td>
                        )}
                        <td className="p-4 font-mono font-bold text-primary select-all">{item.partNumber}</td>
                        <td className="p-4 font-semibold">{item.itemName}</td>
                        <td className="p-4 text-on-surface-variant font-medium">{item.category}</td>
                        <td className="p-4 text-on-surface-variant font-mono">{item.uom}</td>
                        <td className="p-4 text-right font-mono font-semibold text-outline">{item.minStock}</td>
                        <td className="p-4 text-right font-mono font-bold text-amber-700">{item.aiMinStock || item.minStock}</td>
                        <td className="p-4 text-right font-mono font-bold text-primary">{item.currentQty}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                            item.status === 'KRITIS' 
                              ? 'bg-error-container text-on-error-container' 
                              : item.status === 'WARNING'
                                ? 'bg-[#fef3c7] text-[#b45309]'
                                : 'bg-green-100 text-green-800'
                          }`}>
                            {item.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-3 text-outline">
                              <button onClick={() => handleEditClick(item)} className="hover:text-primary transition-colors cursor-pointer"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => triggerDeleteSingle(item.partNumber, item.partNumber)} className="hover:text-error transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={isAdmin ? 10 : 8} className="p-8 text-center text-outline font-medium">Tidak ada item yang cocok dengan pencarian.</td></tr>
                )}
              </tbody>
            </table>
          )}

          {activeSubTab === "supplier" && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  {isAdmin && (
                    <th className="p-4 w-[50px] text-center">
                      <button onClick={handleSelectAll} className="text-primary hover:opacity-80">
                        {visibleList.every(x => selectedIds.includes((x as any).id)) ? (
                          <CheckSquare className="w-4 h-4 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 mx-auto text-outline" />
                        )}
                      </button>
                    </th>
                  )}
                  <th className="p-4">ID Supplier</th>
                  <th className="p-4">Nama Pemasok</th>
                  <th className="p-4">Contact Person</th>
                  <th className="p-4">No. Telepon</th>
                  <th className="p-4">Alamat Kantor</th>
                  {isAdmin && <th className="p-4 text-center w-[120px]">Actions</th>}
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {visibleList.length > 0 ? (
                  (visibleList as Supplier[]).map(sup => {
                    const isChecked = selectedIds.includes(sup.id);
                    return (
                      <tr key={sup.id} className={`hover:bg-surface-container-low/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <button onClick={() => handleSelectRow(sup.id)} className="text-primary hover:opacity-80">
                              {isChecked ? <CheckSquare className="w-4 h-4 mx-auto" /> : <Square className="w-4 h-4 mx-auto text-outline" />}
                            </button>
                          </td>
                        )}
                        <td className="p-4 font-mono text-outline font-semibold">{sup.id}</td>
                        <td className="p-4 font-bold text-primary">{sup.name}</td>
                        <td className="p-4 text-on-surface-variant font-medium">{sup.contact}</td>
                        <td className="p-4 font-mono text-on-surface-variant">{sup.phone}</td>
                        <td className="p-4 text-outline font-medium">{sup.address}</td>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-3 text-outline">
                              <button onClick={() => handleEditClick(sup)} className="hover:text-primary transition-colors cursor-pointer"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => triggerDeleteSingle(sup.id, sup.name)} className="hover:text-error transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={isAdmin ? 7 : 5} className="p-8 text-center text-outline font-medium">Tidak ada supplier yang ditemukan.</td></tr>
                )}
              </tbody>
            </table>
          )}

          {activeSubTab === "vehicle" && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  {isAdmin && (
                    <th className="p-4 w-[50px] text-center">
                      <button onClick={handleSelectAll} className="text-primary hover:opacity-80">
                        {visibleList.every(x => selectedIds.includes((x as any).id)) ? (
                          <CheckSquare className="w-4 h-4 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 mx-auto text-outline" />
                        )}
                      </button>
                    </th>
                  )}
                  <th className="p-4">ID Unit</th>
                  <th className="p-4">Nomor Plat Armada</th>
                  <th className="p-4">Driver Ditugaskan</th>
                  <th className="p-4">Jenis Kendaraan</th>
                  <th className="p-4">No Rangka</th>
                  <th className="p-4">No Mesin</th>
                  <th className="p-4 text-center">Tahun</th>
                  <th className="p-4 text-center">Status Armada</th>
                  {isAdmin && <th className="p-4 text-center w-[120px]">Actions</th>}
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {visibleList.length > 0 ? (
                  (visibleList as Vehicle[]).map(veh => {
                    const isChecked = selectedIds.includes(veh.id);
                    return (
                      <tr key={veh.id} className={`hover:bg-surface-container-low/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <button onClick={() => handleSelectRow(veh.id)} className="text-primary hover:opacity-80">
                              {isChecked ? <CheckSquare className="w-4 h-4 mx-auto" /> : <Square className="w-4 h-4 mx-auto text-outline" />}
                            </button>
                          </td>
                        )}
                        <td className="p-4 font-mono text-outline font-semibold">{veh.id}</td>
                        <td className="p-4 font-bold text-primary font-mono select-all">{veh.plateNumber}</td>
                        <td className="p-4 text-on-surface-variant font-medium">{veh.driver}</td>
                        <td className="p-4 text-on-surface-variant font-medium">{veh.type}</td>
                        <td className="p-4 font-mono text-[10px] text-on-surface-variant">{veh.chassisNumber || "-"}</td>
                        <td className="p-4 font-mono text-[10px] text-on-surface-variant">{veh.engineNumber || "-"}</td>
                        <td className="p-4 text-center text-on-surface-variant font-medium">{veh.year || "-"}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                            veh.status === 'Available' 
                              ? 'bg-green-100 text-green-800' 
                              : veh.status === 'In-Use'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-red-100 text-red-800'
                          }`}>
                            {veh.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-3 text-outline">
                              <button onClick={() => handleEditClick(veh)} className="hover:text-primary transition-colors cursor-pointer"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => triggerDeleteSingle(veh.id, veh.plateNumber)} className="hover:text-error transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={isAdmin ? 7 : 5} className="p-8 text-center text-outline font-medium">Tidak ada armada kendaraan yang ditemukan.</td></tr>
                )}
              </tbody>
            </table>
          )}

          {activeSubTab === "uom" && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  {isAdmin && (
                    <th className="p-4 w-[50px] text-center">
                      <button onClick={handleSelectAll} className="text-primary hover:opacity-80">
                        {visibleList.every(x => selectedIds.includes((x as any).id)) ? (
                          <CheckSquare className="w-4 h-4 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 mx-auto text-outline" />
                        )}
                      </button>
                    </th>
                  )}
                  <th className="p-4">ID Satuan</th>
                  <th className="p-4">Kode UOM</th>
                  <th className="p-4">Keterangan Satuan</th>
                  {isAdmin && <th className="p-4 text-center w-[120px]">Actions</th>}
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {visibleList.length > 0 ? (
                  (visibleList as UOM[]).map(u => {
                    const isChecked = selectedIds.includes(u.id);
                    return (
                      <tr key={u.id} className={`hover:bg-surface-container-low/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <button onClick={() => handleSelectRow(u.id)} className="text-primary hover:opacity-80">
                              {isChecked ? <CheckSquare className="w-4 h-4 mx-auto" /> : <Square className="w-4 h-4 mx-auto text-outline" />}
                            </button>
                          </td>
                        )}
                        <td className="p-4 font-mono text-outline font-semibold">{u.id}</td>
                        <td className="p-4 font-extrabold text-primary font-mono">{u.code}</td>
                        <td className="p-4 text-on-surface-variant font-medium">{u.name}</td>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-3 text-outline">
                              <button onClick={() => handleEditClick(u)} className="hover:text-primary transition-colors cursor-pointer"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => triggerDeleteSingle(u.id, u.code)} className="hover:text-error transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={isAdmin ? 5 : 3} className="p-8 text-center text-outline font-medium">Tidak ada satuan UOM yang ditemukan.</td></tr>
                )}
              </tbody>
            </table>
          )}

          {activeSubTab === "user" && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant text-xs font-mono text-on-surface-variant">
                <tr>
                  {isAdmin && (
                    <th className="p-4 w-[50px] text-center">
                      <button onClick={handleSelectAll} className="text-primary hover:opacity-80">
                        {visibleList.every(x => selectedIds.includes((x as any).id)) ? (
                          <CheckSquare className="w-4 h-4 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 mx-auto text-outline" />
                        )}
                      </button>
                    </th>
                  )}
                  <th className="p-4">ID User</th>
                  <th className="p-4">Username</th>
                  <th className="p-4">Nama Lengkap</th>
                  <th className="p-4">Alamat Email</th>
                  <th className="p-4 text-center">Hak Akses Role</th>
                  {isAdmin && <th className="p-4 text-center w-[120px]">Actions</th>}
                </tr>
              </thead>
              <tbody className="text-xs text-on-surface divide-y divide-outline-variant/30">
                {visibleList.length > 0 ? (
                  (visibleList as User[]).map(usr => {
                    const isChecked = selectedIds.includes(usr.id);
                    return (
                      <tr key={usr.id} className={`hover:bg-surface-container-low/30 transition-colors ${isChecked ? "bg-primary/5" : ""}`}>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <button onClick={() => handleSelectRow(usr.id)} className="text-primary hover:opacity-80">
                              {isChecked ? <CheckSquare className="w-4 h-4 mx-auto" /> : <Square className="w-4 h-4 mx-auto text-outline" />}
                            </button>
                          </td>
                        )}
                        <td className="p-4 font-mono text-outline font-semibold">{usr.id}</td>
                        <td className="p-4 font-mono font-bold text-primary">{usr.username}</td>
                        <td className="p-4 font-semibold">{usr.name}</td>
                        <td className="p-4 text-on-surface-variant font-mono font-medium">{usr.email}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                            usr.role === 'Admin' 
                              ? 'bg-purple-100 text-purple-800 font-extrabold' 
                              : usr.role === 'Supervisor'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-green-100 text-green-800'
                          }`}>
                            {usr.role}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-3 text-outline">
                              <button onClick={() => handleEditClick(usr)} className="hover:text-primary transition-colors cursor-pointer"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => triggerDeleteSingle(usr.id, usr.username)} className="hover:text-error transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={isAdmin ? 7 : 5} className="p-8 text-center text-outline font-medium">Tidak ada data user.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* DYNAMIC MODAL: ADD/EDIT ALL SUBTABS */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-on-surface/50 backdrop-blur-xs transition-all" onClick={() => setIsModalOpen(false)}></div>
          <div className="relative w-full max-w-lg bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant overflow-hidden animate-scale-up">
            <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center bg-surface-bright">
              <h3 className="font-display text-sm font-extrabold text-on-surface">
                {modalType === "add" ? "Tambah Data" : "Edit Data"} — {activeSubTab.toUpperCase()}
              </h3>
              <button className="text-on-surface-variant hover:text-error transition-colors cursor-pointer" onClick={() => setIsModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleFormSubmit}>
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                {activeSubTab === "item" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Part Number / SKU Code</label>
                      <input
                        type="text"
                        required
                        disabled={modalType === "edit"}
                        placeholder="e.g. PN-9900-X"
                        value={itemForm.partNumber}
                        onChange={(e) => setItemForm({ ...itemForm, partNumber: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none focus:border-primary font-mono disabled:opacity-50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Nama Deskripsi Barang</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Industrial Valve X1"
                        value={itemForm.itemName}
                        onChange={(e) => setItemForm({ ...itemForm, itemName: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none focus:border-primary font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Kategori</label>
                        <select
                          value={itemForm.category}
                          onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none focus:border-primary cursor-pointer font-semibold"
                        >
                          <option value="Electronics">Electronics</option>
                          <option value="Hardware">Hardware</option>
                          <option value="Mechanical">Mechanical</option>
                          <option value="General">General</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Satuan UOM</label>
                        <select
                          value={itemForm.uom}
                          onChange={(e) => setItemForm({ ...itemForm, uom: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none focus:border-primary cursor-pointer font-semibold font-mono"
                        >
                          {uoms.map(u => (
                            <option key={u.code} value={u.code}>{u.code} ({u.name})</option>
                          ))}
                          {uoms.length === 0 && (
                            <>
                              <option value="Pcs">Pcs</option>
                              <option value="Unit">Unit</option>
                              <option value="Box">Box</option>
                              <option value="Set">Set</option>
                              <option value="Kg">Kg</option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Min Safety Stock</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={itemForm.minStock}
                          onChange={(e) => setItemForm({ ...itemForm, minStock: Number(e.target.value) })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface font-mono text-right focus:outline-none"
                        />
                      </div>
                      {modalType === "add" && (
                        <div className="space-y-1">
                          <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Stok Fisik Awal</label>
                          <input
                            type="number"
                            required
                            min={0}
                            value={itemForm.currentQty}
                            onChange={(e) => setItemForm({ ...itemForm, currentQty: Number(e.target.value) })}
                            className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface font-mono text-right focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeSubTab === "supplier" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Nama Supplier / Vendor</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. PT Astra Parts"
                        value={supplierForm.name}
                        onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none focus:border-primary font-semibold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Contact Person Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Budi Santoso"
                        value={supplierForm.contact}
                        onChange={(e) => setSupplierForm({ ...supplierForm, contact: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">No. Handphone / Telepon</label>
                      <input
                        type="text"
                        placeholder="e.g. +6281234567"
                        value={supplierForm.phone}
                        onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Alamat Kantor / Gudang</label>
                      <textarea
                        rows={3}
                        placeholder="e.g. Jln. Kawasan Industri Cikarang Barat No. 5"
                        value={supplierForm.address}
                        onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none text-on-surface font-medium"
                      />
                    </div>
                  </div>
                )}

                {activeSubTab === "vehicle" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Nomor Plat Armada</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. B 9182 XX"
                        value={vehicleForm.plateNumber}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, plateNumber: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-bold font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Driver Yang Ditugaskan</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Slamet Widodo"
                        value={vehicleForm.driver}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, driver: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Jenis Armada</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. CDD Long Box"
                          value={vehicleForm.type}
                          onChange={(e) => setVehicleForm({ ...vehicleForm, type: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Status Operasional</label>
                        <select
                          value={vehicleForm.status}
                          onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value as any })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold cursor-pointer"
                        >
                          <option value="Available">Available</option>
                          <option value="In-Use">In-Use</option>
                          <option value="Maintenance">Maintenance</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-1 space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">No Rangka</label>
                        <input
                          type="text"
                          required
                          placeholder="MHR..."
                          value={vehicleForm.chassisNumber}
                          onChange={(e) => setVehicleForm({ ...vehicleForm, chassisNumber: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold font-mono"
                        />
                      </div>
                      <div className="col-span-1 space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">No Mesin</label>
                        <input
                          type="text"
                          required
                          placeholder="ENG..."
                          value={vehicleForm.engineNumber}
                          onChange={(e) => setVehicleForm({ ...vehicleForm, engineNumber: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold font-mono"
                        />
                      </div>
                      <div className="col-span-1 space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Tahun</label>
                        <input
                          type="number"
                          required
                          min={1990}
                          max={new Date().getFullYear() + 2}
                          value={vehicleForm.year}
                          onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) || new Date().getFullYear() })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeSubTab === "uom" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Kode Singkat UOM</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Pcs, Box, Kg"
                        value={uomForm.code}
                        onChange={(e) => setUomForm({ ...uomForm, code: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-bold font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Deskripsi Lengkap Satuan</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Pieces, Box Container, Kilogram"
                        value={uomForm.name}
                        onChange={(e) => setUomForm({ ...uomForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold"
                      />
                    </div>
                  </div>
                )}

                {activeSubTab === "user" && (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Username</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. op_siti"
                        value={userForm.username}
                        onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-mono font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Nama Lengkap</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Siti Aminah"
                        value={userForm.name}
                        onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Alamat Email</label>
                        <input
                          type="email"
                          required
                          placeholder="e.g. siti@wmsystem.com"
                          value={userForm.email}
                          onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-sans font-bold text-[10px] text-on-surface-variant block uppercase tracking-wider font-mono">Hak Akses Role</label>
                        <select
                          value={userForm.role}
                          onChange={(e) => setUserForm({ ...userForm, role: e.target.value as any })}
                          className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-semibold cursor-pointer"
                        >
                          <option value="Operator">Operator</option>
                          <option value="Supervisor">Supervisor</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-4 border-t border-outline-variant bg-surface-bright flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant text-on-surface-variant rounded-lg font-sans text-xs font-semibold hover:bg-surface transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg font-sans text-xs font-bold hover:bg-primary/95 transition-all shadow-sm cursor-pointer"
                >
                  Save Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM WARNING POPUP MODAL */}
      {deleteWarning && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" onClick={() => setDeleteWarning(null)}></div>
          <div className="relative w-full max-w-md bg-surface-container-lowest rounded-2xl shadow-2xl border border-red-200 overflow-hidden animate-scale-up">
            
            <div className="p-6 text-center space-y-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto text-error">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-extrabold text-red-900">Konfirmasi Penghapusan Permanen</h3>
                <p className="text-xs text-outline leading-relaxed">
                  Tindakan ini tidak dapat dibatalkan! Anda akan menghapus data berikut secara permanen dari database master logistik.
                </p>
              </div>

              {/* Box list labels */}
              <div className="max-h-36 overflow-y-auto bg-red-50/50 p-3 rounded-xl border border-red-100 text-left space-y-1 font-mono text-[10px] text-red-800">
                <p className="font-bold border-b border-red-100/60 pb-1 text-red-950 uppercase">Data Yang Akan Dihapus ({deleteWarning.labels.length}):</p>
                {deleteWarning.labels.slice(0, 8).map((lbl, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>• {lbl}</span>
                    <span className="text-red-400 font-sans">[Master {activeSubTab.toUpperCase()}]</span>
                  </div>
                ))}
                {deleteWarning.labels.length > 8 && (
                  <p className="text-center font-bold text-red-600 font-sans pt-1">... Dan {deleteWarning.labels.length - 8} data lainnya</p>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-red-100 bg-red-50/30 flex justify-end gap-2">
              <button
                onClick={() => setDeleteWarning(null)}
                className="px-3.5 py-1.5 border border-outline-variant text-on-surface-variant hover:bg-surface rounded-lg text-xs font-semibold transition-all cursor-pointer"
              >
                Batalkan
              </button>
              <button
                onClick={handleExecuteDelete}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                Hapus Sekarang
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
