
import { GoogleGenAI, Type } from "@google/genai";
import { ExtractedTextData } from "../types";

// Initialize Gemini Client
const getAIClient = () => {
  const key = localStorage.getItem('gemini_api_key') || process.env.API_KEY;
  if (!key) throw new Error("Vui lòng nhập Gemini API Key trong phần cài đặt (biểu tượng bánh răng).");
  return new GoogleGenAI({ apiKey: key });
};

/**
 * Extracts the main object from an image crop and attempts to remove the background.
 */
export const extractObjectFromImage = async (base64Image: string): Promise<string> => {
  try {
    const ai = getAIClient();
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64,
            },
          },
          {
            text: 'Task: Extract the main subject from this selection. \nOutput Requirement: Return a PNG with a TRANSPARENT background (Alpha Channel). \n1. Remove the background completely.\n2. If there is text overlaying the object (like labels, page numbers), remove the text intelligently (inpainting) so the object looks clean.\n3. Do NOT add a white or colored background.\n4. Ensure edges are high precision.',
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    console.warn("Gemini did not return an image, using original crop.");
    return base64Image;

  } catch (error) {
    console.error("Error extracting object:", error);
    throw error;
  }
};

/**
 * Removes text and content from a page to create a clean background slide.
 */
export const cleanPageBackground = async (base64Image: string): Promise<string> => {
  try {
    const ai = getAIClient();
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64,
            },
          },
          {
            text: `Task: Convert this presentation slide into a completely BLANK TEMPLATE.

AGGRESSIVE REMOVAL TARGETS:
1. TEXT: Remove ALL titles, paragraphs, page numbers, footers, and headers.
2. LINES & SHAPES: Remove ALL horizontal separators, underlines, table borders, and framing lines that separate content.
3. CHARTS & DATA: Remove ALL pie charts, bar graphs, diagrams, and illustrations.
4. LOGOS: Remove specific logos like "NotebookLM" or company watermarks.

PRESERVATION TARGETS (STRICT):
1. BACKGROUND: Keep the original background color, gradient, texture, and abstract patterns.
2. INTEGRITY: Do NOT change the hue, saturation, or brightness of the background.
3. NO HALLUCINATIONS: Do NOT draw new lines or boxes. If a line looks like a content separator, DELETE IT.

The result must be a pristine, empty background image suitable for a new presentation.`,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image returned for background cleaning");

  } catch (error) {
    console.error("Error cleaning background:", error);
    throw error;
  }
};

/**
 * Refines the background of the full page (Touch Up mode).
 */
export const refineBackground = async (fullPageBase64: string, cropBase64: string): Promise<string> => {
  try {
    const ai = getAIClient();
    const cleanFull = fullPageBase64.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');
    const cleanCrop = cropBase64.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
             text: "Image 1 is the Current Background. Image 2 is a specific area containing unwanted content (lines/text) that must be removed."
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanFull,
            },
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanCrop,
            },
          },
          {
            text: `Task: Background Touch-Up / Magic Eraser.

INSTRUCTIONS:
1. Analyze the crop (Image 2) to identify the specific line, text, or artifact to remove.
2. Locate this area in the full image (Image 1).
3. ERASE the artifact completely.
4. INPAINT using the immediate surrounding background texture.
5. IF IT IS A LINE: Remove it entirely and connect the background above and below seamlessly.
6. STRICT FIDELITY: Do NOT alter colors or details outside the targeted removal area.`,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image returned for refinement");

  } catch (error) {
    console.error("Error refining background:", error);
    throw error;
  }
};

/**
 * Refines an EXTRACTED ELEMENT (Object) by removing specific parts selected by the user.
 */
export const refineExtractedImage = async (elementImageBase64: string, maskCropBase64: string): Promise<string> => {
  try {
    const ai = getAIClient();
    const cleanElement = elementImageBase64.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');
    const cleanMask = maskCropBase64.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: "Image 1 is the Main Object (transparent PNG). Image 2 is a 'Reference Crop' showing a specific artifact on the Main Object that must be removed."
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanElement,
            },
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanMask,
            },
          },
          {
            text: `Task: Precision Inpainting / Magic Eraser.

INSTRUCTIONS:
1. LOCATE the pattern shown in Image 2 (Reference Crop) within Image 1 (Main Object).
2. ERASE only the text/lines/artifact identified by that crop.
3. INPAINT the erased area to match the surface texture of the object.
4. CRITICAL: PRESERVE INTEGRITY. 
   - Do NOT resize the image.
   - Do NOT change the colors, lighting, or white balance of the rest of the object. 
   - The output MUST be pixel-perfect identical to the input, except for the erased area.
5. KEEP TRANSPARENCY: The background must remain transparent.`,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image returned for element refinement");
  } catch (error) {
    console.error("Error refining element:", error);
    throw error;
  }
};

/**
 * Extracts structured text from a full PDF page image for slide generation.
 */
export const extractTextFromPage = async (base64Image: string): Promise<ExtractedTextData> => {
  try {
    const ai = getAIClient();
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64,
            },
          },
          {
            text: 'Analyze this slide image. Extract the text exactly as it appears. \n1. Identify the Main Title.\n2. Extract all body text, bullet points, or paragraphs verbatim. \n3. Do NOT summarize, do NOT abbreviate. Keep the full content.\n\nReturn a pure JSON object (no markdown) with keys "title" (string) and "bodyPoints" (array of strings).',
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            bodyPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No text response from Gemini");

    const cleanedText = text.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleanedText) as ExtractedTextData;

  } catch (error) {
    console.error("Error extracting text:", error);
    return { title: "", bodyPoints: [] };
  }
};
