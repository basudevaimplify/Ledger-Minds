import { storage } from "./storage";
import type { 
  GstReturnInvoice, 
  VendorBill, 
  GstReconciliationItem,
  GstMatchingConfig,
  InsertGstReconciliationItem 
} from "@shared/schema";

interface MatchResult {
  gstrInvoiceId?: number;
  vendorBillId?: number;
  matchStatus: "matched" | "mismatched" | "missing_in_gstr" | "missing_in_books" | "pending";
  matchType?: "exact" | "fuzzy" | "manual";
  matchScore: number;
  mismatchReasons?: {
    invoiceNumber?: boolean;
    invoiceDate?: boolean;
    taxableValue?: boolean;
    igst?: boolean;
    cgst?: boolean;
    sgst?: boolean;
    supplierGstin?: boolean;
  };
  varianceAmount?: string;
}

function normalizeInvoiceNumber(invoiceNumber: string): string {
  return invoiceNumber
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^0+/, "");
}

function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;
  const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
  
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function fuzzyInvoiceMatch(inv1: string, inv2: string): number {
  const norm1 = normalizeInvoiceNumber(inv1);
  const norm2 = normalizeInvoiceNumber(inv2);
  
  if (norm1 === norm2) return 100;
  
  const maxLen = Math.max(norm1.length, norm2.length);
  if (maxLen === 0) return 0;
  
  const distance = levenshteinDistance(norm1, norm2);
  const similarity = ((maxLen - distance) / maxLen) * 100;
  
  if (norm1.includes(norm2) || norm2.includes(norm1)) {
    return Math.max(similarity, 85);
  }
  
  return similarity;
}

function dateDiffInDays(date1: Date | null, date2: Date | null): number | null {
  if (!date1 || !date2) return null;
  const diffTime = Math.abs(date1.getTime() - date2.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function amountVariance(amount1: string | number, amount2: string | number): { diff: number; percent: number } {
  const a1 = typeof amount1 === "string" ? parseFloat(amount1) : amount1;
  const a2 = typeof amount2 === "string" ? parseFloat(amount2) : amount2;
  const diff = Math.abs(a1 - a2);
  const percent = a1 !== 0 ? (diff / Math.abs(a1)) * 100 : (a2 !== 0 ? 100 : 0);
  return { diff, percent };
}

export function matchInvoices(
  gstrInvoice: GstReturnInvoice,
  vendorBill: VendorBill,
  config: GstMatchingConfig
): MatchResult {
  const mismatchReasons: MatchResult["mismatchReasons"] = {};
  let score = 100;
  
  const invoiceMatchScore = fuzzyInvoiceMatch(
    gstrInvoice.invoiceNumber,
    vendorBill.billNumber
  );
  
  if (config.invoiceNumberTolerance === "exact") {
    if (invoiceMatchScore < 100) {
      mismatchReasons.invoiceNumber = true;
      score -= 30;
    }
  } else if (config.invoiceNumberTolerance === "prefix") {
    if (invoiceMatchScore < 85) {
      mismatchReasons.invoiceNumber = true;
      score -= 25;
    }
  } else {
    if (invoiceMatchScore < 70) {
      mismatchReasons.invoiceNumber = true;
      score -= 20;
    } else if (invoiceMatchScore < 90) {
      score -= (90 - invoiceMatchScore) * 0.3;
    }
  }
  
  const gstrDate = gstrInvoice.invoiceDate ? new Date(gstrInvoice.invoiceDate) : null;
  const billDate = vendorBill.billDate ? new Date(vendorBill.billDate) : null;
  const dateDiff = dateDiffInDays(gstrDate, billDate);
  
  if (dateDiff !== null && dateDiff > (config.invoiceDateToleranceDays || 0)) {
    mismatchReasons.invoiceDate = true;
    score -= Math.min(20, dateDiff * 2);
  }
  
  const gstrGstin = gstrInvoice.supplierGstin?.toUpperCase();
  const billGstin = (vendorBill.vendorGstin || vendorBill.extractedGstin)?.toUpperCase();
  
  if (gstrGstin && billGstin && gstrGstin !== billGstin) {
    mismatchReasons.supplierGstin = true;
    score -= 40;
  }
  
  const taxableVariance = amountVariance(
    gstrInvoice.taxableValue || "0",
    vendorBill.subtotal
  );
  const taxableTolerancePercent = parseFloat(config.taxableValueTolerancePercent?.toString() || "0");
  const absoluteTolerance = parseFloat(config.absoluteToleranceAmount?.toString() || "1");
  
  if (taxableVariance.diff > absoluteTolerance && taxableVariance.percent > taxableTolerancePercent) {
    mismatchReasons.taxableValue = true;
    score -= Math.min(25, taxableVariance.percent * 2);
  }
  
  const igstVariance = amountVariance(
    gstrInvoice.igstAmount || "0",
    vendorBill.igstAmount || "0"
  );
  const taxTolerancePercent = parseFloat(config.taxAmountTolerancePercent?.toString() || "0");
  
  if (igstVariance.diff > absoluteTolerance && igstVariance.percent > taxTolerancePercent) {
    mismatchReasons.igst = true;
    score -= Math.min(15, igstVariance.percent);
  }
  
  const cgstVariance = amountVariance(
    gstrInvoice.cgstAmount || "0",
    vendorBill.cgstAmount || "0"
  );
  if (cgstVariance.diff > absoluteTolerance && cgstVariance.percent > taxTolerancePercent) {
    mismatchReasons.cgst = true;
    score -= Math.min(10, cgstVariance.percent);
  }
  
  const sgstVariance = amountVariance(
    gstrInvoice.sgstAmount || "0",
    vendorBill.sgstAmount || "0"
  );
  if (sgstVariance.diff > absoluteTolerance && sgstVariance.percent > taxTolerancePercent) {
    mismatchReasons.sgst = true;
    score -= Math.min(10, sgstVariance.percent);
  }
  
  score = Math.max(0, Math.min(100, score));
  
  const hasMismatches = Object.keys(mismatchReasons).length > 0;
  const autoMatchThreshold = config.autoMatchThreshold || 95;
  
  let matchStatus: MatchResult["matchStatus"];
  let matchType: MatchResult["matchType"];
  
  if (score >= autoMatchThreshold && !hasMismatches) {
    matchStatus = "matched";
    matchType = "exact";
  } else if (score >= 70 && config.fuzzyMatchEnabled) {
    matchStatus = hasMismatches ? "mismatched" : "matched";
    matchType = "fuzzy";
  } else {
    matchStatus = "mismatched";
    matchType = "fuzzy";
  }
  
  const totalVariance = taxableVariance.diff + igstVariance.diff + cgstVariance.diff + sgstVariance.diff;
  
  return {
    gstrInvoiceId: gstrInvoice.id,
    vendorBillId: vendorBill.id,
    matchStatus,
    matchType,
    matchScore: Math.round(score),
    mismatchReasons: hasMismatches ? mismatchReasons : undefined,
    varianceAmount: totalVariance.toFixed(2),
  };
}

export async function runReconciliation(
  reconciliationId: number,
  gstrInvoices: GstReturnInvoice[],
  vendorBills: VendorBill[],
  config: GstMatchingConfig
): Promise<{
  items: InsertGstReconciliationItem[];
  stats: {
    matched: number;
    mismatched: number;
    missingInGstr: number;
    missingInBooks: number;
  };
}> {
  const items: InsertGstReconciliationItem[] = [];
  const stats = { matched: 0, mismatched: 0, missingInGstr: 0, missingInBooks: 0 };
  
  const matchedGstrIds = new Set<number>();
  const matchedBillIds = new Set<number>();
  
  for (const gstrInv of gstrInvoices) {
    let bestMatch: MatchResult | null = null;
    let bestBill: VendorBill | null = null;
    
    for (const bill of vendorBills) {
      if (matchedBillIds.has(bill.id)) continue;
      
      const gstrGstin = gstrInv.supplierGstin?.toUpperCase();
      const billGstin = (bill.vendorGstin || bill.extractedGstin)?.toUpperCase();
      if (gstrGstin && billGstin && gstrGstin !== billGstin) continue;
      
      const result = matchInvoices(gstrInv, bill, config);
      
      if (!bestMatch || result.matchScore > bestMatch.matchScore) {
        bestMatch = result;
        bestBill = bill;
      }
    }
    
    if (bestMatch && bestBill && bestMatch.matchScore >= 50) {
      matchedGstrIds.add(gstrInv.id);
      matchedBillIds.add(bestBill.id);
      
      const itcAmount = parseFloat(gstrInv.igstAmount || "0") + 
        parseFloat(gstrInv.cgstAmount || "0") + 
        parseFloat(gstrInv.sgstAmount || "0");
      
      items.push({
        reconciliationId,
        gstrInvoiceId: gstrInv.id,
        vendorBillId: bestBill.id,
        matchStatus: bestMatch.matchStatus,
        matchType: bestMatch.matchType,
        matchScore: bestMatch.matchScore,
        mismatchReasons: bestMatch.mismatchReasons,
        varianceAmount: bestMatch.varianceAmount,
        itcClaimStatus: bestMatch.matchStatus === "matched" ? "claimed" : "not_claimed",
        itcAmount: itcAmount.toFixed(2),
      });
      
      if (bestMatch.matchStatus === "matched") {
        stats.matched++;
      } else {
        stats.mismatched++;
      }
    } else {
      const itcAmount = parseFloat(gstrInv.igstAmount || "0") + 
        parseFloat(gstrInv.cgstAmount || "0") + 
        parseFloat(gstrInv.sgstAmount || "0");
      
      items.push({
        reconciliationId,
        gstrInvoiceId: gstrInv.id,
        vendorBillId: null,
        matchStatus: "missing_in_books",
        matchScore: 0,
        itcClaimStatus: "not_claimed",
        itcAmount: itcAmount.toFixed(2),
      });
      stats.missingInBooks++;
    }
  }
  
  for (const bill of vendorBills) {
    if (matchedBillIds.has(bill.id)) continue;
    
    const itcAmount = parseFloat(bill.igstAmount || "0") + 
      parseFloat(bill.cgstAmount || "0") + 
      parseFloat(bill.sgstAmount || "0");
    
    items.push({
      reconciliationId,
      gstrInvoiceId: null,
      vendorBillId: bill.id,
      matchStatus: "missing_in_gstr",
      matchScore: 0,
      itcClaimStatus: "ineligible",
      itcAmount: itcAmount.toFixed(2),
    });
    stats.missingInGstr++;
  }
  
  return { items, stats };
}

export function calculateTable4(
  items: GstReconciliationItem[],
  gstrInvoices: Map<number, GstReturnInvoice>
): {
  igst: { eligible: string; ineligible: string; reversed: string };
  cgst: { eligible: string; ineligible: string; reversed: string };
  sgst: { eligible: string; ineligible: string; reversed: string };
  cess: { eligible: string; ineligible: string; reversed: string };
} {
  const result = {
    igst: { eligible: 0, ineligible: 0, reversed: 0 },
    cgst: { eligible: 0, ineligible: 0, reversed: 0 },
    sgst: { eligible: 0, ineligible: 0, reversed: 0 },
    cess: { eligible: 0, ineligible: 0, reversed: 0 },
  };
  
  for (const item of items) {
    if (!item.gstrInvoiceId) continue;
    
    const gstrInv = gstrInvoices.get(item.gstrInvoiceId);
    if (!gstrInv) continue;
    
    const igst = parseFloat(gstrInv.igstAmount || "0");
    const cgst = parseFloat(gstrInv.cgstAmount || "0");
    const sgst = parseFloat(gstrInv.sgstAmount || "0");
    const cess = parseFloat(gstrInv.cessAmount || "0");
    
    if (item.itcClaimStatus === "claimed") {
      result.igst.eligible += igst;
      result.cgst.eligible += cgst;
      result.sgst.eligible += sgst;
      result.cess.eligible += cess;
    } else if (item.itcClaimStatus === "reversed") {
      result.igst.reversed += igst;
      result.cgst.reversed += cgst;
      result.sgst.reversed += sgst;
      result.cess.reversed += cess;
    } else {
      result.igst.ineligible += igst;
      result.cgst.ineligible += cgst;
      result.sgst.ineligible += sgst;
      result.cess.ineligible += cess;
    }
  }
  
  return {
    igst: {
      eligible: result.igst.eligible.toFixed(2),
      ineligible: result.igst.ineligible.toFixed(2),
      reversed: result.igst.reversed.toFixed(2),
    },
    cgst: {
      eligible: result.cgst.eligible.toFixed(2),
      ineligible: result.cgst.ineligible.toFixed(2),
      reversed: result.cgst.reversed.toFixed(2),
    },
    sgst: {
      eligible: result.sgst.eligible.toFixed(2),
      ineligible: result.sgst.ineligible.toFixed(2),
      reversed: result.sgst.reversed.toFixed(2),
    },
    cess: {
      eligible: result.cess.eligible.toFixed(2),
      ineligible: result.cess.ineligible.toFixed(2),
      reversed: result.cess.reversed.toFixed(2),
    },
  };
}

export function parseGstr2bJson(jsonData: any): {
  invoices: Array<{
    supplierGstin: string;
    supplierName?: string;
    invoiceNumber: string;
    invoiceDate?: Date;
    invoiceType?: string;
    placeOfSupply?: string;
    reverseCharge?: boolean;
    taxableValue: string;
    igstAmount: string;
    cgstAmount: string;
    sgstAmount: string;
    cessAmount: string;
    gstRate?: string;
    itcAvailable?: string;
    itcReason?: string;
  }>;
  totals: {
    invoiceCount: number;
    taxableValue: number;
    igst: number;
    cgst: number;
    sgst: number;
    cess: number;
  };
} {
  const invoices: any[] = [];
  const totals = { invoiceCount: 0, taxableValue: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 };
  
  const b2b = jsonData?.data?.docdata?.b2b || jsonData?.b2b || [];
  
  for (const supplier of b2b) {
    const gstin = supplier.ctin || supplier.gstin;
    const name = supplier.trdnm || supplier.tradeName;
    
    for (const inv of (supplier.inv || [])) {
      const taxableValue = parseFloat(inv.val || inv.txval || "0");
      let igst = 0, cgst = 0, sgst = 0, cess = 0;
      
      for (const item of (inv.itms || [])) {
        const det = item.itm_det || item;
        igst += parseFloat(det.iamt || det.igst || "0");
        cgst += parseFloat(det.camt || det.cgst || "0");
        sgst += parseFloat(det.samt || det.sgst || "0");
        cess += parseFloat(det.csamt || det.cess || "0");
      }
      
      invoices.push({
        supplierGstin: gstin,
        supplierName: name,
        invoiceNumber: inv.inum || inv.invoiceNumber,
        invoiceDate: inv.dt ? parseGstDate(inv.dt) : undefined,
        invoiceType: inv.inv_typ || "B2B",
        placeOfSupply: inv.pos,
        reverseCharge: inv.rchrg === "Y",
        taxableValue: taxableValue.toFixed(2),
        igstAmount: igst.toFixed(2),
        cgstAmount: cgst.toFixed(2),
        sgstAmount: sgst.toFixed(2),
        cessAmount: cess.toFixed(2),
        gstRate: inv.rt?.toString(),
        itcAvailable: inv.itc_elg === "Y" ? "Y" : "N",
      });
      
      totals.invoiceCount++;
      totals.taxableValue += taxableValue;
      totals.igst += igst;
      totals.cgst += cgst;
      totals.sgst += sgst;
      totals.cess += cess;
    }
  }
  
  const cdnr = jsonData?.data?.docdata?.cdnr || jsonData?.cdnr || [];
  
  for (const supplier of cdnr) {
    const gstin = supplier.ctin || supplier.gstin;
    const name = supplier.trdnm || supplier.tradeName;
    
    for (const note of (supplier.nt || [])) {
      const taxableValue = parseFloat(note.val || note.txval || "0");
      let igst = 0, cgst = 0, sgst = 0, cess = 0;
      
      for (const item of (note.itms || [])) {
        const det = item.itm_det || item;
        igst += parseFloat(det.iamt || det.igst || "0");
        cgst += parseFloat(det.camt || det.cgst || "0");
        sgst += parseFloat(det.samt || det.sgst || "0");
        cess += parseFloat(det.csamt || det.cess || "0");
      }
      
      invoices.push({
        supplierGstin: gstin,
        supplierName: name,
        invoiceNumber: note.ntnum || note.noteNumber,
        invoiceDate: note.dt ? parseGstDate(note.dt) : undefined,
        invoiceType: "CDNR",
        placeOfSupply: note.pos,
        reverseCharge: note.rchrg === "Y",
        taxableValue: (note.ntty === "C" ? -taxableValue : taxableValue).toFixed(2),
        igstAmount: (note.ntty === "C" ? -igst : igst).toFixed(2),
        cgstAmount: (note.ntty === "C" ? -cgst : cgst).toFixed(2),
        sgstAmount: (note.ntty === "C" ? -sgst : sgst).toFixed(2),
        cessAmount: (note.ntty === "C" ? -cess : cess).toFixed(2),
        gstRate: note.rt?.toString(),
        itcAvailable: note.itc_elg === "Y" ? "Y" : "N",
      });
      
      totals.invoiceCount++;
    }
  }
  
  return { invoices, totals };
}

function parseGstDate(dateStr: string): Date | undefined {
  if (!dateStr) return undefined;
  
  if (dateStr.includes("-")) {
    const parts = dateStr.split("-");
    if (parts[0].length === 4) {
      return new Date(dateStr);
    }
    return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
  }
  
  return new Date(dateStr);
}
