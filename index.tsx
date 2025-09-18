/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import {GoogleGenAI, Type} from '@google/genai';

// --- TYPE DEFINITIONS ---
interface Flashcard {
  term: string;
  definition: string;
}

interface MindmapSection {
  id: string;
  title: string;
  content: string;
  imagePrompt: string;
}

interface MindmapChart {
  title: string;
  sections: MindmapSection[];
}

// --- DOM ELEMENT SELECTION ---
// Common
const errorMessage = document.getElementById('errorMessage') as HTMLDivElement;
const ai = new GoogleGenAI({apiKey: process.env.API_KEY});

// Tabs
const flashcardTab = document.getElementById('flashcardTab') as HTMLButtonElement;
const mindmapTab = document.getElementById('mindmapTab') as HTMLButtonElement;
const flashcardContent = document.getElementById('flashcardContent') as HTMLDivElement;
const mindmapContent = document.getElementById('mindmapContent') as HTMLDivElement;

// Flashcard Generator
const topicInput = document.getElementById('topicInput') as HTMLTextAreaElement;
const generateButton = document.getElementById('generateButton') as HTMLButtonElement;
const flashcardsContainer = document.getElementById('flashcardsContainer') as HTMLDivElement;

// Mindmap Illustrator
const uploadScreen = document.getElementById('uploadScreen') as HTMLDivElement;
const loadingScreen = document.getElementById('loadingScreen') as HTMLDivElement;
const resultsScreen = document.getElementById('resultsScreen') as HTMLDivElement;
const previewScreen = document.getElementById('previewScreen') as HTMLDivElement;
const dropZone = document.getElementById('dropZone') as HTMLDivElement;
const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const imagePreview = document.getElementById('imagePreview') as HTMLImageElement;
const fileNameElement = document.getElementById('fileName') as HTMLParagraphElement;
const loadingMessage = document.getElementById('loadingMessage') as HTMLParagraphElement;
const mindmapFlashcardsContainer = document.getElementById('mindmapFlashcardsContainer') as HTMLDivElement;
const generateChartButton = document.getElementById('generateChartButton') as HTMLButtonElement;
const startOverButton = document.getElementById('startOverButton') as HTMLButtonElement;
const startOverResultsButton = document.getElementById('startOverResultsButton') as HTMLButtonElement;

// --- STATE MANAGEMENT ---
let uploadedFile: File | null = null;

// --- HELPER FUNCTIONS ---
function clearError() {
  errorMessage.textContent = '';
}

function showError(message: string) {
  errorMessage.textContent = message;
}

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
        };
        reader.onerror = error => reject(error);
    });
}


// --- TAB SWITCHING LOGIC ---
function switchTab(activeTab: 'flashcard' | 'mindmap') {
  clearError();
  if (activeTab === 'flashcard') {
    flashcardTab.classList.add('active');
    flashcardTab.setAttribute('aria-selected', 'true');
    mindmapTab.classList.remove('active');
    mindmapTab.setAttribute('aria-selected', 'false');

    flashcardContent.hidden = false;
    flashcardContent.classList.add('active');
    mindmapContent.hidden = true;
    mindmapContent.classList.remove('active');
  } else {
    mindmapTab.classList.add('active');
    mindmapTab.setAttribute('aria-selected', 'true');
    flashcardTab.classList.remove('active');
    flashcardTab.setAttribute('aria-selected', 'false');

    mindmapContent.hidden = false;
    mindmapContent.classList.add('active');
    flashcardContent.hidden = true;
    flashcardContent.classList.remove('active');
  }
}

flashcardTab.addEventListener('click', () => switchTab('flashcard'));
mindmapTab.addEventListener('click', () => switchTab('mindmap'));


// --- FLASHCARD GENERATOR LOGIC ---
generateButton.addEventListener('click', async () => {
  const topic = topicInput.value.trim();
  if (!topic) {
    showError('Please enter a topic or some terms and definitions.');
    flashcardsContainer.textContent = '';
    return;
  }

  clearError();
  flashcardsContainer.innerHTML = '<div class="spinner"></div>';
  generateButton.disabled = true;

  try {
    const prompt = `Generate a list of flashcards for the topic of "${topic}". Each flashcard should have a term and a concise definition. Format the output as a list of "Term: Definition" pairs, with each pair on a new line. Ensure terms and definitions are distinct and clearly separated by a single colon. Here's an example output:
    Hello: Hola
    Goodbye: Adiós`;
    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    const responseText = result.text ?? '';
    flashcardsContainer.innerHTML = '';

    if (responseText) {
      const flashcards: Flashcard[] = responseText
        .split('\n')
        .map((line) => {
          const parts = line.split(':');
          if (parts.length >= 2 && parts[0].trim()) {
            const term = parts[0].trim();
            const definition = parts.slice(1).join(':').trim();
            if (definition) return {term, definition};
          }
          return null;
        })
        .filter((card): card is Flashcard => card !== null);

      if (flashcards.length > 0) {
        flashcards.forEach((flashcard) => {
          const cardDiv = document.createElement('div');
          cardDiv.classList.add('flashcard');
          cardDiv.setAttribute('role', 'button');
          cardDiv.setAttribute('tabindex', '0');
          cardDiv.setAttribute('aria-label', `Flashcard for ${flashcard.term}. Click to flip.`);
          cardDiv.innerHTML = `
            <div class="flashcard-inner">
              <div class="flashcard-front">
                <div class="term">${flashcard.term}</div>
              </div>
              <div class="flashcard-back">
                <div class="definition">${flashcard.definition}</div>
              </div>
            </div>`;
          flashcardsContainer.appendChild(cardDiv);
          cardDiv.addEventListener('click', () => cardDiv.classList.toggle('flipped'));
          cardDiv.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              cardDiv.classList.toggle('flipped');
            }
          });
        });
      } else {
        showError('No valid flashcards could be generated. Please try a different topic.');
      }
    } else {
      showError('Failed to generate flashcards. Please try again.');
    }
  } catch (error: unknown) {
    console.error('Error generating content:', error);
    const detailedError = (error as Error)?.message || 'An unknown error occurred';
    showError(`An error occurred: ${detailedError}`);
    flashcardsContainer.textContent = '';
  } finally {
    generateButton.disabled = false;
  }
});


// --- MINDMAP ILLUSTRATOR LOGIC ---
function handleFile(file: File) {
  clearError();
  if (file.type !== 'image/png') {
    showError('Invalid file type. Please upload a PNG image.');
    return;
  }
  uploadedFile = file;
  imagePreview.src = URL.createObjectURL(file);
  fileNameElement.textContent = file.name;
  dropZone.style.display = 'none';
  previewScreen.style.display = 'flex';
}

function resetMindmapState() {
    clearError();
    uploadedFile = null;
    fileInput.value = ''; // Reset file input
    dropZone.style.display = 'block';
    previewScreen.style.display = 'none';
    uploadScreen.style.display = 'block';
    loadingScreen.style.display = 'none';
    resultsScreen.style.display = 'none';
    mindmapFlashcardsContainer.innerHTML = '';
}

// Event Listeners for file input
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer?.files?.[0]) {
        handleFile(e.dataTransfer.files[0]);
    }
});
fileInput.addEventListener('change', () => {
    if (fileInput.files?.[0]) {
        handleFile(fileInput.files[0]);
    }
});

startOverButton.addEventListener('click', resetMindmapState);
startOverResultsButton.addEventListener('click', resetMindmapState);

// Main generation logic
generateChartButton.addEventListener('click', async () => {
    if (!uploadedFile) {
        showError('Please upload a file first.');
        return;
    }
    clearError();
    uploadScreen.style.display = 'none';
    loadingScreen.style.display = 'flex';
    resultsScreen.style.display = 'none';
    generateChartButton.disabled = true;

    try {
        // Step 1: Analyze mindmap and get content structure
        loadingMessage.textContent = 'Analyzing your mindmap...';
        const base64Image = await fileToBase64(uploadedFile);
        const imagePart = { inlineData: { mimeType: 'image/png', data: base64Image } };
        const textPart = { text: 'You are a creative educator for children (ages 6-10). Analyze this mindmap image and extract the key concepts. Transform the content into a set of flashcards. Follow the provided JSON schema precisely, ensuring each section has a unique ID like "section-1", "section-2", etc.' };
        const schema = {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  imagePrompt: { type: Type.STRING }
                },
                required: ['id', 'title', 'content', 'imagePrompt']
              }
            }
          },
          required: ['title', 'sections']
        };
        const contentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [imagePart, textPart] },
            config: { responseMimeType: 'application/json', responseSchema: schema }
        });
        const chartData: MindmapChart = JSON.parse(contentResponse.text);

        // Step 2: Generate images for each section sequentially to avoid rate limiting
        const imagesBase64: string[] = [];
        for (let i = 0; i < chartData.sections.length; i++) {
            const section = chartData.sections[i];
            loadingMessage.textContent = `Creating illustration ${i + 1} of ${chartData.sections.length}...`;

            const imageResult = await ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: `A clear, simple, and engaging educational illustration for a child, in a friendly cartoon style. ${section.imagePrompt}`,
                config: { numberOfImages: 1, outputMimeType: 'image/png', aspectRatio: '1:1' }
            });
            imagesBase64.push(imageResult.generatedImages[0].image.imageBytes);
        }

        // Step 3: Render the final flashcards
        loadingMessage.textContent = 'Building your flashcards...';
        renderMindmapFlashcards(chartData, imagesBase64);

        loadingScreen.style.display = 'none';
        resultsScreen.style.display = 'block';

    } catch (error) {
        console.error("Flashcard generation failed:", error);
        showError(`An error occurred during generation: ${(error as Error).message}. Please try again.`);
        resetMindmapState(); // Go back to upload screen on error
    } finally {
        generateChartButton.disabled = false;
    }
});

function renderMindmapFlashcards(data: MindmapChart, imagesBase64: string[]) {
    mindmapFlashcardsContainer.innerHTML = ''; // Clear previous results
    data.sections.forEach((section, index) => {
        const cardDiv = document.createElement('div');
        cardDiv.classList.add('flashcard', 'flashcard-with-image');
        cardDiv.setAttribute('role', 'button');
        cardDiv.setAttribute('tabindex', '0');
        cardDiv.setAttribute('aria-label', `Flashcard for ${section.title}. Click to flip.`);
        cardDiv.innerHTML = `
            <div class="flashcard-inner">
              <div class="flashcard-front">
                <img class="flashcard-image" src="data:image/png;base64,${imagesBase64[index]}" alt="Illustration for ${section.title}" />
                <div class="term">${section.title}</div>
              </div>
              <div class="flashcard-back">
                <div class="definition">${section.content}</div>
              </div>
            </div>`;
        mindmapFlashcardsContainer.appendChild(cardDiv);
        cardDiv.addEventListener('click', () => cardDiv.classList.toggle('flipped'));
        cardDiv.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                cardDiv.classList.toggle('flipped');
            }
        });
    });
}