import rateLimit from "express-rate-limit";

// Skip rate limiting for health checks
const skipHealthCheck = (req: any) => req.path === '/health' || req.path === '/health/';

// Global API rate limiter - protects all endpoints
export const globalLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: parseInt(process.env.RATE_LIMIT_GLOBAL_MAX || "100"), // 100 requests per minute per IP logic
    message: { message: "Too many requests, please try again later." },
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable `X-RateLimit-*` headers
    skip: skipHealthCheck,
});

// Strict limit for authentication endpoints (brute-force protection)
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_AUTH_MAX || "5"), // 5 login attempts per 15 minutes
    message: {
        message: "Too many login attempts, please try again after 15 minutes."
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Don't count successful logins against limit
});

// Moderate limit for AI chat endpoints (resource-intensive operations)
export const aiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: parseInt(process.env.RATE_LIMIT_AI_MAX || "20"), // 20 AI requests per minute
    message: {
        message: "AI request limit exceeded, please slow down."
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Limit for document upload endpoints (file processing with OCR)
export const uploadLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: parseInt(process.env.RATE_LIMIT_UPLOAD_MAX || "10"), // 10 uploads per 5 minutes
    message: {
        message: "Upload limit exceeded, please wait before uploading more files."
    },
    standardHeaders: true,
    legacyHeaders: false,
});
