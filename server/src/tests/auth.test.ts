import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import session from "express-session";
import { registerRoutes } from "../handlers/routes";
import { createServer } from "http";

// Need to mock storage to avoid DB calls
vi.mock("../utils/storage", () => ({
    storage: {
        createInvoice: vi.fn().mockResolvedValue({ id: 1, invoiceNumber: "INV-TEST" }),
        createFinanceChatMessage: vi.fn().mockResolvedValue({}),
        getFinanceChatMessages: vi.fn().mockResolvedValue([]),
        createAuditLog: vi.fn().mockResolvedValue({}),
        createNotification: vi.fn().mockResolvedValue({}),
        getUser: vi.fn().mockResolvedValue({ id: 1, username: "admin" }),
        // Add other storage methods if needed
    },
}));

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


describe("Auth & RBAC Tests", () => {
    let app: express.Express;

    beforeEach(async () => {
        app = express();
        app.use(express.json());
        // session setup is handled in registerRoutes -> setupSession


        // Mock user for session if needed, but our middleware mock handles x-test-auth

        const server = createServer(app);
        await registerRoutes(server, app);
    });

    it("should return 401 for unauthenticated access to protected route", async () => {
        const res = await request(app)
            .post("/api/finance-chat/execute")
            .send({ actionType: "create_invoice", actionData: {} });

        expect(res.status).toBe(401);
    });

    it("should allow authenticated user with correct permission (finance_admin -> create_invoice)", async () => {
        const res = await request(app)
            .post("/api/finance-chat/execute")
            .set("x-test-auth", "true")
            .set("x-test-role", "finance_admin") // Has create_invoices
            .send({
                actionType: "create_invoice",
                actionData: { customerId: 1, amount: 100 }
            });

        // It might fail on OpenAI or Logic if we didn't mock enough, but 
        // we expect at least NOT 403. 
        // Ideally 200 or 500 (if logic fails). 
        // Since we mocked storage.createInvoice, it should succeed or fail downstream.
        // However, the prompt says "execution success".
        expect(res.status).not.toBe(403);
        expect([200, 201]).toContain(res.status);
    });

    it("should DENY authenticated user WITHOUT permission (employee -> create_invoice)", async () => {
        const res = await request(app)
            .post("/api/finance-chat/execute")
            .set("x-test-auth", "true")
            .set("x-test-role", "employee") // Does NOT have create_invoices
            .send({
                actionType: "create_invoice",
                actionData: { customerId: 1, amount: 100 }
            });

        expect(res.status).toBe(403);
        expect(res.body.message).toContain("Insufficient permissions");
    });

    it("should DENY authenticated user with unrelated permission (employee -> approve_bill)", async () => {
        const res = await request(app)
            .post("/api/finance-chat/execute")
            .set("x-test-auth", "true")
            .set("x-test-role", "employee")
            .send({
                actionType: "approve_bill",
                actionData: { billId: 1 }
            });

        expect(res.status).toBe(403);
    });
});
