
import React from 'react';
import { ExtractedElement, ExtractedTextData } from '../types';
import { Trash2, Type, Image as ImageIcon, Loader2, Wand2 } from 'lucide-react';

interface SidebarProps {
  elements: ExtractedElement[];
  onRemoveElement: (id: string) => void;
  onRefineElement: (element: ExtractedElement) => void;
  isAnalyzing: boolean;
  pageTextData?: ExtractedTextData;
}

const ExtractionSidebar: React.FC<SidebarProps> = ({ elements, onRemoveElement, onRefineElement, isAnalyzing, pageTextData }) => {
  return (
    <div className="w-80 bg-white border-l border-gray-200 h-[calc(100vh-64px)] overflow-y-auto flex flex-col shadow-xl z-10">
      <div className="p-4 border-b border-gray-100 bg-gray-50">
        <h2 className="font-semibold text-gray-800">Extracted Assets</h2>
        <p className="text-xs text-gray-500 mt-1">Select areas on the PDF to extract.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isAnalyzing && (
          <div className="flex flex-col items-center justify-center p-8 text-blue-600 space-y-2 border-2 border-dashed border-blue-200 rounded-xl bg-blue-50">
            <Loader2 className="animate-spin" size={24} />
            <span className="text-sm font-medium">Processing Selection...</span>
          </div>
        )}

        {elements.length === 0 && !isAnalyzing && (
          <div className="text-center py-10 text-gray-400">
            <ImageIcon className="mx-auto mb-2 opacity-50" size={32} />
            <p className="text-sm">No elements extracted yet.</p>
            <p className="text-xs mt-1">Use the tools to select images.</p>
          </div>
        )}

        {elements.map((el) => (
          <div key={el.id} className="group relative bg-white border border-gray-200 rounded-lg p-2 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded uppercase">
                Page {el.pageIndex + 1}
              </span>
              <div className="flex gap-1">
                <button 
                    onClick={() => onRefineElement(el)}
                    className="text-gray-400 hover:text-blue-500 transition-colors p-1"
                    title="Refine / Remove Text from Element"
                >
                    <Wand2 size={14} />
                </button>
                <button 
                    onClick={() => onRemoveElement(el.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1"
                    title="Delete Element"
                >
                    <Trash2 size={14} />
                </button>
              </div>
            </div>
            
            <div className="aspect-square w-full bg-gray-50 rounded-md overflow-hidden flex items-center justify-center border border-gray-100 mb-2 relative pattern-checkered">
               {/* Checkered pattern for transparency check */}
               <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '10px 10px' }}></div>
               <img src={el.imageUrl} alt="Extracted" className="max-w-full max-h-full object-contain relative z-10" />
            </div>

            <div className="flex items-center gap-2 text-xs text-gray-500">
               <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Processed</span>
               <a href={el.imageUrl} download={`extracted-${el.id}.png`} className="hover:underline hover:text-blue-600">Download</a>
            </div>
          </div>
        ))}
      </div>
      
      {/* Mini Text Preview Panel */}
      <div className="border-t border-gray-200 bg-gray-50 p-4">
         <h3 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
           <Type size={16} /> Text Insights
         </h3>
         {pageTextData ? (
           <div className="text-xs text-gray-600 space-y-2">
             <p className="font-medium text-gray-900 line-clamp-2">{pageTextData.title || "No Title Detected"}</p>
             <ul className="list-disc list-inside space-y-1 pl-1">
               {pageTextData.bodyPoints.slice(0, 3).map((pt, i) => (
                 <li key={i} className="line-clamp-2">{pt}</li>
               ))}
             </ul>
             {pageTextData.bodyPoints.length > 3 && <p className="italic text-gray-400">+{pageTextData.bodyPoints.length - 3} more points</p>}
           </div>
         ) : (
           <p className="text-xs text-gray-400 italic">Select a page to see text analysis...</p>
         )}
      </div>
    </div>
  );
};

export default ExtractionSidebar;
