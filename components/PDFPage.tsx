
import React, { useRef, useEffect, useState } from 'react';
import { PDFPageData, ToolType, Point, ElementRect } from '../types';
import { Eraser, Eye, Image as ImageIcon, Loader2, Sparkles } from 'lucide-react';

interface PDFPageProps {
  data: PDFPageData;
  scale: number;
  currentTool: ToolType;
  onSelectionComplete: (pageIndex: number, cropBase64: string, rect: ElementRect) => void;
  onGenerateBackground: (pageIndex: number) => void;
  onRefineBackground: (pageIndex: number, cropBase64: string) => void;
  isActive: boolean;
  onActivate: () => void;
}

const PDFPage: React.FC<PDFPageProps> = ({ 
  data, 
  scale, 
  currentTool, 
  onSelectionComplete,
  onGenerateBackground,
  onRefineBackground,
  isActive,
  onActivate
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Cache the image objects
  const imageRef = useRef<HTMLImageElement | null>(null);
  const cleanBgRef = useRef<HTMLImageElement | null>(null);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  
  // Toggle between Original and Clean Background
  const [showCleanBackground, setShowCleanBackground] = useState(false);

  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Point | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Point[]>([]);

  // Load Main Image
  useEffect(() => {
    const img = new Image();
    img.src = data.imageUrl;
    img.onload = () => {
      imageRef.current = img;
      setIsImageLoaded(true);
    };
    return () => {
      imageRef.current = null;
      setIsImageLoaded(false);
    };
  }, [data.imageUrl]);

  // Load Clean Background if available
  useEffect(() => {
    if (data.cleanBackgroundUrl) {
      const img = new Image();
      img.src = data.cleanBackgroundUrl;
      img.onload = () => {
        cleanBgRef.current = img;
        setShowCleanBackground(true); // Auto switch to clean bg when ready
      };
    } else {
        cleanBgRef.current = null;
        setShowCleanBackground(false);
    }
  }, [data.cleanBackgroundUrl]);

  // Draw Function
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isImageLoaded || !imageRef.current) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Decision: Draw Original or Clean Background?
    if (showCleanBackground && cleanBgRef.current) {
        ctx.drawImage(cleanBgRef.current, 0, 0, canvas.width, canvas.height);
    } else {
        ctx.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
    }

    // Draw Tool Overlays (Rectangle/Lasso)
    // ENABLE drawing even on clean background to allow Refine/Touch Up
    if (isDrawing || (currentTool !== ToolType.NONE && isDrawing)) {
      ctx.strokeStyle = showCleanBackground ? '#ef4444' : '#2563eb'; // Red for Refine, Blue for Select
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = showCleanBackground ? 'rgba(239, 68, 68, 0.2)' : 'rgba(37, 99, 235, 0.2)';

      if (currentTool === ToolType.SELECT_RECT && startPoint && currentPoint) {
        const x = Math.min(startPoint.x, currentPoint.x);
        const y = Math.min(startPoint.y, currentPoint.y);
        const w = Math.abs(currentPoint.x - startPoint.x);
        const h = Math.abs(currentPoint.y - startPoint.y);
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      } else if (currentTool === ToolType.DRAW_LASSO && lassoPoints.length > 0) {
        ctx.beginPath();
        ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
        for (let i = 1; i < lassoPoints.length; i++) {
          ctx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
        }
        ctx.stroke();
        ctx.closePath();
        ctx.fill();
      }
    }
  }, [isImageLoaded, isDrawing, startPoint, currentPoint, lassoPoints, currentTool, showCleanBackground, data.cleanBackgroundUrl]);


  const getCoords = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (currentTool === ToolType.NONE) {
      onActivate();
      return;
    }

    // Allow drawing on clean background for touch-up
    e.preventDefault();
    setIsDrawing(true);
    const coords = getCoords(e);
    setStartPoint(coords);
    setCurrentPoint(coords);
    if (currentTool === ToolType.DRAW_LASSO) {
      setLassoPoints([coords]);
    }
    onActivate();
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing) return;
    const coords = getCoords(e);
    setCurrentPoint(coords);
    if (currentTool === ToolType.DRAW_LASSO) {
      setLassoPoints(prev => [...prev, coords]);
    }
  };

  const handleMouseUp = async () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentTool === ToolType.NONE) return;

    const canvas = canvasRef.current;
    if (!canvas || !imageRef.current) return; // Ensure we have reference dimensions

    let cropCanvas = document.createElement('canvas');
    let cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) return;

    let x = 0, y = 0, w = 0, h = 0;

    if (currentTool === ToolType.SELECT_RECT && startPoint && currentPoint) {
      x = Math.min(startPoint.x, currentPoint.x);
      y = Math.min(startPoint.y, currentPoint.y);
      w = Math.abs(currentPoint.x - startPoint.x);
      h = Math.abs(currentPoint.y - startPoint.y);
    } else if (currentTool === ToolType.DRAW_LASSO && lassoPoints.length > 0) {
        const xs = lassoPoints.map(p => p.x);
        const ys = lassoPoints.map(p => p.y);
        x = Math.min(...xs);
        y = Math.min(...ys);
        w = Math.max(...xs) - x;
        h = Math.max(...ys) - y;
    }

    if (w < 5 || h < 5) return; // Ignore tiny selections

    cropCanvas.width = w;
    cropCanvas.height = h;

    // SOURCE SELECTION: 
    // If showCleanBackground is true, we are Refine/Touching Up -> Crop from the Clean Bg
    // If false, we are Extracting -> Crop from the Original Image
    const sourceImage = (showCleanBackground && cleanBgRef.current) ? cleanBgRef.current : imageRef.current;
    
    cropCtx.drawImage(sourceImage, x, y, w, h, 0, 0, w, h);
    const cropBase64 = cropCanvas.toDataURL('image/png');

    if (showCleanBackground) {
        // Mode: Manual Touch Up / Refine Background
        onRefineBackground(data.pageIndex, cropBase64);
    } else {
        // Mode: Extract Element
        const normRect: ElementRect = {
            x: x / canvas.width,
            y: y / canvas.height,
            w: w / canvas.width,
            h: h / canvas.height
        };
        onSelectionComplete(data.pageIndex, cropBase64, normRect);
    }

    setStartPoint(null);
    setCurrentPoint(null);
    setLassoPoints([]);
  };

  return (
    <div 
      ref={containerRef}
      className={`relative mb-8 shadow-lg transition-all duration-200 mx-auto w-full max-w-4xl group
        ${isActive ? 'ring-4 ring-blue-500/50' : 'hover:ring-2 hover:ring-blue-200'}`}
      onClick={() => onActivate()}
    >
      {/* Page Header Toolbar */}
      <div className="absolute -top-10 left-0 right-0 flex items-center justify-between px-1">
         <div className="bg-gray-800 text-white text-xs px-3 py-1.5 rounded-t-md font-medium flex items-center gap-2">
            <span>Page {data.pageIndex + 1}</span>
            {data.cleanBackgroundUrl && (
                <span className="bg-green-500 text-white text-[10px] px-1 rounded">Bg Ready</span>
            )}
         </div>
         
         <div className="flex gap-2">
            {data.cleanBackgroundUrl && (
                 <button 
                    onClick={(e) => { e.stopPropagation(); setShowCleanBackground(!showCleanBackground); }}
                    className={`text-xs px-3 py-1.5 rounded-t-md font-medium shadow-sm flex items-center gap-1.5 transition-colors
                        ${showCleanBackground 
                            ? 'bg-blue-600 text-white hover:bg-blue-700' 
                            : 'bg-white text-gray-700 hover:text-blue-600'}`}
                    title="Toggle Original/Clean Background"
                 >
                    {showCleanBackground ? <Eye size={14} /> : <ImageIcon size={14} />}
                    {showCleanBackground ? 'View Original' : 'View Clean Bg'}
                 </button>
            )}

            <button 
                onClick={(e) => { e.stopPropagation(); onGenerateBackground(data.pageIndex); }}
                disabled={data.isGeneratingBackground}
                className={`text-xs px-3 py-1.5 rounded-t-md font-medium shadow-sm flex items-center gap-1.5 transition-colors
                    ${data.isGeneratingBackground 
                        ? 'bg-gray-100 text-gray-400 cursor-wait' 
                        : 'bg-white text-gray-700 hover:text-purple-600 hover:bg-purple-50'
                    }`}
                title="AI Remove Text & Keep Background"
            >
                {data.isGeneratingBackground ? (
                    <>
                        <Loader2 size={14} className="animate-spin" />
                        Cleaning...
                    </>
                ) : (
                    <>
                        <Eraser size={14} />
                        {data.cleanBackgroundUrl ? 'Regenerate Bg' : 'Extract Bg'}
                    </>
                )}
            </button>
         </div>
      </div>

      <div className="relative">
        {showCleanBackground && currentTool !== ToolType.NONE && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-red-100 text-red-700 text-xs px-3 py-1 rounded-full shadow border border-red-200 z-10 pointer-events-none flex items-center gap-1">
                <Sparkles size={12} />
                Touch Up Mode: Draw box to erase leftover artifacts
            </div>
        )}
        <canvas
            ref={canvasRef}
            width={data.width}
            height={data.height}
            className={`w-full h-auto bg-white block rounded-sm
            ${currentTool !== ToolType.NONE ? 'cursor-crosshair' : 'cursor-default'}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        />
      </div>
    </div>
  );
};

export default PDFPage;
