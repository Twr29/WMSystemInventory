import { useState, useRef, useEffect } from "react";
import { X, Palette, Type, Eraser, Check } from "lucide-react";

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (signatureDataUrl: string) => void;
  initialSignature?: string;
  userName: string;
}

export default function SignatureModal({ isOpen, onClose, onSave, initialSignature, userName }: SignatureModalProps) {
  const [activeTab, setActiveTab] = useState<"draw" | "type">("draw");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [typedName, setTypedName] = useState(userName);
  const [selectedStyle, setSelectedStyle] = useState<number>(0);

  // Cursive fonts styling options for Type tab
  const fontStyles = [
    "font-family: 'Great Vibes', 'Brush Script MT', 'Dancing Script', cursive; font-size: 32px;",
    "font-family: 'Alex Brush', 'Caveat', 'Playball', cursive; font-size: 36px;",
    "font-family: 'Pacifico', 'Satisfy', 'Yellowtail', cursive; font-size: 28px;",
  ];

  // Initialize Canvas
  useEffect(() => {
    if (isOpen && activeTab === "draw" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Clear and set background transparent
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#0f172a"; // slate-900
        ctx.lineWidth = 3;
        
        // Load initial signature if exists
        if (initialSignature) {
          const img = new Image();
          img.src = initialSignature;
          img.onload = () => {
            ctx.drawImage(img, 0, 0);
          };
        }
      }
    }
  }, [isOpen, activeTab, initialSignature]);

  if (!isOpen) return null;

  // --- Drawing logic ---
  const getCoordinates = (e: any) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    // Check if touch event
    if (e.touches && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    
    // Mouse event
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e: any) => {
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      setIsDrawing(true);
    }
  };

  const draw = (e: any) => {
    if (!isDrawing) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // --- Save signature logic ---
  const handleSaveSignature = () => {
    if (activeTab === "draw" && canvasRef.current) {
      const canvas = canvasRef.current;
      
      // Check if canvas is empty
      const isBlank = isCanvasBlank(canvas);
      if (isBlank) {
        alert("Silakan gambar tanda tangan Anda terlebih dahulu.");
        return;
      }
      
      const dataUrl = canvas.toDataURL("image/png");
      onSave(dataUrl);
      onClose();
    } else if (activeTab === "type") {
      // Create offscreen canvas to render text as image
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 150;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Style selection mapping
        let fontName = "cursive";
        if (selectedStyle === 0) fontName = "Brush Script MT, cursive";
        else if (selectedStyle === 1) fontName = "Georgia, serif";
        else if (selectedStyle === 2) fontName = "Courier New, monospace";
        
        ctx.font = `italic bold 32px ${fontName}`;
        ctx.fillStyle = "#0f172a"; // slate-900
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        
        // Draw elegant decorative underline
        ctx.fillText(typedName || userName, canvas.width / 2, canvas.height / 2 - 10);
        
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(50, canvas.height / 2 + 25);
        ctx.lineTo(350, canvas.height / 2 + 25);
        ctx.stroke();
        
        const dataUrl = canvas.toDataURL("image/png");
        onSave(dataUrl);
        onClose();
      }
    }
  };

  // Helper helper to detect empty canvas
  const isCanvasBlank = (canvas: HTMLCanvasElement) => {
    const blank = document.createElement("canvas");
    blank.width = canvas.width;
    blank.height = canvas.height;
    return canvas.toDataURL() === blank.toDataURL();
  };

  return (
    <div className="fixed inset-0 bg-black/55 flex items-center justify-center p-4 z-50 animate-fade-in font-sans">
      <div className="bg-white border border-outline-variant shadow-2xl rounded-2xl max-w-md w-full p-6 relative animate-scale-up space-y-4">
        
        {/* Header */}
        <div className="flex justify-between items-center border-b border-outline-variant/40 pb-3">
          <div>
            <h3 className="font-display text-sm font-black text-on-surface uppercase tracking-wider">Tanda Tangan Digital</h3>
            <p className="text-[10px] text-outline font-medium mt-0.5">Tambahkan tanda tangan autentik untuk laporan cetak</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg border border-outline-variant hover:bg-slate-50 text-outline hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab("draw")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
              activeTab === "draw" 
                ? "bg-white text-primary shadow-xs" 
                : "text-outline hover:text-on-surface"
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Gambar Bebas</span>
          </button>
          <button 
            onClick={() => setActiveTab("type")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
              activeTab === "type" 
                ? "bg-white text-primary shadow-xs" 
                : "text-outline hover:text-on-surface"
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Ketik Otomatis</span>
          </button>
        </div>

        {/* Workspace */}
        {activeTab === "draw" ? (
          <div className="space-y-3">
            <div className="border border-outline-variant rounded-xl bg-slate-50 overflow-hidden relative group">
              <canvas
                ref={canvasRef}
                width={400}
                height={160}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full bg-white block cursor-crosshair touch-none"
              />
              <button 
                onClick={clearCanvas}
                className="absolute bottom-3 right-3 p-1.5 bg-white/90 border border-outline-variant rounded-lg hover:bg-slate-50 text-error shadow-sm cursor-pointer hover:scale-105 transition-transform"
                title="Bersihkan"
              >
                <Eraser className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[9px] text-center text-outline font-medium">Gunakan mouse, trackpad, atau layar sentuh untuk menggambar tanda tangan Anda.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-outline block">Nama Tanda Tangan</label>
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface focus:outline-none font-bold"
                placeholder="Masukkan nama Anda..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-outline block">Pilih Style Cursive</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { name: "Cursive Bold", style: "font-serif italic font-bold" },
                  { name: "Serif Formal", style: "font-serif italic" },
                  { name: "Classic Mono", style: "font-mono italic" }
                ].map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedStyle(idx)}
                    className={`p-3 border rounded-xl text-center flex flex-col items-center justify-center cursor-pointer transition-all ${
                      selectedStyle === idx 
                        ? "border-primary bg-primary/5 text-primary" 
                        : "border-outline-variant bg-slate-50 text-on-surface-variant hover:bg-slate-100"
                    }`}
                  >
                    <span className={`text-[13px] tracking-wide block truncate max-w-full ${item.style}`}>{typedName || "Sign"}</span>
                    <span className="text-[8px] text-outline font-semibold mt-1 font-mono">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex gap-3 border-t border-outline-variant/40 pt-4">
          <button
            onClick={onClose}
            className="flex-1 py-2 border border-outline-variant text-on-surface hover:bg-slate-50 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            onClick={handleSaveSignature}
            className="flex-1 py-2 bg-primary text-on-primary hover:bg-primary-container font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
          >
            <Check className="w-4 h-4" />
            <span>Simpan</span>
          </button>
        </div>

      </div>
    </div>
  );
}
