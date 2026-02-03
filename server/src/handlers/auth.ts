import { Express, Request, Response, NextFunction, RequestHandler } from "express";
import session from "express-session";
import connectPg from "connect-pg-simple";
import bcrypt from "bcryptjs";
import { db } from "../../config/db";
import { users, sessions, roles, ROLE_PERMISSIONS, type RoleName } from "@shared/schema";
import { eq } from "drizzle-orm";
import { authLimiter } from "../utils/rate-limit";

declare module "express-session" {
  interface SessionData {
    userId: string;
    username: string;
    roleId: number | null;
    roleName: RoleName | null;
  }
}

export function setupSession(app: Express) {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });

  app.set("trust proxy", 1);
  app.use(
    session({
      secret: process.env.SESSION_SECRET!,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: sessionTtl,
      },
    })
  );
}

// Cache for role name lookups to avoid repeated DB queries
const roleNameCache = new Map<number, RoleName | null>();

// Get role name from role ID by looking up the database
async function getRoleName(roleId: number | null): Promise<RoleName | null> {
  if (!roleId) return null;

  // Check cache first
  if (roleNameCache.has(roleId)) {
    return roleNameCache.get(roleId) ?? null;
  }

  // Lookup in database
  try {
    const [role] = await db.select({ name: roles.name }).from(roles).where(eq(roles.id, roleId));
    const roleName = (role?.name as RoleName) || null;
    roleNameCache.set(roleId, roleName);
    return roleName;
  } catch (error) {
    console.error("Error looking up role name:", error);
    return null;
  }
}

// Clear role cache (call when roles are updated)
export function clearRoleCache(): void {
  roleNameCache.clear();
}

// Check if user has specific permission
export function hasPermission(roleName: RoleName | null, permission: string): boolean {
  if (!roleName) return false;
  const permissions = ROLE_PERMISSIONS[roleName] as readonly string[];
  return permissions.includes(permission);
}

// Middleware to check authentication
export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (req.session.userId) {
    return next();
  }
  res.status(401).json({ message: "Not authenticated" });
};

// Middleware to require specific permission
export function requirePermission(permission: string): RequestHandler {
  return (req, res, next) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    if (!hasPermission(req.session.roleName || null, permission)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    next();
  };
}

// Middleware to require any of multiple permissions
export function requireAnyPermission(...permissions: string[]): RequestHandler {
  return (req, res, next) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const hasAny = permissions.some(p => hasPermission(req.session.roleName || null, p));
    if (!hasAny) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    next();
  };
}

// Check if user's role has access to a document based on accessRoles
export function checkDocumentAccess(documentAccessRoles: string[], userRoleName: string | null): boolean {
  if (!userRoleName) return false;
  if (documentAccessRoles.length === 0) return true; // No ACL means open access
  return documentAccessRoles.includes(userRoleName);
}

// Get scope-based filter for queries based on user role
export function getScopeFilter(roleName: RoleName | null, userId: string): { scope: 'all' | 'project' | 'client' | 'own', userId: string } {
  if (!roleName) return { scope: 'own', userId };

  // ORG scope - can see everything
  if (['finance_admin', 'finance_approver', 'platform_admin'].includes(roleName)) {
    return { scope: 'all', userId };
  }

  // READ-ONLY scope - can view all but not modify
  if (['leadership', 'investor'].includes(roleName)) {
    return { scope: 'all', userId };
  }

  // PROJECT scope - can see project-related items
  if (roleName === 'project_owner') {
    return { scope: 'project', userId };
  }

  // CLIENT scope - can see client-related items
  if (roleName === 'sales_crm_owner') {
    return { scope: 'client', userId };
  }

  // Default to own data only
  return { scope: 'own', userId };
}

export function registerAuthRoutes(app: Express) {
  // Get current user
  app.get("/api/auth/user", async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.session.userId));

    if (!user) {
      req.session.destroy(() => { });
      return res.status(401).json({ message: "User not found" });
    }

    const roleName = await getRoleName(user.roleId);
    const permissions = roleName ? ROLE_PERMISSIONS[roleName] : [];

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName,
      permissions,
    });
  });

  // Login
  app.post("/api/auth/login", authLimiter, async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Username and password required" });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const roleName = await getRoleName(user.roleId);
    const permissions = roleName ? ROLE_PERMISSIONS[roleName] : [];

    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.roleId = user.roleId;
    req.session.roleName = roleName;

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName,
      permissions,
    });
  });

  // Register
  app.post("/api/auth/register", authLimiter, async (req: Request, res: Response) => {
    const { username, email, password, firstName, lastName, roleId } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Username and password required" });
    }

    // Validate roleId if provided
    let validatedRoleId = 8; // Default to Employee role
    if (roleId) {
      const parsedRoleId = typeof roleId === 'string' ? parseInt(roleId, 10) : roleId;
      if (!isNaN(parsedRoleId) && parsedRoleId >= 1 && parsedRoleId <= 8) {
        // Verify role exists in database
        const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.id, parsedRoleId));
        if (role) {
          validatedRoleId = parsedRoleId;
        } else {
          console.warn(`Invalid roleId ${parsedRoleId} provided, defaulting to Employee`);
        }
      } else {
        console.warn(`Invalid roleId format: ${roleId}, defaulting to Employee`);
      }
    }

    // Check if username exists
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));

    if (existing) {
      return res.status(400).json({ message: "Username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [user] = await db
      .insert(users)
      .values({
        username,
        email: email || null,
        password: hashedPassword,
        firstName: firstName || null,
        lastName: lastName || null,
        roleId: validatedRoleId,
      })
      .returning();

    const roleName = await getRoleName(user.roleId);
    const permissions = roleName ? ROLE_PERMISSIONS[roleName] : [];

    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.roleId = user.roleId;
    req.session.roleName = roleName;

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName,
      permissions,
    });
  });

  // Logout
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out successfully" });
    });
  });

  // Get available roles from database
  app.get("/api/auth/roles", async (req: Request, res: Response) => {
    try {
      const dbRoles = await db.select({
        id: roles.id,
        name: roles.name,
        description: roles.description,
      }).from(roles).orderBy(roles.id);

      const formattedRoles = dbRoles.map(role => ({
        id: role.id,
        name: role.name,
        displayName: role.description || role.name,
      }));

      res.json(formattedRoles);
    } catch (error) {
      console.error("Error fetching roles:", error);
      res.status(500).json({ message: "Failed to fetch roles" });
    }
  });

  // Get all users (Platform Admin only)
  app.get("/api/users", isAuthenticated, requirePermission("manage_users"), async (req: Request, res: Response) => {
    try {
      const allUsers = await db.select({
        id: users.id,
        username: users.username,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        roleId: users.roleId,
        createdAt: users.createdAt,
      }).from(users).orderBy(users.createdAt);

      res.json(allUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });
}
