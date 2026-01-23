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
const EXCEL_EXTENSIONS = [".xls", ".xlsx"];
const CSV_EXTENSION = ".csv";

export function isImageFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return IMAGE_EXTENSIONS.includes(ext);
}

export function isPdfFile(fileName: string): boolean {
  return path.extname(fileName).toLowerCase() === PDF_EXTENSION;
}

function isExcelFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return EXCEL_EXTENSIONS.includes(ext);
}

function isCsvFile(fileName: string): boolean {
  return path.extname(fileName).toLowerCase() === CSV_EXTENSION;
}

export function isSpreadsheetFile(fileName: string): boolean {
  return isExcelFile(fileName) || isCsvFile(fileName);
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

// Handwriting-optimized OCR with specialized prompts (images only)
export async function performHandwritingOCR(
  fileName: string,
  filePath: string,
  fileBuffer?: Buffer
): Promise<{
  extractedText: string;
  confidence: number;
  language: string;
  pageCount: number;
  isHandwritten: boolean;
}> {
  // Only support image files for handwriting OCR
  if (!isImageFile(fileName)) {
    throw new Error("Handwriting OCR is only available for image files (JPG, PNG, etc.)");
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
              text: `You are an expert at reading handwritten documents, including messy handwriting, cursive, and scanned handwritten notes.

HANDWRITING OCR INSTRUCTIONS:
1. Carefully examine the image for ANY handwritten text
2. Use context clues to interpret unclear letters or numbers
3. For financial documents, pay special attention to:
   - Amounts (look for currency symbols, decimal points)
   - Dates (various formats: MM/DD/YY, DD-Mon-YYYY, etc.)
   - Names and addresses
   - Reference numbers, invoice numbers
   - Signatures (note their presence, don't transcribe)
4. For numbers that could be ambiguous (1 vs 7, 0 vs O), use context
5. Mark uncertain text with [?] if you cannot read it confidently

After extracting the text, provide a JSON response:
{
  "extractedText": "the complete extracted text, preserving layout with line breaks",
  "confidence": 0-100 (be conservative for handwriting),
  "language": "detected language",
  "pageCount": 1,
  "isHandwritten": true/false (whether the document contains significant handwriting),
  "uncertainParts": ["list of parts you're unsure about"]
}

Be thorough - this is for financial document processing where accuracy matters.`,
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
      isHandwritten: result.isHandwritten || false,
    };
  } catch (error: any) {
    console.error("Handwriting OCR error:", error);
    throw new Error(`Handwriting OCR failed: ${error.message || "Unknown error"}`);
  }
}

// PDF OCR - extracts text from PDF pages using vision API
export async function performPdfOCR(
  filePath: string
): Promise<{
  extractedText: string;
  confidence: number;
  language: string;
  pageCount: number;
  pageTexts: string[];
}> {
  if (!fs.existsSync(filePath)) {
    throw new Error("PDF file not found");
  }

  try {
    // For now, we'll use a simpler approach - read the PDF and if it's image-based,
    // convert to base64 and process with vision. For text-based PDFs, we extract directly.
    const pdfBuffer = fs.readFileSync(filePath);
    
    // Check if the PDF has embedded text by trying to parse it
    // If it's a scanned PDF, we'll treat it as an image
    const base64Pdf = pdfBuffer.toString("base64");
    
    // Use GPT-4o vision to process the PDF
    // Note: GPT-4o can process PDFs directly in some configurations
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are processing a PDF document for OCR extraction. Extract ALL visible text from this document.

Instructions:
1. Extract every piece of text from all pages
2. Preserve structure with page breaks marked as "--- PAGE X ---"
3. For tables, use | separators to maintain structure
4. Include all numbers, dates, amounts, reference codes
5. Note any handwritten annotations

Provide JSON response:
{
  "extractedText": "complete extracted text from all pages",
  "confidence": 0-100,
  "language": "detected language",
  "pageCount": number of pages,
  "pageTexts": ["text from page 1", "text from page 2", ...]
}`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:application/pdf;base64,${base64Pdf}`,
                detail: "high",
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 8000,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    return {
      extractedText: result.extractedText || "",
      confidence: Math.min(100, Math.max(0, result.confidence || 0)),
      language: result.language || "English",
      pageCount: result.pageCount || 1,
      pageTexts: result.pageTexts || [result.extractedText || ""],
    };
  } catch (error: any) {
    console.error("PDF OCR error:", error);
    throw new Error(`PDF OCR failed: ${error.message || "Unknown error"}`);
  }
}

// Parse Excel/CSV file and extract structured data for bulk import
export interface SpreadsheetRow {
  rowNumber: number;
  data: Record<string, any>;
  suggestedType: "vendor_bill" | "invoice" | "payment" | "journal" | "unknown";
  confidence: number;
  errors: string[];
}

export interface SpreadsheetParseResult {
  fileName: string;
  sheetName?: string;
  totalRows: number;
  validRows: number;
  rows: SpreadsheetRow[];
  detectedColumns: string[];
  suggestedMapping: Record<string, string>;
}

export async function parseSpreadsheet(
  fileName: string,
  filePath: string
): Promise<SpreadsheetParseResult> {
  if (!fs.existsSync(filePath)) {
    throw new Error("Spreadsheet file not found");
  }

  const ext = path.extname(fileName).toLowerCase();
  let rows: any[] = [];
  let columns: string[] = [];
  let sheetName: string | undefined;

  try {
    if (ext === ".csv") {
      // Parse CSV
      const content = fs.readFileSync(filePath, "utf-8");
      const lines = content.split(/\r?\n/).filter(line => line.trim());
      
      if (lines.length === 0) {
        throw new Error("Empty CSV file");
      }

      // Parse header
      columns = parseCSVLine(lines[0]);
      
      // Parse data rows
      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const row: Record<string, any> = {};
        columns.forEach((col, idx) => {
          row[col] = values[idx] || "";
        });
        rows.push({ rowNumber: i + 1, data: row });
      }
    } else if (ext === ".xlsx" || ext === ".xls") {
      // Parse Excel using exceljs
      const ExcelJS = require("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        throw new Error("No worksheets found in Excel file");
      }
      
      sheetName = worksheet.name;
      
      // Get header row
      const headerRow = worksheet.getRow(1);
      headerRow.eachCell((cell: any, colNumber: number) => {
        columns[colNumber - 1] = String(cell.value || `Column${colNumber}`);
      });
      
      // Get data rows
      worksheet.eachRow((row: any, rowNumber: number) => {
        if (rowNumber === 1) return; // Skip header
        
        const rowData: Record<string, any> = {};
        row.eachCell((cell: any, colNumber: number) => {
          const colName = columns[colNumber - 1] || `Column${colNumber}`;
          rowData[colName] = cell.value;
        });
        
        if (Object.keys(rowData).length > 0) {
          rows.push({ rowNumber, data: rowData });
        }
      });
    }

    // Analyze rows and suggest types
    const analyzedRows = await analyzeSpreadsheetRows(rows, columns);
    
    // Suggest column mappings
    const suggestedMapping = suggestColumnMappings(columns);
    
    return {
      fileName,
      sheetName,
      totalRows: rows.length,
      validRows: analyzedRows.filter(r => r.suggestedType !== "unknown").length,
      rows: analyzedRows,
      detectedColumns: columns,
      suggestedMapping,
    };
  } catch (error: any) {
    console.error("Spreadsheet parse error:", error);
    throw new Error(`Failed to parse spreadsheet: ${error.message}`);
  }
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  
  result.push(current.trim());
  return result;
}

async function analyzeSpreadsheetRows(
  rows: { rowNumber: number; data: Record<string, any> }[],
  columns: string[]
): Promise<SpreadsheetRow[]> {
  const normalizedColumns = columns.map(c => c.toLowerCase().replace(/[^a-z0-9]/g, ""));
  
  // Detect what type of data this is based on columns
  const hasVendor = normalizedColumns.some(c => c.includes("vendor") || c.includes("supplier"));
  const hasCustomer = normalizedColumns.some(c => c.includes("customer") || c.includes("client"));
  const hasAmount = normalizedColumns.some(c => c.includes("amount") || c.includes("total") || c.includes("price"));
  const hasInvoiceNum = normalizedColumns.some(c => c.includes("invoice") || c.includes("bill"));
  const hasDate = normalizedColumns.some(c => c.includes("date"));
  
  return rows.map(row => {
    const errors: string[] = [];
    let suggestedType: SpreadsheetRow["suggestedType"] = "unknown";
    let confidence = 0;
    
    // Validate required fields and determine type
    if (hasVendor && hasAmount) {
      suggestedType = "vendor_bill";
      confidence = 70;
      if (hasInvoiceNum) confidence += 15;
      if (hasDate) confidence += 15;
    } else if (hasCustomer && hasAmount) {
      suggestedType = "invoice";
      confidence = 70;
      if (hasInvoiceNum) confidence += 15;
      if (hasDate) confidence += 15;
    } else if (hasAmount) {
      suggestedType = "payment";
      confidence = 50;
    }
    
    // Validate row data
    const data = row.data;
    
    // Check for missing required fields
    if (suggestedType === "vendor_bill") {
      if (!findValueByPattern(data, ["vendor", "supplier"])) {
        errors.push("Missing vendor name");
        confidence -= 20;
      }
      if (!findValueByPattern(data, ["amount", "total"])) {
        errors.push("Missing amount");
        confidence -= 20;
      }
    } else if (suggestedType === "invoice") {
      if (!findValueByPattern(data, ["customer", "client"])) {
        errors.push("Missing customer name");
        confidence -= 20;
      }
      if (!findValueByPattern(data, ["amount", "total"])) {
        errors.push("Missing amount");
        confidence -= 20;
      }
    }
    
    return {
      rowNumber: row.rowNumber,
      data: row.data,
      suggestedType,
      confidence: Math.max(0, confidence),
      errors,
    };
  });
}

function findValueByPattern(data: Record<string, any>, patterns: string[]): any {
  const keys = Object.keys(data);
  for (const key of keys) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (patterns.some(p => normalizedKey.includes(p))) {
      return data[key];
    }
  }
  return undefined;
}

function suggestColumnMappings(columns: string[]): Record<string, string> {
  const mappings: Record<string, string> = {};
  
  const fieldPatterns: Record<string, string[]> = {
    vendorName: ["vendor", "supplier", "payee"],
    customerName: ["customer", "client", "buyer"],
    invoiceNumber: ["invoice", "bill", "reference", "ref"],
    amount: ["amount", "total", "sum", "price"],
    date: ["date", "issued", "created"],
    dueDate: ["due", "payment_date", "payby"],
    description: ["description", "memo", "notes", "details"],
    accountCode: ["account", "gl", "ledger", "code"],
  };
  
  for (const col of columns) {
    const normalizedCol = col.toLowerCase().replace(/[^a-z0-9]/g, "");
    
    for (const [field, patterns] of Object.entries(fieldPatterns)) {
      if (patterns.some(p => normalizedCol.includes(p))) {
        mappings[col] = field;
        break;
      }
    }
  }
  
  return mappings;
}

// Bulk import from spreadsheet to create records
export interface BulkImportResult {
  success: boolean;
  totalRows: number;
  imported: number;
  failed: number;
  errors: { row: number; message: string }[];
  createdRecords: { type: string; id: number }[];
}

export async function bulkImportFromSpreadsheet(
  parseResult: SpreadsheetParseResult,
  columnMapping: Record<string, string>,
  targetType: "vendor_bill" | "invoice",
  userId: number
): Promise<BulkImportResult> {
  const result: BulkImportResult = {
    success: false,
    totalRows: parseResult.rows.length,
    imported: 0,
    failed: 0,
    errors: [],
    createdRecords: [],
  };

  for (const row of parseResult.rows) {
    try {
      const mappedData = applyColumnMapping(row.data, columnMapping);
      
      if (targetType === "vendor_bill") {
        // Find or create vendor
        let vendorId: number | undefined;
        if (mappedData.vendorName) {
          const vendors = await storage.getVendors();
          const existingVendor = vendors.find(
            v => v.name.toLowerCase() === String(mappedData.vendorName).toLowerCase()
          );
          if (existingVendor) {
            vendorId = existingVendor.id;
          } else {
            const newVendor = await storage.createVendor({
              name: String(mappedData.vendorName),
              email: mappedData.email || null,
              status: "active",
            });
            vendorId = newVendor.id;
          }
        }

        const bill = await storage.createVendorBill({
          vendorId: vendorId!,
          invoiceNumber: mappedData.invoiceNumber || `IMPORT-${Date.now()}-${row.rowNumber}`,
          amount: parseFloat(mappedData.amount) || 0,
          dueDate: mappedData.dueDate ? new Date(mappedData.dueDate) : new Date(),
          description: mappedData.description || "Imported from spreadsheet",
          status: "pending_approval",
          createdBy: userId,
        });

        result.createdRecords.push({ type: "vendor_bill", id: bill.id });
        result.imported++;
      } else if (targetType === "invoice") {
        // Find or create customer
        let customerId: number | undefined;
        if (mappedData.customerName) {
          const customers = await storage.getCustomers();
          const existingCustomer = customers.find(
            c => c.name.toLowerCase() === String(mappedData.customerName).toLowerCase()
          );
          if (existingCustomer) {
            customerId = existingCustomer.id;
          } else {
            const newCustomer = await storage.createCustomer({
              name: String(mappedData.customerName),
              email: mappedData.email || null,
              status: "active",
            });
            customerId = newCustomer.id;
          }
        }

        const invoice = await storage.createInvoice({
          customerId: customerId!,
          invoiceNumber: mappedData.invoiceNumber || `INV-IMPORT-${Date.now()}-${row.rowNumber}`,
          amount: parseFloat(mappedData.amount) || 0,
          dueDate: mappedData.dueDate ? new Date(mappedData.dueDate) : new Date(),
          description: mappedData.description || "Imported from spreadsheet",
          status: "draft",
          createdBy: userId,
        });

        result.createdRecords.push({ type: "invoice", id: invoice.id });
        result.imported++;
      }
    } catch (error: any) {
      result.failed++;
      result.errors.push({
        row: row.rowNumber,
        message: error.message || "Unknown error",
      });
    }
  }

  result.success = result.failed === 0;
  return result;
}

function applyColumnMapping(
  data: Record<string, any>,
  mapping: Record<string, string>
): Record<string, any> {
  const result: Record<string, any> = {};
  
  for (const [sourceCol, targetField] of Object.entries(mapping)) {
    if (data[sourceCol] !== undefined) {
      result[targetField] = data[sourceCol];
    }
  }
  
  return result;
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

// ============================================
// Vendor Bill Extraction with GSTIN & Mismatch Detection
// ============================================

// Indian GSTIN format: 2 digits state code + 10 char PAN + 1 entity code + 1 char Z + 1 check digit
const GSTIN_REGEX = /\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z][Z][0-9A-Z])\b/gi;

// HSN Code (4-8 digits) and SAC Code (6 digits for services)
const HSN_REGEX = /\bHSN\s*:?\s*(\d{4,8})\b/gi;
const SAC_REGEX = /\bSAC\s*:?\s*(\d{6})\b/gi;

// GST rate detection
const GST_RATE_PATTERNS = [
  { pattern: /IGST\s*@?\s*(\d+(?:\.\d+)?)\s*%/i, type: "IGST" },
  { pattern: /CGST\s*@?\s*(\d+(?:\.\d+)?)\s*%/i, type: "CGST" },
  { pattern: /SGST\s*@?\s*(\d+(?:\.\d+)?)\s*%/i, type: "SGST" },
  { pattern: /GST\s*@?\s*(\d+(?:\.\d+)?)\s*%/i, type: "GST" },
];

// TDS Section patterns
const TDS_PATTERNS = [
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194C/i, section: "194C" },
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194J/i, section: "194J" },
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194H/i, section: "194H" },
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194I/i, section: "194I" },
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194A/i, section: "194A" },
  { pattern: /TDS\s*(?:u\/s|u\.s\.|under\s+section)?\s*194Q/i, section: "194Q" },
];

export interface VendorBillExtractionResult {
  vendor: {
    name: string | null;
    gstin: string | null;
    pan: string | null;
    address: string | null;
    email: string | null;
    phone: string | null;
  };
  billDetails: {
    billNumber: string | null;
    billDate: string | null;
    dueDate: string | null;
    poNumber: string | null;
    poDate: string | null;
  };
  amounts: {
    subtotal: number | null;
    cgstAmount: number | null;
    sgstAmount: number | null;
    igstAmount: number | null;
    cessAmount: number | null;
    totalTax: number | null;
    tdsAmount: number | null;
    totalAmount: number | null;
    roundOff: number | null;
  };
  taxDetails: {
    gstRate: number | null;
    cgstRate: number | null;
    sgstRate: number | null;
    igstRate: number | null;
    isRcm: boolean;
    tdsSection: string | null;
    tdsRate: number | null;
    hsnCodes: string[];
    sacCodes: string[];
  };
  lineItems: Array<{
    description: string;
    hsnSac: string | null;
    quantity: number | null;
    unitPrice: number | null;
    amount: number | null;
    gstRate: number | null;
    gstAmount: number | null;
  }>;
  placeOfSupply: string | null;
  isInterState: boolean;
  rawText: string;
  confidence: number;
}

export interface VendorMismatchResult {
  hasMismatch: boolean;
  gstinMismatch: boolean;
  nameMismatch: boolean;
  addressMismatch: boolean;
  details: {
    extractedGstin: string | null;
    masterGstin: string | null;
    extractedName: string | null;
    masterName: string | null;
    extractedAddress: string | null;
    masterAddress: string | null;
    nameSimilarity: number;
    addressSimilarity: number;
  };
  suggestions: string[];
}

// Validate GSTIN format
export function validateGSTIN(gstin: string): boolean {
  if (!gstin || gstin.length !== 15) return false;
  
  const pattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z][Z][0-9A-Z]$/;
  return pattern.test(gstin.toUpperCase());
}

// Extract PAN from GSTIN
export function extractPANFromGSTIN(gstin: string): string | null {
  if (!validateGSTIN(gstin)) return null;
  return gstin.substring(2, 12);
}

// Get state code from GSTIN
export function getStateFromGSTIN(gstin: string): { code: string; name: string } | null {
  if (!validateGSTIN(gstin)) return null;
  
  const stateCode = gstin.substring(0, 2);
  const stateCodes: Record<string, string> = {
    "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
    "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana",
    "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
    "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
    "13": "Nagaland", "14": "Manipur", "15": "Mizoram",
    "16": "Tripura", "17": "Meghalaya", "18": "Assam",
    "19": "West Bengal", "20": "Jharkhand", "21": "Odisha",
    "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
    "26": "Dadra Nagar Haveli", "27": "Maharashtra", "28": "Andhra Pradesh (Old)",
    "29": "Karnataka", "30": "Goa", "31": "Lakshadweep",
    "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
    "35": "Andaman & Nicobar", "36": "Telangana", "37": "Andhra Pradesh",
  };
  
  return { code: stateCode, name: stateCodes[stateCode] || "Unknown" };
}

// Calculate string similarity (Levenshtein-based)
function calculateSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0;
  
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 100;
  
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  
  if (longer.length === 0) return 100;
  
  // Simple word overlap similarity
  const words1 = new Set(s1.split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(s2.split(/\s+/).filter(w => w.length > 2));
  
  let matches = 0;
  for (const word of words1) {
    if (words2.has(word)) matches++;
  }
  
  const totalWords = Math.max(words1.size, words2.size);
  if (totalWords === 0) return 0;
  
  return Math.round((matches / totalWords) * 100);
}

// Detect vendor mismatch
export async function detectVendorMismatch(
  extractedData: VendorBillExtractionResult,
  vendorId: number
): Promise<VendorMismatchResult> {
  const vendor = await storage.getVendorById(vendorId);
  
  if (!vendor) {
    return {
      hasMismatch: false,
      gstinMismatch: false,
      nameMismatch: false,
      addressMismatch: false,
      details: {
        extractedGstin: extractedData.vendor.gstin,
        masterGstin: null,
        extractedName: extractedData.vendor.name,
        masterName: null,
        extractedAddress: extractedData.vendor.address,
        masterAddress: null,
        nameSimilarity: 0,
        addressSimilarity: 0,
      },
      suggestions: ["Vendor not found in master data"],
    };
  }
  
  const extractedGstin = extractedData.vendor.gstin?.toUpperCase() || null;
  const masterGstin = vendor.taxId?.toUpperCase() || null;
  const gstinMismatch = extractedGstin && masterGstin && extractedGstin !== masterGstin;
  
  const nameSimilarity = calculateSimilarity(
    extractedData.vendor.name || "",
    vendor.name || ""
  );
  const nameMismatch = nameSimilarity < 70;
  
  const addressSimilarity = calculateSimilarity(
    extractedData.vendor.address || "",
    vendor.address || ""
  );
  const addressMismatch = addressSimilarity < 50;
  
  const suggestions: string[] = [];
  if (gstinMismatch) {
    suggestions.push(`GSTIN mismatch: Document shows ${extractedGstin}, master has ${masterGstin}`);
  }
  if (nameMismatch) {
    suggestions.push(`Vendor name may differ: Document shows "${extractedData.vendor.name}", master has "${vendor.name}"`);
  }
  if (addressMismatch) {
    suggestions.push(`Address differs significantly from master record`);
  }
  
  return {
    hasMismatch: gstinMismatch || nameMismatch || addressMismatch,
    gstinMismatch: !!gstinMismatch,
    nameMismatch,
    addressMismatch,
    details: {
      extractedGstin,
      masterGstin,
      extractedName: extractedData.vendor.name,
      masterName: vendor.name,
      extractedAddress: extractedData.vendor.address,
      masterAddress: vendor.address,
      nameSimilarity,
      addressSimilarity,
    },
    suggestions,
  };
}

// AI-powered vendor bill extraction with India tax compliance
export async function extractVendorBillData(
  fileName: string,
  filePath: string,
  fileBuffer?: Buffer
): Promise<VendorBillExtractionResult> {
  let imageData: string;
  
  if (fileBuffer && fileBuffer.length > 0) {
    imageData = fileBuffer.toString("base64");
  } else if (filePath && fs.existsSync(filePath)) {
    const buffer = fs.readFileSync(filePath);
    imageData = buffer.toString("base64");
  } else {
    throw new Error("No valid file data available");
  }

  const mimeType = getImageMimeType(fileName);
  const imageUrl = `data:${mimeType};base64,${imageData}`;

  const prompt = `You are an expert document processor for Indian accounting systems. Extract structured data from this vendor bill/invoice.

IMPORTANT: This is an Indian tax document. Look for:
1. GSTIN (15-character alphanumeric: 2 digits state + 10 char PAN + 1 entity + Z + 1 checksum)
2. GST breakdown: CGST, SGST (intra-state) or IGST (inter-state)
3. HSN codes (goods: 4-8 digits) or SAC codes (services: 6 digits)
4. TDS applicability (sections 194C, 194J, 194H, 194I, 194A, 194Q)
5. Reverse Charge Mechanism (RCM) if applicable
6. Place of Supply and whether inter-state or intra-state

Extract and respond with JSON:
{
  "vendor": {
    "name": "vendor/supplier company name",
    "gstin": "15-char GSTIN exactly as shown",
    "pan": "10-char PAN if visible",
    "address": "full address",
    "email": "email if visible",
    "phone": "phone if visible"
  },
  "billDetails": {
    "billNumber": "invoice/bill number",
    "billDate": "YYYY-MM-DD",
    "dueDate": "YYYY-MM-DD or null",
    "poNumber": "PO reference if any",
    "poDate": "YYYY-MM-DD or null"
  },
  "amounts": {
    "subtotal": 0.00,
    "cgstAmount": 0.00,
    "sgstAmount": 0.00,
    "igstAmount": 0.00,
    "cessAmount": 0.00,
    "totalTax": 0.00,
    "tdsAmount": 0.00,
    "totalAmount": 0.00,
    "roundOff": 0.00
  },
  "taxDetails": {
    "gstRate": null or overall GST rate,
    "cgstRate": null or rate,
    "sgstRate": null or rate,
    "igstRate": null or rate,
    "isRcm": false,
    "tdsSection": "194J" or null,
    "tdsRate": null or rate,
    "hsnCodes": ["list of HSN codes"],
    "sacCodes": ["list of SAC codes"]
  },
  "lineItems": [
    {
      "description": "item description",
      "hsnSac": "HSN or SAC code",
      "quantity": 1,
      "unitPrice": 0.00,
      "amount": 0.00,
      "gstRate": 18,
      "gstAmount": 0.00
    }
  ],
  "placeOfSupply": "State name or code",
  "isInterState": false,
  "rawText": "all text from document",
  "confidence": 0-100
}

Use null for fields you cannot find. Amounts should be numbers without currency symbols.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: { url: imageUrl, detail: "high" },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
    });

    const result = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    // Post-process to validate GSTIN
    if (result.vendor?.gstin) {
      result.vendor.gstin = result.vendor.gstin.toUpperCase().replace(/\s/g, "");
      if (!validateGSTIN(result.vendor.gstin)) {
        result.vendor.gstin = null;
      }
    }
    
    return {
      vendor: {
        name: result.vendor?.name || null,
        gstin: result.vendor?.gstin || null,
        pan: result.vendor?.pan || null,
        address: result.vendor?.address || null,
        email: result.vendor?.email || null,
        phone: result.vendor?.phone || null,
      },
      billDetails: {
        billNumber: result.billDetails?.billNumber || null,
        billDate: result.billDetails?.billDate || null,
        dueDate: result.billDetails?.dueDate || null,
        poNumber: result.billDetails?.poNumber || null,
        poDate: result.billDetails?.poDate || null,
      },
      amounts: {
        subtotal: result.amounts?.subtotal ?? null,
        cgstAmount: result.amounts?.cgstAmount ?? null,
        sgstAmount: result.amounts?.sgstAmount ?? null,
        igstAmount: result.amounts?.igstAmount ?? null,
        cessAmount: result.amounts?.cessAmount ?? null,
        totalTax: result.amounts?.totalTax ?? null,
        tdsAmount: result.amounts?.tdsAmount ?? null,
        totalAmount: result.amounts?.totalAmount ?? null,
        roundOff: result.amounts?.roundOff ?? null,
      },
      taxDetails: {
        gstRate: result.taxDetails?.gstRate ?? null,
        cgstRate: result.taxDetails?.cgstRate ?? null,
        sgstRate: result.taxDetails?.sgstRate ?? null,
        igstRate: result.taxDetails?.igstRate ?? null,
        isRcm: result.taxDetails?.isRcm === true,
        tdsSection: result.taxDetails?.tdsSection || null,
        tdsRate: result.taxDetails?.tdsRate ?? null,
        hsnCodes: result.taxDetails?.hsnCodes || [],
        sacCodes: result.taxDetails?.sacCodes || [],
      },
      lineItems: Array.isArray(result.lineItems) ? result.lineItems : [],
      placeOfSupply: result.placeOfSupply || null,
      isInterState: result.isInterState === true,
      rawText: result.rawText || "",
      confidence: Math.min(100, Math.max(0, result.confidence || 0)),
    };
  } catch (error) {
    console.error("Vendor bill extraction error:", error);
    throw error;
  }
}

// Suggest ledger account based on line item description and tax codes
export async function suggestLedgerAccount(
  description: string,
  hsnSacCode: string | null,
  amount: number
): Promise<{ accountId: number | null; accountName: string | null; confidence: number }> {
  const accounts = await storage.getChartOfAccounts();
  const expenseAccounts = accounts.filter(a => a.type === "expense" && a.isActive);
  
  if (expenseAccounts.length === 0) {
    return { accountId: null, accountName: null, confidence: 0 };
  }
  
  // Simple keyword matching for common expense types
  const descLower = description.toLowerCase();
  
  const mappings: Record<string, string[]> = {
    "professional": ["legal", "consultant", "professional", "advisory", "audit"],
    "rent": ["rent", "lease", "premises"],
    "utilities": ["electricity", "water", "utility", "power"],
    "office": ["office", "stationery", "supplies"],
    "travel": ["travel", "transport", "cab", "flight", "hotel"],
    "repairs": ["repair", "maintenance", "amc", "service"],
    "marketing": ["marketing", "advertising", "promotion"],
    "communication": ["phone", "internet", "telecom", "mobile"],
    "insurance": ["insurance", "premium"],
    "software": ["software", "subscription", "license", "saas"],
  };
  
  for (const [category, keywords] of Object.entries(mappings)) {
    if (keywords.some(k => descLower.includes(k))) {
      // Find matching expense account
      const match = expenseAccounts.find(
        a => a.name.toLowerCase().includes(category) || 
             a.code.toLowerCase().includes(category)
      );
      if (match) {
        return { accountId: match.id, accountName: match.name, confidence: 75 };
      }
    }
  }
  
  // Default to first expense account with low confidence
  const defaultAccount = expenseAccounts.find(a => a.name.toLowerCase().includes("operating") || a.name.toLowerCase().includes("expense"));
  if (defaultAccount) {
    return { accountId: defaultAccount.id, accountName: defaultAccount.name, confidence: 30 };
  }
  
  return { accountId: expenseAccounts[0].id, accountName: expenseAccounts[0].name, confidence: 20 };
}

// Match vendor by GSTIN or name
export async function matchOrCreateVendor(
  extractedData: VendorBillExtractionResult
): Promise<{ vendorId: number; isNew: boolean; mismatch: VendorMismatchResult | null }> {
  const vendors = await storage.getVendors();
  
  // First try exact GSTIN match
  if (extractedData.vendor.gstin) {
    const gstinMatch = vendors.find(
      v => v.taxId?.toUpperCase() === extractedData.vendor.gstin?.toUpperCase()
    );
    if (gstinMatch) {
      const mismatch = await detectVendorMismatch(extractedData, gstinMatch.id);
      return { vendorId: gstinMatch.id, isNew: false, mismatch };
    }
  }
  
  // Try name similarity match
  if (extractedData.vendor.name) {
    let bestMatch: { vendor: typeof vendors[0]; similarity: number } | null = null;
    
    for (const vendor of vendors) {
      const similarity = calculateSimilarity(extractedData.vendor.name, vendor.name);
      if (similarity >= 80 && (!bestMatch || similarity > bestMatch.similarity)) {
        bestMatch = { vendor, similarity };
      }
    }
    
    if (bestMatch) {
      const mismatch = await detectVendorMismatch(extractedData, bestMatch.vendor.id);
      return { vendorId: bestMatch.vendor.id, isNew: false, mismatch };
    }
  }
  
  // Create new vendor
  const newVendor = await storage.createVendor({
    code: `V${Date.now().toString().slice(-6)}`,
    name: extractedData.vendor.name || "Unknown Vendor",
    email: extractedData.vendor.email || null,
    phone: extractedData.vendor.phone || null,
    address: extractedData.vendor.address || null,
    taxId: extractedData.vendor.gstin || null,
    isActive: true,
  });
  
  return { vendorId: newVendor.id, isNew: true, mismatch: null };
}
