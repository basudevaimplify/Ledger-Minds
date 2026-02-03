import { vi, beforeAll, afterAll, afterEach } from "vitest";

// Mock environment variables
process.env.SESSION_SECRET = "test-secret";
process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/financeai";

// Mock auth middleware to simulate logged-in user
vi.mock("../handlers/auth", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        isAuthenticated: (req: any, res: any, next: any) => {
            if (req.headers["x-test-auth"] === "true") {
                // Ensure session exists (mock it partially if needed or extend existing)
                if (!req.session) req.session = {} as any;

                // Mock session methods if they don't exist (in case middleware failed)
                if (!req.session.touch) req.session.touch = () => { };
                if (!req.session.save) req.session.save = (cb: any) => { if (cb) cb(); return {} as any; };

                Object.assign(req.session, {
                    userId: req.headers["x-test-user-id"] || "test-user-id",
                    roleName: req.headers["x-test-role"] || "employee",
                });
                return next();
            }
            res.status(401).json({ message: "Not authenticated" });
        },
        // We keep HasPermission real or mock? 
        // Real is better to test the logic, but it depends on ROLE_PERMISSIONS constant which is imported.
        // The original `hasPermission` is a pure function, so we can use the real one if we don't mock the whole module.
        // But we mocked the whole module above. Let's re-export the real hasPermission if possible.
        // Actually, let's just mock isAuthenticated and leave the rest if possible, or re-implement hasPermission mock if needed.
        // For now, let's try to verify if `hasPermission` is exported from the mock.
        hasPermission: (roleName: string, permission: string) => {
            // Simple mock of logic for testing without DB
            const ROLE_PERMISSIONS: any = {
                finance_admin: ["create_invoices", "approve_invoices", "create_bills", "approve_bills", "manage_vendors"],
                employee: ["view_own_data"],
                // Add others as needed for tests
            };
            return ROLE_PERMISSIONS[roleName]?.includes(permission) || false;
        }
    };
});
