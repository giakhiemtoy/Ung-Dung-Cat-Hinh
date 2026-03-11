
import React, { useRef, useState, useEffect } from 'react';
import { X, Check, Wand2 } from 'lucide-react';
import { Point } from '../types';

interface RefineModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  onConfirm: (cropBase64: string) => void;
  isProcessing: boolean;
}

const RefineModal: React.FC<RefineModalProps> = ({ isOpen, onClose, imageUrl, onConfirm, isProcessing }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Point | null>(null);

  useEffect(() => {
    if (isOpen && imageUrl) {
      const img = new Image();
      img.src = imageUrl;
      img.crossOrigin = "anonymous"; // Handle cross-origin if needed
      img.onload = () => setImage(img);
    } else {
        setImage(null);
        setStartPoint(null);
        setCurrentPoint(null);
    }
  }, [isOpen, imageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    
    // Fit canvas to image aspect ratio but within max dimensions
    const maxWidth = 500;
    const maxHeight = 400;
    let w = image.width;
    let h = image.height;
    
    const scale = Math.min(maxWidth / w, maxHeight / h);
    canvas.width = w * scale;
    canvas.height = h * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw checkered background for transparency reference
    const patternSize = 10;
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#e0e0e0';
    for (let i = 0; i < canvas.width; i += patternSize) {
        for (let j = 0; j < canvas.height; j += patternSize) {
            if ((i / patternSize + j / patternSize) % 2 === 0) {
                ctx.fillRect(i, j, patternSize, patternSize);
            }
        }
    }

    // Draw Image
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    // Draw Selection Box
    if (startPoint && currentPoint) {
        ctx.strokeStyle = '#ef4444'; // Red
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
        
        const x = Math.min(startPoint.x, currentPoint.x);
        const y = Math.min(startPoint.y, currentPoint.y);
        const boxW = Math.abs(currentPoint.x - startPoint.x);
        const boxH = Math.abs(currentPoint.y - startPoint.y);
        
        ctx.fillRect(x, y, boxW, boxH);
        ctx.strokeRect(x, y, boxW, boxH);
    }

  }, [image, startPoint, currentPoint]);

  if (!isOpen) return null;

  const getCoords = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isProcessing) return;
    setIsDrawing(true);
    const coords = getCoords(e);
    setStartPoint(coords);
    setCurrentPoint(coords);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing) return;
    setCurrentPoint(getCoords(e));
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const handleConfirm = () => {
    if (!startPoint || !currentPoint || !canvasRef.current || !image) return;
    
    // UI coordinates (from the scaled down canvas)
    const uiX = Math.min(startPoint.x, currentPoint.x);
    const uiY = Math.min(startPoint.y, currentPoint.y);
    const uiW = Math.abs(currentPoint.x - startPoint.x);
    const uiH = Math.abs(currentPoint.y - startPoint.y);

    if (uiW < 5 || uiH < 5) {
        alert("Selection too small.");
        return;
    }

    // Calculate Ratio to map UI coords back to Original Image coords
    const canvasWidth = canvasRef.current.width;
    const originalWidth = image.width;
    const ratio = originalWidth / canvasWidth;

    const realX = uiX * ratio;
    const realY = uiY * ratio;
    const realW = uiW * ratio;
    const realH = uiH * ratio;

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = realW;
    cropCanvas.height = realH;
    const ctx = cropCanvas.getContext('2d');
    
    // Draw from the ORIGINAL HIGH-RES IMAGE using mapped coordinates
    ctx?.drawImage(image, realX, realY, realW, realH, 0, 0, realW, realH);
    
    const cropBase64 = cropCanvas.toDataURL('image/png');
    onConfirm(cropBase64);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h3 className="font-semibold text-gray-800 flex items-center gap-2">
            <Wand2 size={18} className="text-blue-600" />
            Refine Element
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 flex flex-col items-center bg-gray-100 min-h-[300px] justify-center">
            <p className="text-sm text-gray-500 mb-4 bg-white px-3 py-1 rounded shadow-sm">
                Draw a red box over text or artifacts you want to remove.
            </p>
            <canvas 
                ref={canvasRef}
                className={`shadow-md border border-gray-300 bg-white ${isProcessing ? 'cursor-wait' : 'cursor-crosshair'}`}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
            />
        </div>

        <div className="p-4 border-t border-gray-200 bg-white flex justify-end gap-3">
          <button 
            onClick={onClose} 
            className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-lg transition-colors"
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button 
            onClick={handleConfirm}
            disabled={!startPoint || isProcessing}
            className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 text-white transition-all
                ${!startPoint || isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-md'}`}
          >
             {isProcessing ? 'Refining...' : 'Remove Selected Area'}
             {!isProcessing && <Check size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RefineModal;
