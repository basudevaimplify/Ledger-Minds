
// Run with: npx tsx --env-file=.env server/src/scripts/verify-dashboard.ts

import { db } from "../../config/db";
import { invoices, vendorBills, customers, vendors } from "@shared/schema";
import { storage } from "../utils/storage";

async function run() {
    console.log("Starting Dashboard Verification...");

    // 1. BASELINE
    console.log("\n--- Phase 1: Baseline ---");
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth() + 1;

    const baseMetrics = await storage.calculateMisMetrics(year, month);
    console.log("Baseline Revenue:", baseMetrics.revenue);
    console.log("Baseline Expenses:", baseMetrics.expenses);
    console.log("Baseline Receivables:", baseMetrics.receivables);
    console.log("Baseline Payables:", baseMetrics.payables);

    // 2. CREATE INVOICE
    console.log("\n--- Phase 2: Create Invoice ($10,000) ---");
    // Ensure we have a customer
    let [cust] = await db.select().from(customers).limit(1);
    if (!cust) {
        const suffix = Math.floor(Math.random() * 10000);
        [cust] = await db.insert(customers).values({
            code: `VERIFY-CUST-${suffix}`,
            name: "Verification Customer",
            email: "verify@test.com",
            isActive: true,
            address: "123 Verify St"
        }).returning();
    }

    const invSuffix = Math.floor(Math.random() * 10000);
    await db.insert(invoices).values({
        invoiceNumber: `INV-VERIFY-${invSuffix}`,
        customerId: cust.id,
        subtotal: "10000.00",
        totalAmount: "10000.00",
        invoiceDate: new Date(),
        dueDate: new Date(Date.now() + 86400000),
        notes: "Manual Verification Invoice",
        status: "sent"
    });

    // 3. VERIFY AFTER INVOICE
    const afterInvMetrics = await storage.calculateMisMetrics(year, month);
    console.log("New Revenue:", afterInvMetrics.revenue);
    console.log("New Receivables:", afterInvMetrics.receivables);

    const revDiff = afterInvMetrics.revenue - baseMetrics.revenue;
    const arDiff = afterInvMetrics.receivables - baseMetrics.receivables;

    console.log(`Revenue Delta: ${revDiff} (Expected ~10000)`);
    console.log(`AR Delta: ${arDiff} (Expected ~10000)`);

    // 4. CREATE BILL
    console.log("\n--- Phase 3: Create Bill ($5,000) ---");
    let [vend] = await db.select().from(vendors).limit(1);
    if (!vend) {
        const suffix = Math.floor(Math.random() * 10000);
        [vend] = await db.insert(vendors).values({
            code: `VERIFY-VEND-${suffix}`,
            name: "Verification Vendor",
            email: "verify@vend.com",
            isActive: true,
            address: "456 Vend Ave"
        }).returning();
    }

    const billSuffix = Math.floor(Math.random() * 10000);
    await db.insert(vendorBills).values({
        billNumber: `BILL-VERIFY-${billSuffix}`,
        vendorId: vend.id,
        subtotal: "5000.00",
        totalAmount: "5000.00",
        billDate: new Date(),
        dueDate: new Date(Date.now() + 86400000),
        notes: "Manual Verification Bill",
        status: "approved"
    });

    // 5. VERIFY AFTER BILL
    const afterBillMetrics = await storage.calculateMisMetrics(year, month);
    console.log("New Expenses:", afterBillMetrics.expenses);
    console.log("New Payables:", afterBillMetrics.payables);

    const expDiff = afterBillMetrics.expenses - baseMetrics.expenses;
    const apDiff = afterBillMetrics.payables - baseMetrics.payables;
    const netIncome = afterBillMetrics.revenue - afterBillMetrics.expenses;

    console.log(`Expenses Delta: ${expDiff} (Expected ~5000)`);
    console.log(`AP Delta: ${apDiff} (Expected ~5000)`);
    console.log(`New Net Income: ${netIncome}`);

    console.log("\n--- Verification Complete ---");
    process.exit(0);
}

run().catch(console.error);
