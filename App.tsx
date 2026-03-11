
import React, { useState, useCallback } from 'react';
import { loadPDF, renderPageToImage } from './services/pdfService';
import { extractObjectFromImage, extractTextFromPage, cleanPageBackground, refineExtractedImage, refineBackground } from './services/geminiService';
import { generateWordDocument } from './services/wordService';
import Toolbar from './components/Toolbar';
import ExtractionSidebar from './components/ExtractionSidebar';
import PDFPage from './components/PDFPage';
import RefineModal from './components/RefineModal';
import ApiKeyModal from './components/ApiKeyModal';
import { PDFPageData, ExtractedElement, ToolType, ElementRect } from './types';
import { v4 as uuidv4 } from 'uuid';

function App() {
  const [pages, setPages] = useState<PDFPageData[]>([]);
  const [extractedElements, setExtractedElements] = useState<ExtractedElement[]>([]);
  const [currentTool, setCurrentTool] = useState<ToolType>(ToolType.NONE);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzingCrop, setIsAnalyzingCrop] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState<number | null>(null);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  // Refine Modal State
  const [refineModalOpen, setRefineModalOpen] = useState(false);
  const [elementToRefine, setElementToRefine] = useState<ExtractedElement | null>(null);
  const [isRefiningElement, setIsRefiningElement] = useState(false);

  React.useEffect(() => {
    const key = localStorage.getItem('gemini_api_key');
    if (!key) {
      setIsApiKeyModalOpen(true);
    }
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setPages([]);
    setExtractedElements([]);
    
    try {
      if (file.type.startsWith('image/')) {
        // Handle Image Upload
        const imageUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });

        const img = new Image();
        img.src = imageUrl;
        await new Promise((resolve) => { img.onload = resolve; });

        const newPage: PDFPageData = {
          pageIndex: 0,
          imageUrl,
          width: img.width,
          height: img.height,
        };
        
        setPages([newPage]);
        setActivePageIndex(0);

        // Extract text in background
        extractTextFromPage(imageUrl).then(textData => {
          setPages(prev => prev.map(p => p.pageIndex === 0 ? { ...p, textData } : p));
        }).catch(console.error);

      } else if (file.type === 'application/pdf') {
        // Handle PDF Upload
        const pdf = await loadPDF(file);
        const newPages: PDFPageData[] = [];

        // Render ALL pages sequentially to avoid UI freezing
        const numPagesToRender = pdf.numPages; 

        for (let i = 1; i <= numPagesToRender; i++) {
          const page = await pdf.getPage(i);
          // Render at a slightly lower scale (1.5) for better performance
          const viewport = page.getViewport({ scale: 1.5 });
          const imageUrl = await renderPageToImage(page, 1.5);
          
          newPages.push({
            pageIndex: i - 1,
            imageUrl,
            width: viewport.width,
            height: viewport.height,
          });

          // Update state incrementally so user sees progress
          setPages([...newPages]);
          if (i === 1) setActivePageIndex(0);

          // Yield to main thread to prevent lag
          await new Promise(r => setTimeout(r, 10));
        }

        // Process text extraction sequentially in the background
        const processTextSequentially = async () => {
          for (let i = 0; i < newPages.length; i++) {
            try {
              const textData = await extractTextFromPage(newPages[i].imageUrl);
              setPages(prev => prev.map(p => p.pageIndex === i ? { ...p, textData } : p));
            } catch (err) {
              console.error(`Failed to extract text for page ${i}`, err);
            }
            // Add a small delay between API calls to avoid rate limits
            await new Promise(r => setTimeout(r, 500));
          }
        };
        processTextSequentially();
      } else {
        alert("Vui lòng tải lên file PDF hoặc Hình ảnh.");
      }
    } catch (error) {
      console.error("Error processing file", error);
      alert("Lỗi xử lý file. Vui lòng thử lại.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSelectionComplete = useCallback(async (pageIndex: number, cropBase64: string, rect: ElementRect) => {
    setIsAnalyzingCrop(true);
    try {
      // Send to Gemini to extract object/remove background
      const processedImageUrl = await extractObjectFromImage(cropBase64);
      
      const newElement: ExtractedElement = {
        id: uuidv4(),
        pageIndex,
        imageUrl: processedImageUrl,
        originalCropUrl: cropBase64,
        rect, // Save coordinates
        type: 'object',
      };

      setExtractedElements(prev => [...prev, newElement]);
    } catch (error) {
      console.error("Extraction failed", error);
      alert("Failed to extract object via AI.");
    } finally {
      setIsAnalyzingCrop(false);
    }
  }, []);

  const handleGenerateBackground = async (pageIndex: number) => {
    const page = pages.find(p => p.pageIndex === pageIndex);
    if (!page) return;

    // Set loading state for specific page
    setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { ...p, isGeneratingBackground: true } : p));

    try {
        const cleanBgUrl = await cleanPageBackground(page.imageUrl);
        setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { 
            ...p, 
            cleanBackgroundUrl: cleanBgUrl,
            isGeneratingBackground: false 
        } : p));
    } catch (error) {
        console.error("Background generation failed", error);
        alert("Failed to generate clean background.");
        setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { ...p, isGeneratingBackground: false } : p));
    }
  };

  const handleRefineBackground = async (pageIndex: number, cropBase64: string) => {
    const page = pages.find(p => p.pageIndex === pageIndex);
    if (!page || !page.cleanBackgroundUrl) return;

    // Use the same loading state indicator
    setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { ...p, isGeneratingBackground: true } : p));

    try {
        // Send the CURRENT clean background and the crop of the artifact to be removed
        const refinedBgUrl = await refineBackground(page.cleanBackgroundUrl, cropBase64);
        
        setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { 
            ...p, 
            cleanBackgroundUrl: refinedBgUrl,
            isGeneratingBackground: false 
        } : p));
    } catch (error) {
        console.error("Background refinement failed", error);
        alert("Failed to refine background.");
        setPages(prev => prev.map(p => p.pageIndex === pageIndex ? { ...p, isGeneratingBackground: false } : p));
    }
  };

  const handleRemoveElement = (id: string) => {
    setExtractedElements(prev => prev.filter(el => el.id !== id));
  };

  const handleOpenRefineElement = (element: ExtractedElement) => {
    setElementToRefine(element);
    setRefineModalOpen(true);
  };

  const handleRefineElementConfirm = async (maskCropBase64: string) => {
    if (!elementToRefine) return;
    setIsRefiningElement(true);
    try {
        const refinedImageUrl = await refineExtractedImage(elementToRefine.imageUrl, maskCropBase64);
        
        // Update the list with the new image
        setExtractedElements(prev => prev.map(el => 
            el.id === elementToRefine.id 
                ? { ...el, imageUrl: refinedImageUrl }
                : el
        ));
        
        setRefineModalOpen(false);
        setElementToRefine(null);
    } catch (error) {
        console.error("Failed to refine element", error);
        alert("Failed to update the element.");
    } finally {
        setIsRefiningElement(false);
    }
  };

  const handleDownloadAllText = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    try {
      await generateWordDocument(pages, 'Extracted_Text.docx');
    } catch (error) {
      console.error("Word export failed", error);
      alert("Failed to export Word document.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-50">
      <Toolbar 
        currentTool={currentTool} 
        setCurrentTool={setCurrentTool} 
        onUpload={handleFileUpload}
        onDownloadAllText={handleDownloadAllText}
        onOpenSettings={() => setIsApiKeyModalOpen(true)}
        isProcessing={isProcessing}
      />
      
      <div className="flex flex-1 overflow-hidden">
        {/* Main Workspace (PDF View) */}
        <div className="flex-1 bg-gray-200/50 overflow-y-auto relative">
          <div className="min-h-full p-4 md:p-8 flex flex-col items-center">
            {pages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[60vh] text-gray-500">
                <div className="w-24 h-24 bg-white rounded-full shadow-sm flex items-center justify-center mb-6">
                  <svg className="w-12 h-12 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                </div>
                <h3 className="text-xl font-bold text-gray-700 mb-2">Tải lên PDF hoặc Hình ảnh</h3>
                <p className="max-w-md text-center text-gray-400">
                  Chuyển đổi trang thành slide, trích xuất hình ảnh nền trong suốt bằng AI, và phân tích cấu trúc văn bản tự động.
                </p>
              </div>
            ) : (
              <div className="w-full max-w-5xl space-y-12 pb-20">
                {pages.map((page) => (
                  <PDFPage
                    key={page.pageIndex}
                    data={page}
                    scale={1.5}
                    currentTool={currentTool}
                    onSelectionComplete={handleSelectionComplete}
                    onGenerateBackground={handleGenerateBackground}
                    onRefineBackground={handleRefineBackground}
                    isActive={activePageIndex === page.pageIndex}
                    onActivate={() => setActivePageIndex(page.pageIndex)}
                  />
                ))}
                
                {pages.length > 0 && (
                  <div className="text-gray-400 text-sm text-center py-4">End of Document</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <ExtractionSidebar 
          elements={extractedElements} 
          onRemoveElement={handleRemoveElement}
          onRefineElement={handleOpenRefineElement}
          isAnalyzing={isAnalyzingCrop}
          pageTextData={activePageIndex !== null ? pages.find(p => p.pageIndex === activePageIndex)?.textData : undefined}
        />
      </div>

      {/* Modals */}
      <RefineModal 
         isOpen={refineModalOpen}
         onClose={() => setRefineModalOpen(false)}
         imageUrl={elementToRefine?.imageUrl || ''}
         onConfirm={handleRefineElementConfirm}
         isProcessing={isRefiningElement}
      />
      <ApiKeyModal 
         isOpen={isApiKeyModalOpen}
         onClose={() => setIsApiKeyModalOpen(false)}
      />
    </div>
  );
}

export default App;
