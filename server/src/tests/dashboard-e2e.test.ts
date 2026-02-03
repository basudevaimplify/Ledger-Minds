import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { registerRoutes } from "../handlers/routes";
import { createServer } from "http";
import { db } from "../../config/db";
import { invoices, vendorBills, customers, vendors } from "@shared/schema";

// We want to test REAL storage, so we do NOT mock generic storage utils
// But we might need to mock specific external integrations if any (like OpenAI)
vi.mock("openai", () => {
    return {
        default: class OpenAI {
            chat = {
                completions: {
                    create: vi.fn().mockResolvedValue({
                        choices: [{ delta: { content: "Test response" } }]
                    })
                }
            }
        }
    }
});

// Using the same setup.ts mocks for auth bypass
// Ensure setup.ts is loaded by vitest.config.ts or implicitly

describe("Dashboard E2E Verification", () => {
    let app: express.Express;
    let server: any;
    let customerId: number;
    let vendorId: number;

    beforeEach(async () => {
        app = express();
        app.use(express.json());
        server = createServer(app);
        await registerRoutes(server, app);

        // Setup test data in DB directly to ensure dependencies exist
        // 1. Create a customer
        const [cust] = await db.insert(customers).values({
            name: "Test Customer E2E",
            code: `CUST-${Date.now()}`,
            email: `test-${Date.now()}@cust.com`,
            isActive: true,
            address: "123 Test St"
        }).returning();
        customerId = cust.id;

        // 2. Create a vendor
        const [vend] = await db.insert(vendors).values({
            name: "Test Vendor E2E",
            code: `VEND-${Date.now()}`,
            email: "test@vend.com",
            isActive: true,
            address: "456 Vend Ave"
        }).returning();
        vendorId = vend.id;
    });

    const authHeaders = {
        "x-test-auth": "true",
        "x-test-role": "finance_admin",
        "x-test-user-id": "1"
    };

    it("should update dashboard stats when invoices and bills are created", async () => {
        // 1. BASELINE
        const resBase = await request(app)
            .get("/api/dashboard/stats")
            .set(authHeaders)
            .expect(200);

        const baseRevenue = Number(resBase.body.totalRevenue);
        const baseExpenses = Number(resBase.body.totalExpenses);
        const baseAR = Number(resBase.body.accountsReceivable);
        const baseAP = Number(resBase.body.accountsPayable);

        console.log("BASELINE:", { baseRevenue, baseExpenses, baseAR, baseAP });

        // 2. CREATE INVOICE ($10,000)
        // We can use the API if it exists, or insert directly if simpler.
        // Let's try to use the API to mimic user action, assuming POST /api/invoices exists and follows standard patterns.
        // If not sure, we use DB insert. Given the task is about dashboard, DB insert is safer to avoid unrelated API failures.
        // Wait, the goal is verification. Inserting via DB confirms the READ path works.

        await db.insert(invoices).values({
            customerId,
            invoiceNumber: `INV-${Date.now()}`,
            subtotal: "10000.00",
            totalAmount: "10000.00",
            invoiceDate: new Date(),
            dueDate: new Date(Date.now() + 86400000), // Due tomorrow (Current)
            description: "Verification Invoice",
            status: "sent",
            items: [] // Simplified
        });

        // 3. VERIFY AFTER INVOICE
        const resAfterInv = await request(app)
            .get("/api/dashboard/stats")
            .set(authHeaders)
            .expect(200);

        const newRevenue = Number(resAfterInv.body.totalRevenue);
        const newAR = Number(resAfterInv.body.accountsReceivable);

        console.log("AFTER INVOICE:", { newRevenue, newAR });

        // Revenue might not go up if it's cash basis, but AR definitely should.
        // Actually calculateMisMetrics usually sums invoices for accrual basis revenue.
        expect(newAR).toBeCloseTo(baseAR + 10000, 2);
        // If revenue is accrual based:
        expect(newRevenue).toBeCloseTo(baseRevenue + 10000, 2);

        // 4. CREATE VENDOR BILL ($5,000)
        await db.insert(vendorBills).values({
            vendorId,
            billNumber: `BILL-${Date.now()}`,
            subtotal: "5000.00",
            totalAmount: "5000.00",
            billDate: new Date(),
            dueDate: new Date(Date.now() + 86400000),
            description: "Verification Bill",
            status: "approved", // Must be approved to count as payable
            items: []
        });

        // 5. VERIFY AFTER BILL
        const resAfterBill = await request(app)
            .get("/api/dashboard/stats")
            .set(authHeaders)
            .expect(200);

        const newExpenses = Number(resAfterBill.body.totalExpenses);
        const newAP = Number(resAfterBill.body.accountsPayable);

        console.log("AFTER BILL:", { newExpenses, newAP });

        expect(newAP).toBeCloseTo(baseAP + 5000, 2);
        expect(newExpenses).toBeCloseTo(baseExpenses + 5000, 2);

        // Check Net Income
        const expectedbaseNet = baseRevenue - baseExpenses;
        const expectedNewNet = newRevenue - newExpenses;
        // (base + 10k) - (base_exp + 5k) = base_net + 5k
        expect(Number(resAfterBill.body.netIncome)).toBeCloseTo(expectedNewNet, 2);
    });
});
