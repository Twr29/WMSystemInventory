export interface Item {
  partNumber: string;
  itemName: string;
  category: string;
  uom: string;
  minStock: number;
  currentQty: number;
  status: 'AMAN' | 'WARNING' | 'KRITIS';
  aiMinStock?: number;
  aiMaxStock?: number;
  adu?: number;
}

export interface Transaction {
  id: string;
  type: 'IN' | 'OUT' | 'ADJUST';
  partNumber: string;
  qty: number;
  user: string;
  time: string;
  date: string;
  refDoc: string;
  notes?: string;
  supplier?: string;
  nopol?: string;
  kmUnit?: number;
  alasanAdjust?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  address: string;
}

export interface Vehicle {
  id: string;
  plateNumber: string;
  driver: string;
  type: string;
  status: 'Available' | 'In-Use' | 'Maintenance';
  chassisNumber: string;
  engineNumber: string;
  year: number;
}

export interface UOM {
  id: string;
  code: string;
  name: string;
}

export interface User {
  id: string;
  username: string;
  name: string;
  role: 'Admin' | 'Supervisor' | 'Operator';
  email: string;
  signature?: string;
}

export interface SystemSettings {
  googleSheetsCsvLink: string;
  version: string;
  systemStatus: string;
}

export interface ImportPreviewItem {
  partNumber: string;
  itemName: string;
  category: string;
  uom: string;
  minStock: number;
  currentQty: number;
  validationStatus: 'Valid' | 'Warning' | 'Error';
  validationMessage: string;
}
