import Tesseract from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.mjs",
  import.meta.url
).toString();

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const TEXT_MODEL = "llama-3.3-70b-versatile";

/**
 * Convert a PDF file to an array of image blobs (one per page)
 */
async function pdfToImages(file, onProgress) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;
  const images = [];

  for (let i = 1; i <= Math.min(totalPages, 5); i++) {
    if (onProgress) onProgress(`Converting PDF page ${i}/${Math.min(totalPages, 5)}...`);
    const page = await pdf.getPage(i);
    const scale = 2.0; // High res for better OCR
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");

    await page.render({ canvasContext: ctx, viewport }).promise;

    // Convert canvas to blob
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    images.push(blob);
  }

  return { images, totalPages };
}

/**
 * Run OCR on an image blob using Tesseract.js
 */
async function ocrImage(imageBlob, onProgress) {
  const imageUrl = URL.createObjectURL(imageBlob);
  try {
    const result = await Tesseract.recognize(imageUrl, "eng", {
      logger: (info) => {
        if (info.status === "recognizing text" && onProgress) {
          onProgress(Math.round(info.progress * 100));
        }
      },
    });
    URL.revokeObjectURL(imageUrl);
    return {
      text: result.data.text,
      confidence: result.data.confidence,
      words: result.data.words?.length || 0,
      lines: result.data.lines?.length || 0,
    };
  } catch (err) {
    URL.revokeObjectURL(imageUrl);
    throw new Error("OCR failed: " + err.message);
  }
}

/**
 * Step 1: Run OCR on the uploaded file (image or PDF)
 * For PDFs: converts pages to images first, then runs OCR on each page
 * Returns extracted text + OCR confidence
 */
export async function runOCR(file, onProgress, onStageUpdate) {
  const isPDF = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");

  if (!isPDF && !isImage) {
    throw new Error(
      "Please upload an image (JPG, PNG, WEBP) or PDF file of the certificate."
    );
  }

  if (isImage) {
    // Direct image OCR
    if (onStageUpdate) onStageUpdate("Running OCR on image...");
    const imageUrl = URL.createObjectURL(file);
    try {
      const result = await Tesseract.recognize(imageUrl, "eng", {
        logger: (info) => {
          if (info.status === "recognizing text" && onProgress) {
            onProgress(Math.round(info.progress * 100));
          }
        },
      });
      URL.revokeObjectURL(imageUrl);
      return {
        text: result.data.text,
        confidence: result.data.confidence,
        words: result.data.words?.length || 0,
        lines: result.data.lines?.length || 0,
        pages: 1,
      };
    } catch (err) {
      URL.revokeObjectURL(imageUrl);
      throw new Error("OCR failed: " + err.message);
    }
  }

  // PDF path: convert to images then OCR each
  if (onStageUpdate) onStageUpdate("Converting PDF to images...");
  const { images, totalPages } = await pdfToImages(file, onStageUpdate);

  let allText = "";
  let totalConfidence = 0;
  let totalWords = 0;
  let totalLines = 0;

  for (let i = 0; i < images.length; i++) {
    if (onStageUpdate) onStageUpdate(`OCR on page ${i + 1}/${images.length}...`);
    const pageResult = await ocrImage(images[i], (progress) => {
      if (onProgress) {
        const pageProgress = ((i / images.length) * 100) + (progress / images.length);
        onProgress(Math.round(pageProgress));
      }
    });

    allText += `--- Page ${i + 1} ---\n${pageResult.text}\n\n`;
    totalConfidence += pageResult.confidence;
    totalWords += pageResult.words;
    totalLines += pageResult.lines;
  }

  return {
    text: allText.trim(),
    confidence: totalConfidence / images.length,
    words: totalWords,
    lines: totalLines,
    pages: Math.min(totalPages, 5),
    totalPdfPages: totalPages,
  };
}

/**
 * Step 2: Send OCR-extracted text to Groq LLM for intelligent analysis
 */
async function analyzeWithLLM(ocrResult, fileName) {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;

  if (!apiKey || apiKey === "your_groq_api_key_here") {
    throw new Error(
      "Groq API key not configured. Please add your API key to the .env file.\n" +
      "Get a free key at: https://console.groq.com/keys"
    );
  }

  const prompt = `You are an expert document forensics analyst specializing in certificate verification using OCR text analysis.

I have run OCR on a certificate image and extracted the following data:

--- OCR EXTRACTED TEXT ---
${ocrResult.text}
--- END OF OCR TEXT ---

OCR Metadata:
- File name: ${fileName}
- OCR Confidence: ${ocrResult.confidence.toFixed(1)}%
- Words detected: ${ocrResult.words}
- Lines detected: ${ocrResult.lines}

Based on the OCR-extracted text, analyze this certificate thoroughly. Respond ONLY with a valid JSON object (no markdown, no code fences, no extra text) in this exact format:

{
  "verdict": "LIKELY_AUTHENTIC" or "SUSPICIOUS" or "LIKELY_FAKE" or "UNABLE_TO_DETERMINE",
  "confidenceScore": <number 0-100>,
  "certificateType": "<type of certificate, e.g. Academic Degree, Professional Certification, Course Completion, etc.>",
  "issuerInfo": {
    "organization": "<name of the issuing organization extracted from text>",
    "officialLanguage": <true or false - does the text use formal/official language>,
    "hasSerialOrId": <true or false>,
    "hasDateInfo": <true or false>
  },
  "holderInfo": {
    "name": "<name of the certificate holder if found in text>",
    "course_or_program": "<course, degree, or program name if found>",
    "date_issued": "<date if found>",
    "certificate_id": "<ID or serial number if found>"
  },
  "ocrAnalysis": {
    "textQuality": "HIGH" or "MEDIUM" or "LOW",
    "textQualityNote": "<brief note about OCR text quality and what it implies>",
    "spellingErrors": ["<list any spelling errors or typos found>"],
    "grammarIssues": ["<list any grammar issues found>"],
    "suspiciousPatterns": ["<list any suspicious text patterns>"]
  },
  "authenticityIndicators": {
    "positive": ["<list of factors from the text suggesting authenticity>"],
    "negative": ["<list of factors from the text suggesting it may be fake>"]
  },
  "extractedFields": {
    "title": "<certificate title if found>",
    "description": "<main body/description text>",
    "signatures": ["<names of signatories if found>"],
    "dates": ["<all dates found>"],
    "identifiers": ["<any IDs, serial numbers, registration numbers found>"]
  },
  "detailedAnalysis": "<A 4-6 sentence detailed analysis. Discuss the text content quality, presence of expected certificate elements, any red flags in spelling/grammar/formatting, whether the issuing organization name appears legitimate, and overall assessment based on OCR text.>",
  "recommendations": ["<list of recommended next steps for verification>"]
}

Analyze these text-based aspects:
1. Does the text contain elements typical of a real certificate (title, recipient name, date, issuer, signatures)?
2. Is the language formal and professional?
3. Are there spelling errors, grammatical mistakes, or unusual phrasing?
4. Does the issuing organization name appear to be a real institution?
5. Are there proper identification elements (serial numbers, certificate IDs)?
6. Does the text structure follow standard certificate formats?
7. Are there any suspicious or inconsistent elements in the text?
8. Based on OCR confidence, was the image clear and professionally printed?

If the OCR text is mostly empty or unreadable, set verdict to "UNABLE_TO_DETERMINE" and explain why.`;

  const requestBody = {
    model: TEXT_MODEL,
    messages: [
      {
        role: "system",
        content: "You are a certificate forensics expert. You analyze OCR-extracted text from certificates to determine authenticity. Always respond with valid JSON only.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.15,
    max_tokens: 2048,
  };

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errMsg = errorData?.error?.message || response.statusText;
    throw new Error(`Groq API error (${response.status}): ${errMsg}`);
  }

  const data = await response.json();
  const textResponse = data?.choices?.[0]?.message?.content;

  if (!textResponse) {
    throw new Error("No analysis response received from AI. Please try again.");
  }

  // Parse the JSON response
  let cleanedResponse = textResponse.trim();
  if (cleanedResponse.startsWith("```")) {
    cleanedResponse = cleanedResponse
      .replace(/^```(?:json)?\s*\n?/, "")
      .replace(/\n?```\s*$/, "");
  }

  try {
    return JSON.parse(cleanedResponse);
  } catch {
    return {
      verdict: "UNABLE_TO_DETERMINE",
      confidenceScore: 0,
      certificateType: "Unknown",
      issuerInfo: { organization: "Unknown", officialLanguage: false, hasSerialOrId: false, hasDateInfo: false },
      holderInfo: { name: "Unknown", course_or_program: "Unknown", date_issued: "Unknown", certificate_id: "Unknown" },
      ocrAnalysis: { textQuality: "LOW", textQualityNote: "AI response could not be parsed.", spellingErrors: [], grammarIssues: [], suspiciousPatterns: [] },
      authenticityIndicators: { positive: [], negative: ["AI response could not be parsed properly"] },
      extractedFields: { title: "Unknown", description: "", signatures: [], dates: [], identifiers: [] },
      detailedAnalysis: textResponse,
      recommendations: ["Please try uploading the certificate again with a clearer image."],
    };
  }
}

/**
 * Main function: OCR + AI Analysis pipeline
 * @param {File} file - Image or PDF file of the certificate
 * @param {Function} onProgress - Callback for OCR progress (0-100)
 * @param {Function} onStageUpdate - Callback for status text updates
 * @returns {Object} Combined OCR + AI analysis results
 */
export async function analyzeCertificate(file, onProgress, onStageUpdate) {
  // Step 1: Run OCR
  const ocrResult = await runOCR(file, onProgress, onStageUpdate);

  if (onStageUpdate) onStageUpdate("AI analyzing extracted text...");

  // If OCR extracted almost no text, warn but still try
  if (!ocrResult.text || ocrResult.text.trim().length < 10) {
    return {
      verdict: "UNABLE_TO_DETERMINE",
      confidenceScore: 0,
      certificateType: "Unknown",
      issuerInfo: { organization: "Unknown", officialLanguage: false, hasSerialOrId: false, hasDateInfo: false },
      holderInfo: { name: "Unknown", course_or_program: "Unknown", date_issued: "Unknown", certificate_id: "Unknown" },
      ocrAnalysis: { textQuality: "LOW", textQualityNote: "OCR could not extract meaningful text from the file.", spellingErrors: [], grammarIssues: [], suspiciousPatterns: [] },
      authenticityIndicators: { positive: [], negative: ["No readable text found in the file"] },
      extractedFields: { title: "Unknown", description: "", signatures: [], dates: [], identifiers: [] },
      detailedAnalysis: "The OCR engine could not extract meaningful text from this file. This could mean the image is too blurry, low resolution, or the PDF contains scanned images that are not clear enough. Please try uploading a clearer, higher-resolution file.",
      recommendations: ["Upload a higher-resolution image", "Ensure the certificate text is clearly visible", "Try scanning the certificate at 300 DPI or higher"],
      ocrRawText: ocrResult.text,
      ocrConfidence: ocrResult.confidence,
      ocrPages: ocrResult.pages || 1,
    };
  }

  // Step 2: Analyze with LLM
  const analysis = await analyzeWithLLM(ocrResult, file.name);

  // Attach OCR metadata to the result
  analysis.ocrRawText = ocrResult.text;
  analysis.ocrConfidence = ocrResult.confidence;
  analysis.ocrWordCount = ocrResult.words;
  analysis.ocrLineCount = ocrResult.lines;
  analysis.ocrPages = ocrResult.pages || 1;
  if (ocrResult.totalPdfPages) {
    analysis.totalPdfPages = ocrResult.totalPdfPages;
  }

  return analysis;
}
