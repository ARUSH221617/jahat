import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tool } from "ai";
import { normalizeUserRole } from "@/lib/validations";
import type { UserRole } from "@prisma/client";

const checkAdmin = async () => {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Unauthorized: Admin access required");
  }
  return session;
};

// Users
export const createUser = tool({
  description: "Create a new user. Requires admin privileges.",
  inputSchema: z.object({
    name: z.string().optional(),
    mobile: z.string().min(1),
    role: z.enum(["user", "admin", "writer", "agent"]).default("user"),
  }),
  execute: async ({ name, mobile, role }) => {
    await checkAdmin();
    const existingUser = await db.user.findUnique({ where: { mobile } });
    if (existingUser) {
      return { error: "User already exists with this mobile" };
    }
    const user = await db.user.create({
      data: {
        name,
        mobile,
        role: normalizeUserRole(role) as UserRole,
      },
    });
    return { success: true, user: { id: user.id, mobile: user.mobile, name: user.name, role: user.role } };
  },
});

export const updateUser = tool({
  description: "Update an existing user. Requires admin privileges.",
  inputSchema: z.object({
    id: z.string(),
    name: z.string().optional(),
    mobile: z.string().min(1).optional(),
    role: z.enum(["user", "admin", "writer", "agent"]).optional(),
  }),
  execute: async ({ id, name, mobile, role }) => {
    await checkAdmin();
    const data: any = {};
    if (name) data.name = name;
    if (mobile) data.mobile = mobile;
    if (role) data.role = normalizeUserRole(role) as UserRole;

    try {
        const user = await db.user.update({
            where: { id },
            data,
        });
        return { success: true, user: { id: user.id, mobile: user.mobile, name: user.name, role: user.role } };
    } catch (e) {
        return { error: "Failed to update user. User might not exist." };
    }
  },
});

export const readUsers = tool({
  description: "List users with optional filtering. Requires admin privileges.",
  inputSchema: z.object({
    query: z.string().optional().describe("Search by name or mobile"),
    role: z.enum(["user", "admin", "writer", "agent"]).optional(),
    limit: z.number().default(10),
  }),
  execute: async ({ query, role, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (query) {
      where.OR = [
        { name: { contains: query, mode: "insensitive" } },
        { mobile: { contains: query, mode: "insensitive" } },
      ];
    }
    if (role) {
      where.role = normalizeUserRole(role) as UserRole;
    }

    const users = await db.user.findMany({
      where,
      take: limit,
      select: { id: true, name: true, mobile: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return { users };
  },
});
