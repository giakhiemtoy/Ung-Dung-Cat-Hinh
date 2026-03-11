
import React from 'react';
import { MousePointer2, BoxSelect, Pencil, FileText, Upload, Settings } from 'lucide-react';
import { ToolType } from '../types';

interface ToolbarProps {
  currentTool: ToolType;
  setCurrentTool: (t: ToolType) => void;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadAllText: () => void;
  onOpenSettings: () => void;
  isProcessing: boolean;
}

const Toolbar: React.FC<ToolbarProps> = ({ currentTool, setCurrentTool, onUpload, onDownloadAllText, onOpenSettings, isProcessing }) => {
  return (
    <div className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-20 sticky top-0">
      <div className="flex items-center space-x-4">
        <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <span className="text-blue-600">Ứng Dụng</span> Cắt Hình
        </h1>
        <div className="h-6 w-px bg-gray-300 mx-2" />
        
        <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 text-blue-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors text-sm font-medium">
          <Upload size={16} />
          Tải lên (PDF/Ảnh)
          <input type="file" accept="application/pdf,image/*" className="hidden" onChange={onUpload} />
        </label>
      </div>

      <div className="flex items-center space-x-2 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => setCurrentTool(ToolType.NONE)}
          className={`p-2 rounded-md transition-all ${currentTool === ToolType.NONE ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
          title="Pan / Scroll"
        >
          <MousePointer2 size={20} />
        </button>
        <button
          onClick={() => setCurrentTool(ToolType.SELECT_RECT)}
          className={`p-2 rounded-md transition-all ${currentTool === ToolType.SELECT_RECT ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
          title="Select Area (Rectangle)"
        >
          <BoxSelect size={20} />
        </button>
        <button
          onClick={() => setCurrentTool(ToolType.DRAW_LASSO)}
          className={`p-2 rounded-md transition-all ${currentTool === ToolType.DRAW_LASSO ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
          title="Draw Selection (Lasso)"
        >
          <Pencil size={20} />
        </button>
      </div>

      <div className="flex items-center space-x-2">
        {/* Settings */}
        <button
          onClick={onOpenSettings}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          title="Cài đặt API Key"
        >
          <Settings size={20} />
        </button>

        {/* Download All Text */}
        <button
          onClick={onDownloadAllText}
          disabled={isProcessing}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-white font-medium shadow-md transition-all text-sm
            ${isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'}`}
          title="Tải toàn bộ văn bản (Word)"
        >
          {isProcessing ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <FileText size={16} />
          )}
          Tải Text
        </button>
      </div>
    </div>
  );
};

export default Toolbar;
