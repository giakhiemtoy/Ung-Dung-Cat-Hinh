
import { PDFPageData, ExtractedElement } from '../types';

// NOTE: In a real production app, these should be in environment variables.
// You MUST replace this with your own Google Cloud Client ID enabled for Drive and Slides API.
// Go to console.cloud.google.com -> APIs & Services -> Credentials -> Create OAuth Client ID (Web App)
// The Client ID is now loaded from localStorage via setGlobalClientId/hasValidClientId helper functions in this file.

// Storage key for persisting the ID
const STORAGE_KEY = 'google_slides_client_id';

// Initialize variable from storage
let CLIENT_ID = localStorage.getItem(STORAGE_KEY) || '';

const API_KEY = ''; // Optional
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/presentations';

let tokenClient: any;
let gapiInited = false;
let gisInited = false;

// New Function to set Client ID dynamically
export const setGlobalClientId = (id: string) => {
    CLIENT_ID = id;
    localStorage.setItem(STORAGE_KEY, id);
    // Re-initialize token client with new ID if scripts are loaded
    if (gisInited && (window as any).google) {
        // @ts-ignore
        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: '', 
        });
    }
};

export const hasValidClientId = (): boolean => {
    return !!CLIENT_ID && CLIENT_ID.length > 0;
};

export const initGoogleApi = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (gapiInited && gisInited) {
        resolve();
        return;
    }

    const script1 = document.createElement('script');
    script1.src = 'https://apis.google.com/js/api.js';
    script1.onload = () => {
        // @ts-ignore
        gapi.load('client', async () => {
            // @ts-ignore
            await gapi.client.init({
                discoveryDocs: [
                    'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest',
                    'https://slides.googleapis.com/$discovery/rest?version=v1'
                ],
            });
            gapiInited = true;
            if (gisInited) resolve();
        });
    };
    document.body.appendChild(script1);

    const script2 = document.createElement('script');
    script2.src = 'https://accounts.google.com/gsi/client';
    script2.onload = () => {
        // If we already have a Client ID, init the token client immediately
        if (CLIENT_ID) {
            // @ts-ignore
            tokenClient = google.accounts.oauth2.initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPES,
                callback: '', 
            });
        }
        gisInited = true;
        if (gapiInited) resolve();
    };
    document.body.appendChild(script2);
  });
};

const getToken = (): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (!CLIENT_ID) return reject({ type: 'MISSING_CLIENT_ID', message: "Client ID not configured" });
        
        // If scripts loaded but tokenClient wasn't init yet
        if (!tokenClient && gisInited && (window as any).google) {
             // @ts-ignore
             tokenClient = google.accounts.oauth2.initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPES,
                callback: '', 
            });
        }

        if (!tokenClient) return reject({ message: "Google API not fully initialized." });
        
        tokenClient.callback = async (resp: any) => {
            if (resp.error) {
                reject(resp);
            }
            resolve();
        };

        // Check if we have a valid token
        // @ts-ignore
        if (gapi.client.getToken() === null) {
            tokenClient.requestAccessToken({ prompt: 'consent' });
        } else {
            tokenClient.requestAccessToken({ prompt: '' });
        }
    });
};

const base64ToBlob = (base64: string): Blob => {
    const parts = base64.split(';base64,');
    const contentType = parts[0].split(':')[1];
    const raw = window.atob(parts[1]);
    const rawLength = raw.length;
    const uInt8Array = new Uint8Array(rawLength);
    for (let i = 0; i < rawLength; ++i) {
        uInt8Array[i] = raw.charCodeAt(i);
    }
    return new Blob([uInt8Array], { type: contentType });
};

const uploadImageToDrive = async (base64Data: string, filename: string): Promise<string> => {
    const blob = base64ToBlob(base64Data);
    const metadata = {
        name: filename,
        mimeType: blob.type,
    };

    const formData = new FormData();
    formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    formData.append('file', blob);

    // @ts-ignore
    const accessToken = gapi.client.getToken().access_token;

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
        body: formData,
    });
    
    const data = await response.json();
    return data.id;
};


export const publishToGoogleSlides = async (
    pages: PDFPageData[],
    extractedElements: ExtractedElement[],
    title: string = 'AI Generated Presentation'
): Promise<string> => {
    try {
        await getToken();
        
        // 1. Create a blank presentation
        // @ts-ignore
        const createRes = await gapi.client.slides.presentations.create({
            title: title,
        });
        const presentationId = createRes.result.presentationId;

        // 2. Prepare Batch Requests
        const requests: any[] = [];
        const sortedPages = [...pages].sort((a, b) => a.pageIndex - b.pageIndex);
        
        const SLIDE_WIDTH_PT = 720; 
        const SLIDE_HEIGHT_PT = 405;

        for (let i = 0; i < sortedPages.length; i++) {
            const page = sortedPages[i];
            const pageId = `page_${i}`; 

            // Create slides
            if (i === 0) {
                 requests.push({
                    createSlide: {
                        objectId: pageId,
                        slideLayoutReference: { predefinedLayout: 'BLANK' },
                        insertionIndex: 0 
                    }
                });
            } else {
                 requests.push({
                    createSlide: {
                        objectId: pageId,
                        slideLayoutReference: { predefinedLayout: 'BLANK' },
                        insertionIndex: i
                    }
                });
            }

            // Upload & Set Background
            const bgBase64 = page.cleanBackgroundUrl || page.imageUrl;
            const bgFileId = await uploadImageToDrive(bgBase64, `bg_page_${i}.png`);
            
            requests.push({
                updatePageProperties: {
                    objectId: pageId,
                    pageProperties: {
                        pageBackgroundFill: {
                            stretchedPictureFill: {
                                contentUrl: `https://drive.google.com/uc?export=view&id=${bgFileId}`
                            }
                        }
                    },
                    fields: 'pageBackgroundFill'
                }
            });

            // Add Text (Title)
            if (page.textData?.title) {
                const titleId = `title_${i}`;
                requests.push({
                    createShape: {
                        objectId: titleId,
                        shapeType: 'TEXT_BOX',
                        elementProperties: {
                            pageObjectId: pageId,
                            size: { width: { magnitude: 650, unit: 'PT' }, height: { magnitude: 60, unit: 'PT' } },
                            transform: { scaleX: 1, scaleY: 1, translateX: 35, translateY: 20, unit: 'PT' }
                        }
                    }
                });
                requests.push({
                    insertText: {
                        objectId: titleId,
                        text: page.textData.title,
                        insertionIndex: 0
                    }
                });
                requests.push({
                    updateTextStyle: {
                        objectId: titleId,
                        style: { fontSize: { magnitude: 24, unit: 'PT' }, bold: true },
                        fields: 'fontSize,bold'
                    }
                });
            }

            // Add Text (Body Points)
            if (page.textData?.bodyPoints && page.textData.bodyPoints.length > 0) {
                const bodyId = `body_${i}`;
                const bodyText = page.textData.bodyPoints.join('\n');
                
                requests.push({
                    createShape: {
                        objectId: bodyId,
                        shapeType: 'TEXT_BOX',
                        elementProperties: {
                            pageObjectId: pageId,
                            size: { width: { magnitude: 650, unit: 'PT' }, height: { magnitude: 250, unit: 'PT' } },
                            transform: { scaleX: 1, scaleY: 1, translateX: 35, translateY: 90, unit: 'PT' }
                        }
                    }
                });
                requests.push({
                    insertText: {
                        objectId: bodyId,
                        text: bodyText,
                        insertionIndex: 0
                    }
                });
                
                // Format text with bullets (simplified via Paragraph style if possible, but basic API usage here)
                // We'll just set font size and color
                requests.push({
                    updateTextStyle: {
                        objectId: bodyId,
                        style: { fontSize: { magnitude: 14, unit: 'PT' }, foregroundColor: { opaqueColor: { rgbColor: { red: 0.3, green: 0.3, blue: 0.3 } } } },
                        fields: 'fontSize,foregroundColor'
                    }
                });
            }

            // Add Elements
            const pageElements = extractedElements.filter(el => el.pageIndex === page.pageIndex);
            for (const el of pageElements) {
                const elFileId = await uploadImageToDrive(el.imageUrl, `element_${el.id}.png`);
                const elementObjectId = `el_${el.id}`;

                requests.push({
                    createImage: {
                        objectId: elementObjectId,
                        url: `https://drive.google.com/uc?export=view&id=${elFileId}`,
                        elementProperties: {
                            pageObjectId: pageId,
                            size: {
                                width: { magnitude: el.rect.w * SLIDE_WIDTH_PT, unit: 'PT' },
                                height: { magnitude: el.rect.h * SLIDE_HEIGHT_PT, unit: 'PT' }
                            },
                            transform: {
                                scaleX: 1, scaleY: 1,
                                translateX: el.rect.x * SLIDE_WIDTH_PT,
                                translateY: el.rect.y * SLIDE_HEIGHT_PT,
                                unit: 'PT'
                            }
                        }
                    }
                });
            }
        }

        // Execute Batch Update
        // @ts-ignore
        await gapi.client.slides.presentations.batchUpdate({
            presentationId: presentationId,
            resource: {
                requests: requests
            }
        });

        return `https://docs.google.com/presentation/d/${presentationId}/edit`;

    } catch (error) {
        throw error;
    }
};
