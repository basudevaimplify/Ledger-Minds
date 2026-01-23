import OpenAI from "openai";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import type { Document, ExtractedDocumentData, InsertDocument } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"];
const PDF_EXTENSION = ".pdf";

function isImageFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return IMAGE_EXTENSIONS.includes(ext);
}

function isPdfFile(fileName: string): boolean {
  return path.extname(fileName).toLowerCase() === PDF_EXTENSION;
}

function getImageMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
  };
  return mimeTypes[ext] || "image/jpeg";
}

const DOCUMENT_TYPES = [
  "vendor_invoice",
  "customer_invoice", 
  "receipt",
  "bank_statement",
  "credit_note",
  "purchase_order",
  "expense_receipt",
  "payment_confirmation",
  "contract",
  "unknown"
] as const;

type DocumentType = typeof DOCUMENT_TYPES[number];

interface OCRResult {
  extractedText: string;
  confidence: number;
  language: string;
  pageCount: number;
}

interface ClassificationResult {
  documentType: DocumentType;
  confidence: number;
  reasoning: string;
}

interface ExtractionResult {
  data: ExtractedDocumentData;
  confidence: number;
  missingFields: string[];
  clarificationQuestions: string[];
}

interface ProcessingResult {
  classification: ClassificationResult;
  extraction: ExtractionResult;
  overallConfidence: number;
  recommendedAction: "auto_create" | "needs_review" | "needs_clarification" | "exception";
  suggestedEntityType?: string;
}

export function calculateFileHash(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export async function checkForDuplicates(fileHash: string): Promise<Document | null> {
  const existingDocs = await storage.getDocumentByHash(fileHash);
  return existingDocs || null;
}

export async function performOCR(
  fileName: string,
  filePath: string,
  fileBuffer?: Buffer
): Promise<OCRResult> {
  if (!isImageFile(fileName)) {
    return {
      extractedText: "",
      confidence: 0,
      language: "unknown",
      pageCount: 0,
    };
  }

  try {
    let imageData: string;
    
    if (fileBuffer && fileBuffer.length > 0) {
      imageData = fileBuffer.toString("base64");
    } else if (filePath && fs.existsSync(filePath)) {
      const buffer = fs.readFileSync(filePath);
      imageData = buffer.toString("base64");
    } else {
      throw new Error("No valid image data available");
    }

    const mimeType = getImageMimeType(fileName);
    const imageUrl = `data:${mimeType};base64,${imageData}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are an OCR specialist. Extract ALL text from this document image exactly as it appears.

Instructions:
1. Extract every piece of text visible in the image
2. Preserve the layout structure as much as possible (use line breaks)
3. Include all numbers, dates, amounts, addresses, and reference codes
4. For tables, format them in a readable way with | separators
5. Note any handwritten text you can read

After extracting the text, provide a JSON response with:
{
  "extractedText": "the complete extracted text here",
  "confidence": 0-100 (how confident you are in the accuracy),
  "language": "detected language (e.g., English, Spanish)",
  "pageCount": 1
}

Be thorough - this text will be used for financial document processing.`,
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl,
                detail: "high",
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    return {
      extractedText: result.extractedText || "",
      confidence: Math.min(100, Math.max(0, result.confidence || 0)),
      language: result.language || "English",
      pageCount: result.pageCount || 1,
    };
  } catch (error: any) {
    console.error("OCR error:", error);
    throw new Error(`OCR processing failed: ${error.message || "Unknown error"}`);
  }
}

export async function extractDataFromImage(
  fileName: string,
  filePath: string,
  fileBuffer?: Buffer
): Promise<{ classification: ClassificationResult; extraction: ExtractionResult }> {
  if (!isImageFile(fileName)) {
    throw new Error("Not an image file");
  }

  try {
    let imageData: string;
    
    if (fileBuffer && fileBuffer.length > 0) {
      imageData = fileBuffer.toString("base64");
    } else if (filePath && fs.existsSync(filePath)) {
      const buffer = fs.readFileSync(filePath);
      imageData = buffer.toString("base64");
    } else {
      throw new Error("No valid image data available");
    }

    const mimeType = getImageMimeType(fileName);
    const imageUrl = `data:${mimeType};base64,${imageData}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are an expert document processor for an accounting system. Analyze this document image and extract structured financial data.

STEP 1: CLASSIFY the document into one of these categories:
- vendor_invoice: Invoice from a vendor/supplier
- customer_invoice: Invoice to be sent to a customer
- receipt: Proof of payment or purchase receipt
- bank_statement: Bank account statement
- credit_note: Credit memo or refund document
- purchase_order: Purchase order document
- expense_receipt: Employee expense receipt
- payment_confirmation: Payment confirmation
- contract: Legal agreement
- unknown: Cannot determine

STEP 2: EXTRACT all relevant data from the document.

Respond with a JSON object:
{
  "classification": {
    "documentType": "category_name",
    "confidence": 0-100,
    "reasoning": "why you classified it this way"
  },
  "extraction": {
    "vendor": { "name": "...", "taxId": "...", "address": "..." },
    "customer": { "name": "...", "taxId": "...", "address": "..." },
    "invoiceNumber": "...",
    "date": "YYYY-MM-DD",
    "dueDate": "YYYY-MM-DD",
    "subtotal": 0.00,
    "taxAmount": 0.00,
    "totalAmount": 0.00,
    "currency": "USD",
    "lineItems": [
      { "description": "...", "quantity": 1, "unitPrice": 0, "amount": 0 }
    ],
    "bankDetails": { "accountNumber": "...", "routingNumber": "...", "bankName": "..." },
    "reference": "...",
    "notes": "...",
    "rawText": "all text visible in the document"
  },
  "confidence": 0-100,
  "missingFields": ["list of important fields not found"],
  "clarificationQuestions": ["questions if data is ambiguous"]
}

Use null for fields you cannot find. For amounts, use numbers without currency symbols. For dates, use ISO format (YYYY-MM-DD).`,
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl,
                detail: "high",
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    const classification: ClassificationResult = {
      documentType: DOCUMENT_TYPES.includes(result.classification?.documentType) 
        ? result.classification.documentType 
        : "unknown",
      confidence: Math.min(100, Math.max(0, result.classification?.confidence || 0)),
      reasoning: result.classification?.reasoning || "",
    };

    const extraction: ExtractionResult = {
      data: result.extraction || {},
      confidence: Math.min(100, Math.max(0, result.confidence || 0)),
      missingFields: result.missingFields || [],
      clarificationQuestions: result.clarificationQuestions || [],
    };

    return { classification, extraction };
  } catch (error) {
    console.error("Image extraction error:", error);
    throw error;
  }
}

export async function classifyDocument(fileName: string, fileContent: string): Promise<ClassificationResult> {
  const prompt = `You are a document classification AI for an accounting system. Analyze the following document and classify it.

Document filename: ${fileName}
Document content (extracted text):
${fileContent.slice(0, 8000)}

Classify this document into one of these categories:
- vendor_invoice: Invoice from a vendor/supplier for goods or services purchased
- customer_invoice: Invoice to be sent to a customer for goods or services sold
- receipt: Proof of payment or purchase receipt
- bank_statement: Bank account statement showing transactions
- credit_note: Credit memo or refund document
- purchase_order: Order document for purchasing goods/services
- expense_receipt: Employee expense receipt (travel, meals, etc.)
- payment_confirmation: Confirmation of payment made or received
- contract: Legal agreement or contract document
- unknown: Cannot determine document type

Respond with a JSON object:
{
  "documentType": "category_name",
  "confidence": 0-100,
  "reasoning": "brief explanation"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_completion_tokens: 500,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    return {
      documentType: DOCUMENT_TYPES.includes(result.documentType) ? result.documentType : "unknown",
      confidence: Math.min(100, Math.max(0, result.confidence || 0)),
      reasoning: result.reasoning || "",
    };
  } catch (error) {
    console.error("Classification error:", error);
    return {
      documentType: "unknown",
      confidence: 0,
      reasoning: "Classification failed due to an error",
    };
  }
}

export async function extractDocumentData(
  fileName: string, 
  fileContent: string, 
  documentType: DocumentType
): Promise<ExtractionResult> {
  const fieldPrompts: Record<DocumentType, string> = {
    vendor_invoice: `Extract: vendor name, vendor tax ID, vendor address, invoice number, invoice date, due date, subtotal, tax amount, total amount, currency, line items (description, quantity, unit price, amount), payment reference, notes`,
    customer_invoice: `Extract: customer name, customer tax ID, customer address, invoice number, invoice date, due date, subtotal, tax amount, total amount, currency, line items (description, quantity, unit price, amount), payment terms, notes`,
    receipt: `Extract: vendor/store name, date, total amount, tax amount, payment method, items purchased if listed`,
    bank_statement: `Extract: bank name, account number (last 4 digits only), statement period, opening balance, closing balance, list of transactions`,
    credit_note: `Extract: vendor/customer name, credit note number, original invoice reference, date, credit amount, reason for credit`,
    purchase_order: `Extract: vendor name, PO number, date, delivery date, line items (description, quantity, unit price), total amount`,
    expense_receipt: `Extract: merchant name, date, amount, category (meals, travel, office supplies, etc.), employee name if present`,
    payment_confirmation: `Extract: payer name, payee name, payment date, amount, payment method, reference number`,
    contract: `Extract: party names, contract date, effective date, contract value if mentioned, key terms summary`,
    unknown: `Extract any financial data you can identify: amounts, dates, names, reference numbers`,
  };

  const prompt = `You are a document data extraction AI for an accounting system. Extract structured data from the following ${documentType.replace("_", " ")} document.

Document filename: ${fileName}
Document content:
${fileContent.slice(0, 10000)}

${fieldPrompts[documentType]}

Respond with a JSON object containing the extracted data. Use null for fields you cannot find. For amounts, use numbers without currency symbols. For dates, use ISO format (YYYY-MM-DD).

Also include:
- "confidence": 0-100 overall extraction confidence
- "missingFields": array of important fields that could not be found
- "clarificationQuestions": array of questions to ask the user if data is ambiguous

Example structure:
{
  "vendor": { "name": "...", "taxId": "...", "address": "..." },
  "customer": { "name": "...", "taxId": "...", "address": "..." },
  "invoiceNumber": "...",
  "date": "YYYY-MM-DD",
  "dueDate": "YYYY-MM-DD",
  "subtotal": 1000.00,
  "taxAmount": 100.00,
  "totalAmount": 1100.00,
  "currency": "USD",
  "lineItems": [{ "description": "...", "quantity": 1, "unitPrice": 100, "amount": 100 }],
  "reference": "...",
  "notes": "...",
  "confidence": 85,
  "missingFields": ["dueDate"],
  "clarificationQuestions": ["Is this a recurring invoice?"]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_completion_tokens: 2000,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    const { confidence, missingFields, clarificationQuestions, ...data } = result;
    
    return {
      data: data as ExtractedDocumentData,
      confidence: Math.min(100, Math.max(0, confidence || 0)),
      missingFields: missingFields || [],
      clarificationQuestions: clarificationQuestions || [],
    };
  } catch (error) {
    console.error("Extraction error:", error);
    return {
      data: {},
      confidence: 0,
      missingFields: ["all"],
      clarificationQuestions: ["Could not extract data. Please review manually."],
    };
  }
}

function determineRecommendedAction(
  classification: ClassificationResult,
  extraction: ExtractionResult
): { action: ProcessingResult["recommendedAction"]; entityType?: string } {
  const overallConfidence = (classification.confidence + extraction.confidence) / 2;
  
  if (overallConfidence >= 85 && extraction.missingFields.length === 0) {
    let entityType: string | undefined;
    if (classification.documentType === "vendor_invoice") {
      entityType = "vendor_bill";
    } else if (classification.documentType === "customer_invoice") {
      entityType = "invoice";
    } else if (classification.documentType === "payment_confirmation") {
      entityType = "payment";
    }
    return { action: "auto_create", entityType };
  }
  
  if (overallConfidence >= 60) {
    if (extraction.clarificationQuestions.length > 0) {
      return { action: "needs_clarification" };
    }
    return { action: "needs_review" };
  }
  
  return { action: "exception" };
}

export async function processDocument(
  fileName: string,
  fileContent: string,
  fileBuffer: Buffer,
  filePath?: string
): Promise<ProcessingResult> {
  let classification: ClassificationResult;
  let extraction: ExtractionResult;

  // Use vision API for image files
  if (isImageFile(fileName) && (fileBuffer.length > 0 || (filePath && fs.existsSync(filePath)))) {
    try {
      console.log(`Processing image file with vision API: ${fileName}`);
      const visionResult = await extractDataFromImage(fileName, filePath || "", fileBuffer);
      classification = visionResult.classification;
      extraction = visionResult.extraction;
      
      // If extraction didn't get rawText, run OCR separately
      if (!extraction.data.rawText) {
        const ocrResult = await performOCR(fileName, filePath || "", fileBuffer);
        extraction.data.rawText = ocrResult.extractedText;
      }
    } catch (error) {
      console.error("Vision processing failed, falling back to text-based processing:", error);
      classification = await classifyDocument(fileName, fileContent);
      extraction = await extractDocumentData(fileName, fileContent, classification.documentType);
      extraction.data.rawText = fileContent.slice(0, 5000);
    }
  } else {
    // Text-based processing for non-image files
    classification = await classifyDocument(fileName, fileContent);
    extraction = await extractDocumentData(fileName, fileContent, classification.documentType);
    extraction.data.rawText = fileContent.slice(0, 5000);
  }
  
  const { action, entityType } = determineRecommendedAction(classification, extraction);
  const overallConfidence = (classification.confidence + extraction.confidence) / 2;
  
  return {
    classification,
    extraction,
    overallConfidence,
    recommendedAction: action,
    suggestedEntityType: entityType,
  };
}

// Export helper functions for external use
export { isImageFile, isPdfFile };

export async function createDraftFromDocument(
  document: Document,
  processingResult: ProcessingResult
): Promise<{ entityType: string; entityId: number } | null> {
  const { extraction, classification } = processingResult;
  const data = extraction.data;
  
  try {
    if (classification.documentType === "vendor_invoice" && data.vendor?.name) {
      const vendors = await storage.getVendors();
      let vendor = vendors.find(v => 
        v.name.toLowerCase().includes(data.vendor!.name!.toLowerCase()) ||
        data.vendor!.name!.toLowerCase().includes(v.name.toLowerCase())
      );
      
      if (!vendor) {
        vendor = await storage.createVendor({
          code: `V${Date.now().toString().slice(-6)}`,
          name: data.vendor.name,
          taxId: data.vendor.taxId || undefined,
          address: data.vendor.address || undefined,
        });
      }
      
      const billNumber = data.invoiceNumber || `BILL-${Date.now().toString().slice(-8)}`;
      const bill = await storage.createVendorBill({
        billNumber,
        vendorId: vendor.id,
        documentId: document.id,
        billDate: data.date ? new Date(data.date) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        subtotal: String(data.subtotal || data.totalAmount || 0),
        taxAmount: String(data.taxAmount || 0),
        totalAmount: String(data.totalAmount || data.subtotal || 0),
        status: "draft",
        notes: `Auto-created from document: ${document.fileName}`,
      });
      
      await storage.updateDocument(document.id, {
        linkedEntityType: "vendor_bill",
        linkedEntityId: bill.id,
        status: "linked",
      });
      
      return { entityType: "vendor_bill", entityId: bill.id };
    }
    
    if (classification.documentType === "customer_invoice" && data.customer?.name) {
      const customers = await storage.getCustomers();
      let customer = customers.find(c => 
        c.name.toLowerCase().includes(data.customer!.name!.toLowerCase()) ||
        data.customer!.name!.toLowerCase().includes(c.name.toLowerCase())
      );
      
      if (!customer) {
        customer = await storage.createCustomer({
          code: `C${Date.now().toString().slice(-6)}`,
          name: data.customer.name,
          taxId: data.customer.taxId || undefined,
          address: data.customer.address || undefined,
        });
      }
      
      const invoiceNumber = data.invoiceNumber || `INV-${Date.now().toString().slice(-8)}`;
      const invoice = await storage.createInvoice({
        invoiceNumber,
        customerId: customer.id,
        invoiceDate: data.date ? new Date(data.date) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        subtotal: String(data.subtotal || data.totalAmount || 0),
        taxAmount: String(data.taxAmount || 0),
        totalAmount: String(data.totalAmount || data.subtotal || 0),
        status: "draft",
        notes: `Auto-created from document: ${document.fileName}`,
      });
      
      await storage.updateDocument(document.id, {
        linkedEntityType: "invoice",
        linkedEntityId: invoice.id,
        status: "linked",
      });
      
      return { entityType: "invoice", entityId: invoice.id };
    }
  } catch (error) {
    console.error("Error creating draft from document:", error);
  }
  
  return null;
}

export function checkFieldSimilarity(doc1: ExtractedDocumentData, doc2: ExtractedDocumentData): number {
  let matches = 0;
  let totalFields = 0;
  
  const compareField = (val1: any, val2: any) => {
    if (val1 === undefined || val2 === undefined) return;
    totalFields++;
    if (typeof val1 === "string" && typeof val2 === "string") {
      if (val1.toLowerCase() === val2.toLowerCase()) matches++;
    } else if (val1 === val2) {
      matches++;
    }
  };
  
  compareField(doc1.invoiceNumber, doc2.invoiceNumber);
  compareField(doc1.date, doc2.date);
  compareField(doc1.totalAmount, doc2.totalAmount);
  compareField(doc1.vendor?.name, doc2.vendor?.name);
  compareField(doc1.customer?.name, doc2.customer?.name);
  compareField(doc1.reference, doc2.reference);
  
  return totalFields > 0 ? (matches / totalFields) * 100 : 0;
}

export async function findSimilarDocuments(extractedData: ExtractedDocumentData): Promise<Document[]> {
  const allDocs = await storage.getDocuments();
  const similar: Document[] = [];
  
  for (const doc of allDocs) {
    if (doc.extractedData) {
      const similarity = checkFieldSimilarity(extractedData, doc.extractedData as ExtractedDocumentData);
      if (similarity >= 70) {
        similar.push(doc);
      }
    }
  }
  
  return similar;
}
