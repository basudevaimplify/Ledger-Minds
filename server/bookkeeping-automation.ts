import { storage } from "./storage";
import type { BankTransaction, BankStatement, InsertNotification } from "@shared/schema";

// TDS (Tax Deducted at Source) rate configurations for India
export const TDS_CATEGORIES = {
  tds_194c: { 
    code: "194C", 
    description: "Payment to Contractors", 
    rate: 1, // 1% for companies, 2% for individuals
    rateIndividual: 2,
    threshold: 30000, // Single payment threshold
    annualThreshold: 100000 
  },
  tds_194j: { 
    code: "194J", 
    description: "Professional/Technical Services", 
    rate: 10, 
    threshold: 30000 
  },
  tds_194h: { 
    code: "194H", 
    description: "Commission/Brokerage", 
    rate: 5, 
    threshold: 15000 
  },
  tds_194i_rent_land: { 
    code: "194I(a)", 
    description: "Rent - Land/Building", 
    rate: 10, 
    threshold: 240000 
  },
  tds_194i_rent_equipment: { 
    code: "194I(b)", 
    description: "Rent - Plant/Machinery/Equipment", 
    rate: 2, 
    threshold: 240000 
  },
  tds_194a: { 
    code: "194A", 
    description: "Interest (other than securities)", 
    rate: 10, 
    threshold: 40000 
  },
  tds_194q: { 
    code: "194Q", 
    description: "Purchase of Goods", 
    rate: 0.1, 
    threshold: 5000000 
  },
} as const;

// GST rate configurations
export const GST_CATEGORIES = {
  gst_28: { rate: 28, description: "Luxury goods, tobacco, automobiles" },
  gst_18: { rate: 18, description: "Standard rate - most services, consumer durables" },
  gst_12: { rate: 12, description: "Processed foods, computers, hotel rooms" },
  gst_5: { rate: 5, description: "Essential items, transport, small restaurants" },
  gst_0: { rate: 0, description: "Exempt - education, healthcare, fresh food" },
  gst_exempt: { rate: 0, description: "Not applicable / Exempt supply" },
} as const;

// Common HSN/SAC codes
export const COMMON_SAC_CODES = {
  "998311": "Legal services",
  "998312": "Accounting and tax services",
  "998313": "Management consulting",
  "998314": "Advertising services",
  "998315": "Marketing services",
  "998411": "IT consulting",
  "998412": "Software development",
  "997212": "Rental of commercial property",
  "997311": "Freight transport by road",
  "996311": "Hotel accommodation",
} as const;

// Self-transfer detection patterns
const SELF_TRANSFER_PATTERNS = [
  /transfer\s*(to|from)\s*(own|self|personal|savings|current)/i,
  /internal\s*transfer/i,
  /inter[-\s]?bank\s*transfer/i,
  /own\s*account/i,
  /self[-\s]?transfer/i,
  /transfer\s*between\s*accounts/i,
  /neft[-\s]?self/i,
  /imps[-\s]?self/i,
  /rtgs[-\s]?self/i,
  /cash\s*deposit/i,
  /cash\s*withdrawal/i,
  /atm\s*(withdrawal|deposit)/i,
  /fund\s*transfer[-\s]?self/i,
];

// Keywords that indicate self-transfers
const SELF_TRANSFER_KEYWORDS = [
  "self transfer",
  "own account",
  "internal transfer",
  "interbank",
  "cash deposit",
  "cash withdrawal",
  "atm withdrawal",
  "atm deposit",
  "fund sweep",
  "auto sweep",
];

export interface SelfTransferMatch {
  transaction1Id: number;
  transaction2Id: number;
  confidence: number;
  matchType: "amount_date" | "reference" | "pattern" | "description";
  transferType: "internal" | "interbank" | "cash_deposit" | "cash_withdrawal";
}

export interface TaxCategorizationSuggestion {
  transactionId: number;
  suggestedCategory: string;
  suggestedRate: number;
  confidence: number;
  reasoning: string;
  tdsApplicable: boolean;
  gstApplicable: boolean;
}

// Detect if a transaction description suggests a self-transfer
export function detectSelfTransferPattern(description: string): {
  isSelfTransfer: boolean;
  transferType: string | null;
  confidence: number;
} {
  const lowerDesc = description.toLowerCase();
  
  // Check for explicit patterns
  for (const pattern of SELF_TRANSFER_PATTERNS) {
    if (pattern.test(description)) {
      let transferType = "internal";
      if (/cash\s*(deposit|withdrawal)/i.test(description)) {
        transferType = lowerDesc.includes("deposit") ? "cash_deposit" : "cash_withdrawal";
      } else if (/inter[-\s]?bank/i.test(description)) {
        transferType = "interbank";
      } else if (/atm/i.test(description)) {
        transferType = lowerDesc.includes("deposit") ? "cash_deposit" : "cash_withdrawal";
      }
      return { isSelfTransfer: true, transferType, confidence: 90 };
    }
  }
  
  // Check for keywords
  for (const keyword of SELF_TRANSFER_KEYWORDS) {
    if (lowerDesc.includes(keyword)) {
      let transferType = "internal";
      if (keyword.includes("cash") || keyword.includes("atm")) {
        transferType = lowerDesc.includes("deposit") ? "cash_deposit" : "cash_withdrawal";
      }
      return { isSelfTransfer: true, transferType, confidence: 80 };
    }
  }
  
  return { isSelfTransfer: false, transferType: null, confidence: 0 };
}

// Find matching self-transfers across different bank accounts
export async function findSelfTransferPairs(
  dateWindow: number = 3 // Days to look for matching transactions
): Promise<SelfTransferMatch[]> {
  const matches: SelfTransferMatch[] = [];
  const transactions = await storage.getBankTransactions();
  const statements = await storage.getBankStatements();
  
  // Group transactions by statement (account)
  const txByStatement = new Map<number, BankTransaction[]>();
  for (const tx of transactions) {
    if (!txByStatement.has(tx.statementId)) {
      txByStatement.set(tx.statementId, []);
    }
    txByStatement.get(tx.statementId)!.push(tx);
  }
  
  // Skip if only one account
  if (txByStatement.size < 2) {
    return matches;
  }
  
  // Get unmatched transactions
  const unmatchedTx = transactions.filter(
    tx => tx.matchStatus === "unmatched" && !tx.isSelfTransfer
  );
  
  // Look for matching pairs across different accounts
  for (let i = 0; i < unmatchedTx.length; i++) {
    const tx1 = unmatchedTx[i];
    
    for (let j = i + 1; j < unmatchedTx.length; j++) {
      const tx2 = unmatchedTx[j];
      
      // Must be from different accounts
      if (tx1.statementId === tx2.statementId) continue;
      
      // Must be opposite types (one debit, one credit)
      if (tx1.type === tx2.type) continue;
      
      // Check amount match (must be equal or very close)
      const amount1 = Math.abs(parseFloat(tx1.amount));
      const amount2 = Math.abs(parseFloat(tx2.amount));
      const amountDiff = Math.abs(amount1 - amount2);
      const amountMatch = amountDiff < 0.01 || amountDiff / Math.max(amount1, amount2) < 0.001;
      
      if (!amountMatch) continue;
      
      // Check date proximity
      const date1 = new Date(tx1.transactionDate);
      const date2 = new Date(tx2.transactionDate);
      const daysDiff = Math.abs(date1.getTime() - date2.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysDiff > dateWindow) continue;
      
      // Calculate confidence based on various factors
      let confidence = 70; // Base confidence for amount + date match
      let matchType: SelfTransferMatch["matchType"] = "amount_date";
      
      // Boost confidence if references match
      if (tx1.reference && tx2.reference) {
        const ref1 = tx1.reference.toLowerCase().replace(/[^a-z0-9]/g, "");
        const ref2 = tx2.reference.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (ref1 === ref2 || ref1.includes(ref2) || ref2.includes(ref1)) {
          confidence += 15;
          matchType = "reference";
        }
      }
      
      // Check for self-transfer patterns in descriptions
      const pattern1 = detectSelfTransferPattern(tx1.description || "");
      const pattern2 = detectSelfTransferPattern(tx2.description || "");
      
      if (pattern1.isSelfTransfer || pattern2.isSelfTransfer) {
        confidence += 10;
        matchType = "pattern";
      }
      
      // Boost for same-day transactions
      if (daysDiff < 1) {
        confidence += 5;
      }
      
      // Determine transfer type
      let transferType: SelfTransferMatch["transferType"] = "internal";
      if (pattern1.transferType === "cash_deposit" || pattern2.transferType === "cash_deposit") {
        transferType = "cash_deposit";
      } else if (pattern1.transferType === "cash_withdrawal" || pattern2.transferType === "cash_withdrawal") {
        transferType = "cash_withdrawal";
      } else if (pattern1.transferType === "interbank" || pattern2.transferType === "interbank") {
        transferType = "interbank";
      }
      
      matches.push({
        transaction1Id: tx1.id,
        transaction2Id: tx2.id,
        confidence: Math.min(confidence, 100),
        matchType,
        transferType,
      });
    }
  }
  
  // Sort by confidence descending
  matches.sort((a, b) => b.confidence - a.confidence);
  
  return matches;
}

// Pair two transactions as self-transfers
export async function pairSelfTransfers(
  tx1Id: number,
  tx2Id: number,
  transferType: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Update both transactions
    await storage.updateBankTransaction(tx1Id, {
      isSelfTransfer: true,
      pairedTransactionId: tx2Id,
      transferType,
      matchStatus: "self_transfer",
    });
    
    await storage.updateBankTransaction(tx2Id, {
      isSelfTransfer: true,
      pairedTransactionId: tx1Id,
      transferType,
      matchStatus: "self_transfer",
    });
    
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// Suggest tax categorization based on transaction description
export function suggestTaxCategory(
  description: string,
  amount: number,
  type: "debit" | "credit",
  vendorName?: string
): TaxCategorizationSuggestion {
  const lowerDesc = description.toLowerCase();
  const lowerVendor = (vendorName || "").toLowerCase();
  
  let suggestedCategory = "no_tax";
  let suggestedRate = 0;
  let confidence = 50;
  let reasoning = "Default - no tax category detected";
  let tdsApplicable = false;
  let gstApplicable = false;
  
  // Only outgoing payments (debits) typically have TDS
  if (type === "debit") {
    // Professional services - TDS 194J
    if (/consultant|consulting|professional|legal|advocate|lawyer|architect|chartered accountant|ca\s|auditor/i.test(lowerDesc + lowerVendor)) {
      if (amount >= TDS_CATEGORIES.tds_194j.threshold) {
        suggestedCategory = "tds_194j";
        suggestedRate = TDS_CATEGORIES.tds_194j.rate;
        tdsApplicable = true;
        gstApplicable = true;
        confidence = 85;
        reasoning = "Professional/technical services detected - TDS u/s 194J applicable";
      }
    }
    // Contractor payments - TDS 194C
    else if (/contractor|contract|labour|labor|construction|maintenance|repair|housekeeping|security|transport|freight|logistics/i.test(lowerDesc + lowerVendor)) {
      if (amount >= TDS_CATEGORIES.tds_194c.threshold) {
        suggestedCategory = "tds_194c";
        suggestedRate = TDS_CATEGORIES.tds_194c.rate;
        tdsApplicable = true;
        gstApplicable = true;
        confidence = 80;
        reasoning = "Contractor/contract services detected - TDS u/s 194C applicable";
      }
    }
    // Commission - TDS 194H
    else if (/commission|brokerage|agent|broker|intermediary/i.test(lowerDesc + lowerVendor)) {
      if (amount >= TDS_CATEGORIES.tds_194h.threshold) {
        suggestedCategory = "tds_194h";
        suggestedRate = TDS_CATEGORIES.tds_194h.rate;
        tdsApplicable = true;
        gstApplicable = true;
        confidence = 85;
        reasoning = "Commission/brokerage detected - TDS u/s 194H applicable";
      }
    }
    // Rent - TDS 194I
    else if (/rent|lease|rental|property|office space|warehouse/i.test(lowerDesc + lowerVendor)) {
      if (amount >= TDS_CATEGORIES.tds_194i_rent_land.threshold / 12) { // Monthly
        suggestedCategory = "tds_194i_rent_land";
        suggestedRate = TDS_CATEGORIES.tds_194i_rent_land.rate;
        tdsApplicable = true;
        gstApplicable = true;
        confidence = 80;
        reasoning = "Rent payment detected - TDS u/s 194I applicable";
      }
    }
    // Interest - TDS 194A
    else if (/interest|loan|borrowing|finance charge/i.test(lowerDesc)) {
      if (amount >= TDS_CATEGORIES.tds_194a.threshold) {
        suggestedCategory = "tds_194a";
        suggestedRate = TDS_CATEGORIES.tds_194a.rate;
        tdsApplicable = true;
        confidence = 75;
        reasoning = "Interest payment detected - TDS u/s 194A applicable";
      }
    }
    
    // GST categories for payments
    if (!tdsApplicable) {
      // Standard services - GST 18%
      if (/service|software|subscription|saas|cloud|hosting|telecom|mobile|internet/i.test(lowerDesc)) {
        suggestedCategory = "gst_18";
        suggestedRate = 18;
        gstApplicable = true;
        confidence = 70;
        reasoning = "Service transaction detected - Standard GST 18% applicable";
      }
      // Hotel/restaurant - GST 12%
      else if (/hotel|restaurant|food|catering|travel|accommodation/i.test(lowerDesc)) {
        suggestedCategory = "gst_12";
        suggestedRate = 12;
        gstApplicable = true;
        confidence = 70;
        reasoning = "Hospitality expense detected - GST 12% applicable";
      }
      // Transport - GST 5%
      else if (/taxi|cab|uber|ola|transport|courier|shipping/i.test(lowerDesc)) {
        suggestedCategory = "gst_5";
        suggestedRate = 5;
        gstApplicable = true;
        confidence = 70;
        reasoning = "Transport expense detected - GST 5% applicable";
      }
    }
  }
  
  // For credits (income), primarily GST on sales
  if (type === "credit") {
    if (/sale|invoice|revenue|service fee|consulting fee/i.test(lowerDesc)) {
      suggestedCategory = "gst_18";
      suggestedRate = 18;
      gstApplicable = true;
      confidence = 70;
      reasoning = "Sales/service income detected - GST 18% applicable for collection";
    }
  }
  
  return {
    transactionId: 0, // Will be set by caller
    suggestedCategory,
    suggestedRate,
    confidence,
    reasoning,
    tdsApplicable,
    gstApplicable,
  };
}

// Auto-categorize transactions for tax compliance
export async function autoCategorizeTaxTransactions(): Promise<{
  categorized: number;
  suggestions: TaxCategorizationSuggestion[];
}> {
  const transactions = await storage.getBankTransactions();
  const suggestions: TaxCategorizationSuggestion[] = [];
  let categorized = 0;
  
  for (const tx of transactions) {
    // Skip if already categorized
    if (tx.taxCategory) continue;
    
    const suggestion = suggestTaxCategory(
      tx.description || "",
      Math.abs(parseFloat(tx.amount)),
      tx.type as "debit" | "credit"
    );
    
    suggestion.transactionId = tx.id;
    
    // Only include suggestions with reasonable confidence
    if (suggestion.confidence >= 70) {
      suggestions.push(suggestion);
      
      // Auto-apply high-confidence categorizations
      if (suggestion.confidence >= 85) {
        await storage.updateBankTransaction(tx.id, {
          taxCategory: suggestion.suggestedCategory,
          gstRate: suggestion.gstApplicable ? String(suggestion.suggestedRate) : null,
          tdsRate: suggestion.tdsApplicable ? String(suggestion.suggestedRate) : null,
        });
        categorized++;
      }
    }
  }
  
  return { categorized, suggestions };
}

// Calculate TDS amount for a transaction
export function calculateTDS(
  amount: number,
  tdsCategory: keyof typeof TDS_CATEGORIES,
  isIndividual: boolean = false
): { tdsAmount: number; rate: number; netPayable: number } {
  const category = TDS_CATEGORIES[tdsCategory];
  if (!category) {
    return { tdsAmount: 0, rate: 0, netPayable: amount };
  }
  
  // Check threshold
  if (amount < category.threshold) {
    return { tdsAmount: 0, rate: 0, netPayable: amount };
  }
  
  const rate = isIndividual && "rateIndividual" in category 
    ? category.rateIndividual 
    : category.rate;
  
  const tdsAmount = (amount * rate) / 100;
  const netPayable = amount - tdsAmount;
  
  return { tdsAmount, rate, netPayable };
}

// Calculate GST breakdown
export function calculateGST(
  amount: number,
  gstRate: number,
  isInclusive: boolean = false
): { 
  baseAmount: number; 
  cgst: number; 
  sgst: number; 
  igst: number; 
  totalGST: number; 
  totalAmount: number 
} {
  let baseAmount: number;
  let totalGST: number;
  
  if (isInclusive) {
    // Amount includes GST
    baseAmount = (amount * 100) / (100 + gstRate);
    totalGST = amount - baseAmount;
  } else {
    // Amount excludes GST
    baseAmount = amount;
    totalGST = (amount * gstRate) / 100;
  }
  
  // For intra-state: CGST + SGST (split equally)
  // For inter-state: IGST (full amount)
  const halfGST = totalGST / 2;
  
  return {
    baseAmount: Math.round(baseAmount * 100) / 100,
    cgst: Math.round(halfGST * 100) / 100,
    sgst: Math.round(halfGST * 100) / 100,
    igst: Math.round(totalGST * 100) / 100,
    totalGST: Math.round(totalGST * 100) / 100,
    totalAmount: Math.round((baseAmount + totalGST) * 100) / 100,
  };
}

// Scheduled job for self-transfer detection
export async function runSelfTransferDetection(): Promise<{
  pairsFound: number;
  pairsMade: number;
}> {
  console.log("[Bookkeeping] Running self-transfer detection...");
  
  const matches = await findSelfTransferPairs(3);
  let pairsMade = 0;
  
  // Process high-confidence matches automatically
  const processedTxIds = new Set<number>();
  
  for (const match of matches) {
    // Skip if either transaction already processed
    if (processedTxIds.has(match.transaction1Id) || processedTxIds.has(match.transaction2Id)) {
      continue;
    }
    
    // Auto-pair high-confidence matches
    if (match.confidence >= 85) {
      const result = await pairSelfTransfers(
        match.transaction1Id,
        match.transaction2Id,
        match.transferType
      );
      
      if (result.success) {
        pairsMade++;
        processedTxIds.add(match.transaction1Id);
        processedTxIds.add(match.transaction2Id);
      }
    }
  }
  
  console.log(`[Bookkeeping] Found ${matches.length} potential pairs, made ${pairsMade} pairs`);
  
  return { pairsFound: matches.length, pairsMade };
}
