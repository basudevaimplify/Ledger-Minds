import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { storage } from "../utils/storage";

const { mockSelect, mockFrom, mockWhere } = vi.hoisted(() => {
    const mockWhere = vi.fn();
    const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
    const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
    return { mockSelect, mockFrom, mockWhere };
});

vi.mock("../../config/db", () => ({
    db: {
        select: mockSelect,
    },
}));

// Mock drizzle-orm helper functions to just return string identifiers for verification
vi.mock("drizzle-orm", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        and: vi.fn(),
        ne: vi.fn(),
        eq: vi.fn(),
    };
});

describe("Storage Utils - Dashboard Metrics", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("getAgingReport", () => {
        it("should bucket AR invoices correctly", async () => {
            const today = new Date();
            // Test data
            // 1. Current (Due tomorrow)
            const currentDue = new Date(today); currentDue.setDate(today.getDate() + 1);
            // 2. 15 Days Overdue
            const days15 = new Date(today); days15.setDate(today.getDate() - 15);
            // 3. 45 Days Overdue
            const days45 = new Date(today); days45.setDate(today.getDate() - 45);
            // 4. 75 Days Overdue
            const days75 = new Date(today); days75.setDate(today.getDate() - 75);
            // 5. 100 Days Overdue
            const days100 = new Date(today); days100.setDate(today.getDate() - 100);

            const mockData = [
                { dueDate: currentDue, totalAmount: "100", paidAmount: "0" }, // Current
                { dueDate: days15, totalAmount: "200", paidAmount: "50" },   // 1-30 (150 balance)
                { dueDate: days45, totalAmount: "300", paidAmount: "0" },    // 31-60 (300 balance)
                { dueDate: days75, totalAmount: "400", paidAmount: "0" },    // 61-90 (400 balance)
                { dueDate: days100, totalAmount: "500", paidAmount: "0" },   // 90+ (500 balance)
                { dueDate: days100, totalAmount: "100", paidAmount: "100" }  // Fully paid (Should be ignored)
            ];

            // Setup mock return
            mockWhere.mockResolvedValue(mockData);

            const report = await storage.getAgingReport("ar");

            expect(report).toHaveLength(5);
            expect(report[0].label).toBe("Current");
            expect(report[0].amount).toBe(100);

            expect(report[1].label).toBe("1-30 Days");
            expect(report[1].amount).toBe(150);

            expect(report[2].label).toBe("31-60 Days");
            expect(report[2].amount).toBe(300);

            expect(report[3].label).toBe("61-90 Days");
            expect(report[3].amount).toBe(400);

            expect(report[4].label).toBe("Over 90 Days");
            expect(report[4].amount).toBe(500);
        });

        it("should bucket AP bills correctly", async () => {
            const today = new Date();
            const days10 = new Date(today); days10.setDate(today.getDate() - 10);

            const mockData = [
                { dueDate: days10, totalAmount: "1000", paidAmount: "0" }
            ];

            mockWhere.mockResolvedValue(mockData);

            const report = await storage.getAgingReport("ap");

            expect(report[1].label).toBe("1-30 Days");
            expect(report[1].amount).toBe(1000);
        });
    });
});
