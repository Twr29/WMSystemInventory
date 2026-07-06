import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { Item, Transaction, Supplier, Vehicle, UOM, User, SystemSettings } from "./src/types";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// HELPER: Calculate stock status
function getItemStatus(qty: number, min: number): 'AMAN' | 'WARNING' | 'KRITIS' {
  if (qty <= min * 0.3) return 'KRITIS';
  if (qty <= min) return 'WARNING';
  return 'AMAN';
}

function getItemStatusAI(qty: number, aiMin: number): 'AMAN' | 'WARNING' | 'KRITIS' {
  if (qty <= aiMin * 0.3) return 'KRITIS';
  if (qty <= aiMin) return 'WARNING';
  return 'AMAN';
}

function calculateAIMinMax(item: Item, allTransactions: Transaction[]): { aiMinStock: number; aiMaxStock: number; adu: number } {
  // Calculate OUT transactions for this item
  const outTrxs = allTransactions.filter(t => t.partNumber.toLowerCase() === item.partNumber.toLowerCase() && t.type === 'OUT');
  const totalOut = outTrxs.reduce((sum, t) => sum + Math.abs(t.qty), 0);
  
  // Calculate Average Daily Usage (ADU) assuming a standard 30-day sirkulasi window
  let adu = 0;
  if (outTrxs.length > 0) {
    adu = totalOut / 30;
  } else {
    // If no usage history, assume a baseline demand based on current safety configuration
    adu = item.minStock / 15;
  }
  
  // Predict optimized levels: Min = 12 days buffer, Max = 35 days buffer
  let aiMinStock = Math.ceil(adu * 12);
  let aiMaxStock = Math.ceil(adu * 35);
  
  // Safety floor bounds
  if (aiMinStock < 5) {
    aiMinStock = Math.max(5, Math.ceil(item.minStock * 0.8));
  }
  if (aiMaxStock < aiMinStock * 2) {
    aiMaxStock = Math.ceil(aiMinStock * 2.5);
  }
  
  return {
    aiMinStock: Math.round(aiMinStock),
    aiMaxStock: Math.round(aiMaxStock),
    adu
  };
}

// IN-MEMORY DATABASE STATE (Seeded with initial values matching the mockups)
let items: Item[] = [
  { partNumber: 'PN-8472-A', itemName: 'Hydraulic Valve Assembly', category: 'Mechanical', uom: 'Pcs', minStock: 50, currentQty: 15, status: 'KRITIS' },
  { partNumber: 'PN-1102-X', itemName: 'Bearing, High Speed', category: 'Mechanical', uom: 'Pcs', minStock: 40, currentQty: 42, status: 'WARNING' },
  { partNumber: 'PN-3391-B', itemName: 'Sensor, Proximity Inductive', category: 'Electronics', uom: 'Pcs', minStock: 100, currentQty: 210, status: 'AMAN' },
  { partNumber: 'PN-8472-C', itemName: 'Pneumatic Cylinder', category: 'Mechanical', uom: 'Pcs', minStock: 10, currentQty: 8, status: 'KRITIS' },
  { partNumber: 'PN-5561-D', itemName: 'Control Unit Mainboard', category: 'Electronics', uom: 'Pcs', minStock: 20, currentQty: 85, status: 'AMAN' },
  { partNumber: 'PN-10024', itemName: 'Industrial Servo Motor X-1', category: 'Electronics', uom: 'Pcs', minStock: 15, currentQty: 15, status: 'WARNING' },
  { partNumber: 'PN-88312', itemName: 'Heavy Duty Pallet Rack', category: 'Hardware', uom: 'Unit', minStock: 5, currentQty: 4, status: 'WARNING' },
];

let transactions: Transaction[] = [
  { id: 'TRX-20231027-001', type: 'IN', partNumber: 'PN-8472-A', qty: 50, user: 'admin_budi', time: '10:45:22', date: '2023-10-27', refDoc: 'PO-88221', notes: 'Initial delivery' },
  { id: 'TRX-20231027-002', type: 'OUT', partNumber: 'PN-3391-B', qty: 12, user: 'op_siti', time: '11:12:05', date: '2023-10-27', refDoc: 'DO-99481', notes: 'Assembly requisition' },
  { id: 'TRX-20231027-003', type: 'ADJUST', partNumber: 'PN-1102-X', qty: -2, user: 'spv_agus', time: '14:30:00', date: '2023-10-27', refDoc: 'OPNAME-OCT', notes: 'Audit discrepancy correction' },
];

let suppliers: Supplier[] = [
  { id: 'SUP-001', name: 'Global Part Solutions Ltd.', contact: 'John Doe', phone: '+123456789', address: 'Automotive Valley Street No. 42' },
  { id: 'SUP-002', name: 'Electric Corp Systems', contact: 'Sarah Connor', phone: '+987654321', address: 'Silicon Park Rd 5, West Coast' },
  { id: 'SUP-003', name: 'Fastener & Pneumatics World', contact: 'Budi Santoso', phone: '+6281234567', address: 'Kawasan Industri Cikarang Blok B' },
];

let vehicles: Vehicle[] = [
  { id: 'VEH-001', plateNumber: 'B 9876 CA', driver: 'Agus Santoso', type: 'Wingbox Truck', status: 'Available', chassisNumber: 'MHRMF100X99882211', engineNumber: 'ENG-882211', year: 2021 },
  { id: 'VEH-002', plateNumber: 'B 1234 XY', driver: 'Joko Widodo', type: 'CDD Long Box', status: 'In-Use', chassisNumber: 'MHRMF200X77663344', engineNumber: 'ENG-776633', year: 2022 },
  { id: 'VEH-003', plateNumber: 'B 5555 ZZ', driver: 'Slamet Riyadi', type: 'Blind Van', status: 'Maintenance', chassisNumber: 'MHRMF300X55441122', engineNumber: 'ENG-554411', year: 2019 },
];

let uoms: UOM[] = [
  { id: 'UOM-001', code: 'Pcs', name: 'Pieces' },
  { id: 'UOM-002', code: 'Unit', name: 'Unit' },
  { id: 'UOM-003', code: 'Box', name: 'Box' },
  { id: 'UOM-004', code: 'Set', name: 'Set' },
  { id: 'UOM-005', code: 'Kg', name: 'Kilogram' },
];

let users: User[] = [
  { id: 'USR-001', username: 'admin_budi', name: 'Budi Santoso', role: 'Admin', email: 'budi@wmsystem.com' },
  { id: 'USR-002', username: 'op_siti', name: 'Siti Aminah', role: 'Operator', email: 'siti@wmsystem.com' },
  { id: 'USR-003', username: 'spv_agus', name: 'Agus Wijaya', role: 'Supervisor', email: 'agus@wmsystem.com' },
];

let settings: SystemSettings = {
  googleSheetsCsvLink: 'https://docs.google.com/spreadsheets/d/1Xy_a1_example/export?format=csv',
  version: 'v2.4.1',
  systemStatus: 'All systems nominal.'
};

// --- API ENDPOINTS ---

// AUTH
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (email === 'admin@wmsystem.com' && password === 'admin123') {
    res.json({
      success: true,
      user: {
        id: 'USR-001',
        username: 'admin_budi',
        name: 'Budi Santoso',
        role: 'Admin',
        email: 'budi@wmsystem.com'
      }
    });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials. Gunakan admin@wmsystem.com dan admin123.' });
  }
});

// STATS FOR DASHBOARD OVERVIEW
app.get('/api/dashboard/stats', (req, res) => {
  const enrichedItems = items.map(item => {
    const { aiMinStock, aiMaxStock, adu } = calculateAIMinMax(item, transactions);
    const status = getItemStatusAI(item.currentQty, aiMinStock);
    return {
      ...item,
      aiMinStock,
      aiMaxStock,
      adu,
      status
    };
  });

  const totalSku = enrichedItems.length;
  const totalStock = enrichedItems.reduce((sum, item) => sum + item.currentQty, 0);
  const trxToday = transactions.length;
  
  const kritisCount = enrichedItems.filter(i => i.status === 'KRITIS').length;
  const warningCount = enrichedItems.filter(i => i.status === 'WARNING').length;
  const amanCount = enrichedItems.filter(i => i.status === 'AMAN').length;

  const trendData = enrichedItems.map(item => ({
    name: item.partNumber,
    AmanLimit: item.aiMinStock,
    StokFisik: item.currentQty,
    MinStock: Math.round(item.aiMinStock * 0.3)
  }));

  res.json({
    totalSku,
    totalStock,
    trxToday,
    kritisCount,
    warningCount,
    amanCount,
    trendData,
    recentTransactions: transactions.slice(-10).reverse(),
    criticalItems: enrichedItems.filter(i => i.status === 'KRITIS' || i.status === 'WARNING')
  });
});

// INVENTORY ITEMS CRUD
app.get('/api/items', (req, res) => {
  const enriched = items.map(item => {
    const { aiMinStock, aiMaxStock, adu } = calculateAIMinMax(item, transactions);
    const status = getItemStatusAI(item.currentQty, aiMinStock);
    return {
      ...item,
      aiMinStock,
      aiMaxStock,
      adu,
      status
    };
  });
  res.json(enriched);
});

app.post('/api/items', (req, res) => {
  const { partNumber, itemName, category, uom, minStock, currentQty } = req.body;
  
  if (!partNumber || !itemName) {
    return res.status(400).json({ error: 'Part Number and Item Name are required' });
  }

  // Check if already exists
  if (items.some(i => i.partNumber.toLowerCase() === partNumber.toLowerCase())) {
    return res.status(400).json({ error: `Part Number ${partNumber} already exists.` });
  }

  const initialQty = Number(currentQty) || 0;
  const min = Number(minStock) || 0;

  const newItem: Item = {
    partNumber,
    itemName,
    category: category || 'General',
    uom: uom || 'Pcs',
    minStock: min,
    currentQty: initialQty,
    status: getItemStatus(initialQty, min)
  };

  items.push(newItem);
  res.status(210).json(newItem);
});

app.put('/api/items/:partNumber', (req, res) => {
  const { partNumber } = req.params;
  const { itemName, category, uom, minStock, currentQty } = req.body;

  const index = items.findIndex(i => i.partNumber.toLowerCase() === partNumber.toLowerCase());
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const target = items[index];
  const finalQty = currentQty !== undefined ? Number(currentQty) : target.currentQty;
  const finalMin = minStock !== undefined ? Number(minStock) : target.minStock;

  items[index] = {
    ...target,
    itemName: itemName || target.itemName,
    category: category || target.category,
    uom: uom || target.uom,
    minStock: finalMin,
    currentQty: finalQty,
    status: getItemStatus(finalQty, finalMin)
  };

  res.json(items[index]);
});

app.delete('/api/items/:partNumber', (req, res) => {
  const { partNumber } = req.params;
  const index = items.findIndex(i => i.partNumber.toLowerCase() === partNumber.toLowerCase());
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }

  items.splice(index, 1);
  res.json({ success: true, message: 'Item deleted' });
});

// SUPPLIERS CRUD
app.get('/api/suppliers', (req, res) => res.json(suppliers));
app.post('/api/suppliers', (req, res) => {
  const newSupplier = { ...req.body, id: `SUP-${Date.now()}` };
  suppliers.push(newSupplier);
  res.json(newSupplier);
});
app.put('/api/suppliers/:id', (req, res) => {
  const index = suppliers.findIndex(s => s.id === req.params.id);
  if (index !== -1) {
    suppliers[index] = { ...suppliers[index], ...req.body };
    res.json(suppliers[index]);
  } else res.status(404).json({ error: 'Not found' });
});
app.delete('/api/suppliers/:id', (req, res) => {
  suppliers = suppliers.filter(s => s.id !== req.params.id);
  res.json({ success: true });
});

// VEHICLES CRUD
app.get('/api/vehicles', (req, res) => res.json(vehicles));
app.post('/api/vehicles', (req, res) => {
  const newVehicle = { 
    chassisNumber: '',
    engineNumber: '',
    year: new Date().getFullYear(),
    ...req.body, 
    id: `VEH-${Date.now()}` 
  };
  vehicles.push(newVehicle);
  res.json(newVehicle);
});
app.put('/api/vehicles/:id', (req, res) => {
  const index = vehicles.findIndex(v => v.id === req.params.id);
  if (index !== -1) {
    vehicles[index] = { ...vehicles[index], ...req.body };
    res.json(vehicles[index]);
  } else res.status(404).json({ error: 'Not found' });
});
app.delete('/api/vehicles/:id', (req, res) => {
  vehicles = vehicles.filter(v => v.id !== req.params.id);
  res.json({ success: true });
});

// UOM CRUD
app.get('/api/uoms', (req, res) => res.json(uoms));
app.post('/api/uoms', (req, res) => {
  const newUom = { ...req.body, id: `UOM-${Date.now()}` };
  uoms.push(newUom);
  res.json(newUom);
});
app.put('/api/uoms/:id', (req, res) => {
  const index = uoms.findIndex(u => u.id === req.params.id);
  if (index !== -1) {
    uoms[index] = { ...uoms[index], ...req.body };
    res.json(uoms[index]);
  } else {
    res.status(404).json({ error: 'UOM not found' });
  }
});
app.delete('/api/uoms/:id', (req, res) => {
  uoms = uoms.filter(u => u.id !== req.params.id);
  res.json({ success: true });
});

// USERS CRUD
app.get('/api/users', (req, res) => res.json(users));
app.post('/api/users', (req, res) => {
  const newUser = { ...req.body, id: `USR-${Date.now()}` };
  users.push(newUser);
  res.json(newUser);
});
app.put('/api/users/:id', (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index !== -1) {
    users[index] = { ...users[index], ...req.body };
    res.json(users[index]);
  } else {
    res.status(404).json({ error: 'User not found' });
  }
});
app.delete('/api/users/:id', (req, res) => {
  users = users.filter(u => u.id !== req.params.id);
  res.json({ success: true });
});

// BULK DELETE ENDPOINTS
app.post('/api/items/bulk-delete', (req, res) => {
  const { partNumbers } = req.body;
  if (!Array.isArray(partNumbers)) return res.status(400).json({ error: 'partNumbers must be an array' });
  items = items.filter(i => !partNumbers.includes(i.partNumber));
  res.json({ success: true });
});

app.post('/api/suppliers/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be an array' });
  suppliers = suppliers.filter(s => !ids.includes(s.id));
  res.json({ success: true });
});

app.post('/api/vehicles/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be an array' });
  vehicles = vehicles.filter(v => !ids.includes(v.id));
  res.json({ success: true });
});

app.post('/api/uoms/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be an array' });
  uoms = uoms.filter(u => !ids.includes(u.id));
  res.json({ success: true });
});

app.post('/api/users/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be an array' });
  users = users.filter(u => !ids.includes(u.id));
  res.json({ success: true });
});

// TRANSACTIONS REGISTER
app.get('/api/transactions', (req, res) => {
  res.json(transactions);
});

// UPDATE TRANSACTION
app.put('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const { qty, notes, supplier, nopol, kmUnit, alasanAdjust } = req.body;

  const trxIndex = transactions.findIndex(t => t.id === id);
  if (trxIndex === -1) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  const oldTrx = transactions[trxIndex];
  const itemIndex = items.findIndex(i => i.partNumber.toLowerCase() === oldTrx.partNumber.toLowerCase());

  if (itemIndex === -1) {
    return res.status(404).json({ error: 'Associated item not found' });
  }

  const targetItem = items[itemIndex];
  const newQtyValue = Number(qty);

  // Compute new signed quantity
  let newSignedQty = oldTrx.qty;
  if (oldTrx.type === 'IN') {
    newSignedQty = newQtyValue;
  } else if (oldTrx.type === 'OUT') {
    newSignedQty = -newQtyValue;
  } else if (oldTrx.type === 'ADJUST') {
    newSignedQty = newQtyValue; 
  }

  // Adjust stock
  const stockReversal = targetItem.currentQty - oldTrx.qty;
  const finalStock = stockReversal + newSignedQty;

  if (finalStock < 0) {
    return res.status(400).json({ error: `Cannot update transaction. Stock would fall below zero (${finalStock}).` });
  }

  targetItem.currentQty = finalStock;

  // Update transaction properties
  const updatedTrx = {
    ...oldTrx,
    qty: newSignedQty,
    notes: notes !== undefined ? notes : oldTrx.notes,
    supplier: supplier !== undefined ? supplier : oldTrx.supplier,
    nopol: nopol !== undefined ? nopol : oldTrx.nopol,
    kmUnit: kmUnit !== undefined ? Number(kmUnit) : oldTrx.kmUnit,
    alasanAdjust: alasanAdjust !== undefined ? alasanAdjust : oldTrx.alasanAdjust,
  };

  transactions[trxIndex] = updatedTrx;

  // Re-calculate AI min/max
  const aiStats = calculateAIMinMax(targetItem, transactions);
  targetItem.aiMinStock = aiStats.aiMinStock;
  targetItem.aiMaxStock = aiStats.aiMaxStock;
  targetItem.adu = aiStats.adu;
  targetItem.status = getItemStatusAI(targetItem.currentQty, aiStats.aiMinStock);

  res.json({ success: true, transaction: updatedTrx, updatedItem: targetItem });
});

// DELETE TRANSACTION
app.delete('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const trxIndex = transactions.findIndex(t => t.id === id);
  if (trxIndex === -1) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  const trx = transactions[trxIndex];
  const itemIndex = items.findIndex(i => i.partNumber.toLowerCase() === trx.partNumber.toLowerCase());

  if (itemIndex !== -1) {
    const targetItem = items[itemIndex];
    const finalStock = targetItem.currentQty - trx.qty;
    if (finalStock < 0) {
      return res.status(400).json({ error: `Cannot delete transaction. Item stock would fall below zero (${finalStock}).` });
    }
    targetItem.currentQty = finalStock;

    // Recalculate AI status
    const aiStats = calculateAIMinMax(targetItem, transactions.filter(t => t.id !== id));
    targetItem.aiMinStock = aiStats.aiMinStock;
    targetItem.aiMaxStock = aiStats.aiMaxStock;
    targetItem.adu = aiStats.adu;
    targetItem.status = getItemStatusAI(targetItem.currentQty, aiStats.aiMinStock);
  }

  transactions.splice(trxIndex, 1);
  res.json({ success: true });
});

// BULK DELETE TRANSACTIONS
app.post('/api/transactions/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'ids must be an array' });
  }

  let errorOccurred = false;
  let errorMessage = '';

  // Dry run to verify safety
  const tempItems = JSON.parse(JSON.stringify(items));
  for (const id of ids) {
    const trx = transactions.find(t => t.id === id);
    if (trx) {
      const itemIndex = tempItems.findIndex((i: any) => i.partNumber.toLowerCase() === trx.partNumber.toLowerCase());
      if (itemIndex !== -1) {
        tempItems[itemIndex].currentQty -= trx.qty;
        if (tempItems[itemIndex].currentQty < 0) {
          errorOccurred = true;
          errorMessage = `Bulk delete aborted. Stock of ${tempItems[itemIndex].partNumber} would fall below zero (${tempItems[itemIndex].currentQty}).`;
          break;
        }
      }
    }
  }

  if (errorOccurred) {
    return res.status(400).json({ error: errorMessage });
  }

  // Execute changes
  for (const id of ids) {
    const trxIndex = transactions.findIndex(t => t.id === id);
    if (trxIndex !== -1) {
      const trx = transactions[trxIndex];
      const itemIndex = items.findIndex(i => i.partNumber.toLowerCase() === trx.partNumber.toLowerCase());
      if (itemIndex !== -1) {
        const targetItem = items[itemIndex];
        targetItem.currentQty -= trx.qty;

        const aiStats = calculateAIMinMax(targetItem, transactions.filter(t => !ids.includes(t.id)));
        targetItem.aiMinStock = aiStats.aiMinStock;
        targetItem.aiMaxStock = aiStats.aiMaxStock;
        targetItem.adu = aiStats.adu;
        targetItem.status = getItemStatusAI(targetItem.currentQty, aiStats.aiMinStock);
      }
      transactions.splice(trxIndex, 1);
    }
  }

  res.json({ success: true });
});

app.post('/api/transactions', (req, res) => {
  const { type, partNumber, qty, user, notes, uom, itemName, category, supplier, nopol, kmUnit, alasanAdjust } = req.body;

  if (!type || !partNumber || qty === undefined) {
    return res.status(400).json({ error: 'Type, Part Number, and Qty are required' });
  }

  const cleanPartNumber = partNumber.trim();
  let itemIndex = items.findIndex(i => i.partNumber.toLowerCase() === cleanPartNumber.toLowerCase());

  // Handle SKU update or auto-create
  if (itemIndex !== -1) {
    // Duplicate found: Update master item info if passed
    if (itemName && itemName.trim()) {
      items[itemIndex].itemName = itemName.trim();
    }
    if (category && category.trim()) {
      items[itemIndex].category = category.trim();
    }
    if (uom && uom.trim()) {
      const cleanUom = uom.trim();
      items[itemIndex].uom = cleanUom;
      
      // Auto register UOM if not exists
      const uomIndex = uoms.findIndex(u => u.code.toLowerCase() === cleanUom.toLowerCase());
      if (uomIndex === -1) {
        uoms.push({
          id: `UOM-${Date.now()}`,
          code: cleanUom,
          name: `${cleanUom} Unit`
        });
      }
    }
  } else {
    // No duplicate: Auto create SKU in master catalog
    const cleanUom = (uom || 'Pcs').trim();
    const uomIndex = uoms.findIndex(u => u.code.toLowerCase() === cleanUom.toLowerCase());
    if (uomIndex === -1) {
      uoms.push({
        id: `UOM-${Date.now()}`,
        code: cleanUom,
        name: `${cleanUom} Unit`
      });
    }

    const newItem: Item = {
      partNumber: cleanPartNumber,
      itemName: itemName || cleanPartNumber,
      category: category || 'General',
      uom: cleanUom,
      minStock: 10,
      currentQty: 0,
      status: 'KRITIS'
    };

    items.push(newItem);
    itemIndex = items.length - 1;
  }

  const targetItem = items[itemIndex];
  const trQty = Number(qty);

  // Auto-create or Update Supplier for IN transactions
  if (type === 'IN' && supplier && supplier.trim()) {
    const cleanSupplier = supplier.trim();
    const supIndex = suppliers.findIndex(s => s.name.toLowerCase() === cleanSupplier.toLowerCase());
    if (supIndex === -1) {
      suppliers.push({
        id: `SUP-${Date.now()}`,
        name: cleanSupplier,
        contact: 'Auto-Created',
        phone: '-',
        address: '-'
      });
    } else {
      // Duplicate found: Ensure it stays updated or active
      suppliers[supIndex].name = cleanSupplier;
    }
  }

  // Auto-create or Update Vehicle for OUT transactions
  if (type === 'OUT' && nopol && nopol.trim()) {
    const cleanNopol = nopol.trim();
    const vehIndex = vehicles.findIndex(v => v.plateNumber.toLowerCase() === cleanNopol.toLowerCase());
    if (vehIndex === -1) {
      vehicles.push({
        id: `VEH-${Date.now()}`,
        plateNumber: cleanNopol,
        driver: 'Auto-Created',
        type: 'Wingbox Truck',
        status: 'Available',
        chassisNumber: '-',
        engineNumber: '-',
        year: new Date().getFullYear()
      });
    } else {
      // Duplicate found: Keep active/updated
      vehicles[vehIndex].plateNumber = cleanNopol;
    }
  }

  // Update item stock
  let newQty = targetItem.currentQty;
  if (type === 'IN') {
    newQty += trQty;
  } else if (type === 'OUT') {
    newQty -= trQty;
  } else if (type === 'ADJUST') {
    newQty = trQty; // Sets actual stock directly for adjustment
  }

  if (newQty < 0) {
    return res.status(400).json({ error: `Cannot fulfill OUT transaction. Stock would fall below zero (${newQty}). Current: ${targetItem.currentQty}` });
  }

  targetItem.currentQty = newQty;

  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0];
  const dateStr = now.toISOString().split('T')[0];

  const newTrx: Transaction = {
    id: `TRX-${dateStr.replace(/-/g, '')}-${String(transactions.length + 1).padStart(3, '0')}`,
    type,
    partNumber: targetItem.partNumber,
    qty: type === 'OUT' ? -trQty : (type === 'IN' ? trQty : trQty - targetItem.currentQty),
    user: user || 'admin_budi',
    time: timeStr,
    date: dateStr,
    refDoc: 'DIRECT',
    notes: notes || '',
    supplier: supplier || undefined,
    nopol: nopol || undefined,
    kmUnit: kmUnit ? Number(kmUnit) : undefined,
    alasanAdjust: alasanAdjust || undefined
  };

  transactions.push(newTrx);

  // Dynamic calculation trigger for instant dashboard updating
  const aiStats = calculateAIMinMax(targetItem, transactions);
  targetItem.aiMinStock = aiStats.aiMinStock;
  targetItem.aiMaxStock = aiStats.aiMaxStock;
  targetItem.adu = aiStats.adu;
  targetItem.status = getItemStatusAI(newQty, aiStats.aiMinStock);

  res.json({ success: true, transaction: newTrx, updatedItem: targetItem });
});

// ADVANCED ACTION: Stock Opname (Process Auto-ADJUST)
app.post('/api/stock-opname/adjust', (req, res) => {
  const adjustments: { partNumber: string; actualQty: number; user: string }[] = req.body.adjustments;

  if (!adjustments || !Array.isArray(adjustments)) {
    return res.status(400).json({ error: 'Adjustments array required' });
  }

  const processed: any[] = [];
  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0];
  const dateStr = now.toISOString().split('T')[0];

  adjustments.forEach(adj => {
    const itemIndex = items.findIndex(i => i.partNumber.toLowerCase() === adj.partNumber.toLowerCase());
    if (itemIndex !== -1) {
      const targetItem = items[itemIndex];
      const diff = adj.actualQty - targetItem.currentQty;

      if (diff !== 0) {
        // Register transaction
        const newTrx: Transaction = {
          id: `TRX-${dateStr.replace(/-/g, '')}-${String(transactions.length + 1).padStart(3, '0')}`,
          type: 'ADJUST',
          partNumber: targetItem.partNumber,
          qty: diff,
          user: adj.user || 'spv_agus',
          time: timeStr,
          date: dateStr,
          refDoc: 'STOCK-OPNAME-AUTO',
          notes: `Opname adjustment. System: ${targetItem.currentQty}, Actual: ${adj.actualQty}`
        };

        targetItem.currentQty = adj.actualQty;
        targetItem.status = getItemStatus(adj.actualQty, targetItem.minStock);
        
        transactions.push(newTrx);
        processed.push({ partNumber: targetItem.partNumber, diff, actual: adj.actualQty });
      }
    }
  });

  res.json({ success: true, message: `Processed ${processed.length} adjustments successfully.`, details: processed });
});

// SYSTEM SETTINGS & RESTORE
app.get('/api/settings', (req, res) => res.json(settings));
app.post('/api/settings', (req, res) => {
  settings = { ...settings, ...req.body };
  res.json(settings);
});

// GEMINI AI INTENT: AI STOK & ANALYTICS PREDICTION
app.post('/api/ai-stok/analyze', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key.includes("MY_GEMINI_API_KEY")) {
      // Lazy fallback structure with simulated intelligent analysis if no actual key is configured
      return res.json({
        success: true,
        isDemo: true,
        analysisText: `### 📊 AI STOCK OPTIMIZATION SUMMARY (DEMO MODE)

Please set a valid **GEMINI_API_KEY** in the secrets panel to enable real live API analysis. Here is a simulated, structural inventory optimization audit based on current states:

1. **⚠️ High Risk Stockouts detected:**
   - **PN-8472-A (Hydraulic Valve Assembly)** is currently at **15 / 50 pcs** (30% level). It has a daily consumption velocity of ~1.2 units. Urgent reorder is recommended to avoid assembly line halt!
   - **PN-8472-C (Pneumatic Cylinder)** is at **8 / 10 pcs** (80% level). Stock is approaching safety thresholds quickly.

2. **📈 Consumption Demand Forecast:**
   - **PN-3391-B (Sensor, Proximity Inductive)** maintains high healthy buffer levels (**210 / 100 pcs**), however, based on standard delivery lag cycles, we forecast peak requisition inside 14 days. No immediate order needed.

3. **💡 Recommended Procurement Strategy:**
   - Place PO of **40 units** for **PN-8472-A** immediately.
   - Adjust Min Stock parameter for **PN-88312** to 10 units based on recent storage efficiency parameters.
   - Run localized Cycle Count validation audits twice weekly for high-variance parts like Mechanical elements.`
      });
    }

    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    // Prepare system training context with our live inventory and transactions
    const inventorySnapshot = JSON.stringify(items);
    const transactionHistory = JSON.stringify(transactions.slice(-20));

    const prompt = `You are a professional enterprise warehouse operations expert.
Analyze this warehouse inventory status and recent transaction history.
Provide a highly polished markdown report covering:
1. Critical Alert Audit: Identify items with stock status KRITIS or WARNING and give a clear action plan.
2. Safety Stock Optimization: Recommend reorder points and procurement quantities.
3. Trend & Anomaly Analysis: Identify patterns in transactions (e.g., fast moving categories or stock discrepancies).

Current Inventory Snapshot:
${inventorySnapshot}

Recent Transaction History:
${transactionHistory}

Be precise, structured, and use a professional, executive-grade corporate tone. Write in Indonesian (or English if requested, but preference is Indonesian/Bilingual for readability in Indonesia). Use clean Markdown with headers and bullet points.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({
      success: true,
      isDemo: false,
      analysisText: response.text
    });

  } catch (error: any) {
    console.error("Gemini AI Analysis Error:", error);
    res.status(500).json({ error: "Failed to perform AI prediction analysis.", message: error.message });
  }
});

// --- DATABASE MAINTENANCE (BACKUP & RESTORE) ---

// 1. Download Backup JSON
app.get('/api/database/backup', (req, res) => {
  const dbBackup = {
    items,
    transactions,
    suppliers,
    vehicles,
    uoms,
    users,
    settings
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=WMSystem_Database_Backup_1.0.0.json');
  res.json(dbBackup);
});

// 2. Upload and Restore Backup JSON
app.post('/api/database/restore', (req, res) => {
  try {
    const { items: newItems, transactions: newTransactions, suppliers: newSuppliers, vehicles: newVehicles, uoms: newUoms, settings: newSettings } = req.body;
    
    if (!Array.isArray(newItems) || !Array.isArray(newTransactions)) {
      return res.status(400).json({ success: false, error: "Format backup tidak valid. File harus menyertakan array data items dan transactions." });
    }
    
    items = newItems;
    transactions = newTransactions;
    if (Array.isArray(newSuppliers)) suppliers = newSuppliers;
    if (Array.isArray(newVehicles)) vehicles = newVehicles;
    if (Array.isArray(newUoms)) uoms = newUoms;
    if (newSettings) settings = { ...settings, ...newSettings };
    
    res.json({ success: true, message: "Restorasi basis data berhasil! Semua tabel dan riwayat telah disinkronkan." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "Gagal mengimpor file backup." });
  }
});

// 3. Reset to Initial Seed Parameters
app.post('/api/database/reset-seed', (req, res) => {
  try {
    items = [
      { partNumber: 'PN-8472-A', itemName: 'Hydraulic Valve Assembly', category: 'Mechanical', uom: 'Pcs', minStock: 50, currentQty: 15, status: 'KRITIS' },
      { partNumber: 'PN-1102-X', itemName: 'Bearing, High Speed', category: 'Mechanical', uom: 'Pcs', minStock: 40, currentQty: 42, status: 'WARNING' },
      { partNumber: 'PN-3391-B', itemName: 'Sensor, Proximity Inductive', category: 'Electronics', uom: 'Pcs', minStock: 100, currentQty: 210, status: 'AMAN' },
      { partNumber: 'PN-8472-C', itemName: 'Pneumatic Cylinder', category: 'Mechanical', uom: 'Pcs', minStock: 10, currentQty: 8, status: 'KRITIS' },
      { partNumber: 'PN-5561-D', itemName: 'Control Unit Mainboard', category: 'Electronics', uom: 'Pcs', minStock: 20, currentQty: 85, status: 'AMAN' },
      { partNumber: 'PN-10024', itemName: 'Industrial Servo Motor X-1', category: 'Electronics', uom: 'Pcs', minStock: 15, currentQty: 15, status: 'WARNING' },
      { partNumber: 'PN-88312', itemName: 'Heavy Duty Pallet Rack', category: 'Hardware', uom: 'Unit', minStock: 5, currentQty: 4, status: 'WARNING' },
    ];
    transactions = [
      { id: 'TRX-20231027-001', type: 'IN', partNumber: 'PN-8472-A', qty: 50, user: 'admin_budi', time: '10:45:22', date: '2023-10-27', refDoc: 'PO-88221', notes: 'Initial delivery' },
      { id: 'TRX-20231027-002', type: 'OUT', partNumber: 'PN-3391-B', qty: 12, user: 'op_siti', time: '11:12:05', date: '2023-10-27', refDoc: 'DO-99481', notes: 'Assembly requisition' },
      { id: 'TRX-20231027-003', type: 'ADJUST', partNumber: 'PN-1102-X', qty: -2, user: 'spv_agus', time: '14:30:00', date: '2023-10-27', refDoc: 'OPNAME-OCT', notes: 'Audit discrepancy correction' },
    ];
    suppliers = [
      { id: 'SUP-001', name: 'Global Part Solutions Ltd.', contact: 'John Doe', phone: '+123456789', address: 'Automotive Valley Street No. 42' },
      { id: 'SUP-002', name: 'Electric Corp Systems', contact: 'Sarah Connor', phone: '+987654321', address: 'Silicon Park Rd 5, West Coast' },
      { id: 'SUP-003', name: 'Fastener & Pneumatics World', contact: 'Budi Santoso', phone: '+6281234567', address: 'Kawasan Industri Cikarang Blok B' },
    ];
    vehicles = [
      { id: 'VEH-001', plateNumber: 'B 9876 CA', driver: 'Agus Santoso', type: 'Wingbox Truck', status: 'Available', chassisNumber: 'MHRMF100X99882211', engineNumber: 'ENG-882211', year: 2021 },
      { id: 'VEH-002', plateNumber: 'B 1234 XY', driver: 'Joko Widodo', type: 'CDD Long Box', status: 'In-Use', chassisNumber: 'MHRMF200X77663344', engineNumber: 'ENG-776633', year: 2022 },
      { id: 'VEH-003', plateNumber: 'B 5555 ZZ', driver: 'Slamet Riyadi', type: 'Blind Van', status: 'Maintenance', chassisNumber: 'MHRMF300X55441122', engineNumber: 'ENG-554411', year: 2019 },
    ];
    uoms = [
      { id: 'UOM-001', code: 'Pcs', name: 'Pieces' },
      { id: 'UOM-002', code: 'Unit', name: 'Unit' },
      { id: 'UOM-003', code: 'Box', name: 'Box' },
      { id: 'UOM-004', code: 'Set', name: 'Set' },
      { id: 'UOM-005', code: 'Kg', name: 'Kilogram' },
    ];
    res.json({ success: true, message: "Database berhasil di-restore ke seed awal!" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "Gagal merestore database ke seed awal." });
  }
});

// --- CLIENT MIDDLEWARE (VITE / PRODUCTION STATIC FILES) ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode: Mount Vite's dev server middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Mode: Serve compiled static assets
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
