# Prisma Database & Client Generation Rules

These rules provide strict behavioral guardrails for managing Prisma ORM database models, migrations, and type-safe query compilation.

## 1. Synchronizing Prisma Client with Schema Changes

### Constraint
Any change made to `prisma/schema.prisma` (adding new fields, modifying types, creating model relationships) **MUST** be accompanied by client regeneration before compiling the TypeScript bundle.

### Guard Pattern
* **Rule**: Regenerate the Prisma Client whenever schema changes are made.
* **Command**: Run `npx prisma generate` in the root workspace directory.
* **Validation**: Run `npx tsc --noEmit` to verify that there are no type discrepancies or validation errors across the codebase.

## 2. Case-Insensitive Role Checking in API Routes

### Constraint
Prisma schemas and PostgreSQL enums store values in uppercase (e.g., `'ADMIN'`, `'USER'`). However, session properties or validation helpers may normalize role inputs to lowercase. Enforcing strict case-sensitive checks in API route handlers (like `!== "admin"`) will block valid administrators from accessing the endpoint.

### Guard Pattern
* **Rule**: Always handle role checks case-insensitively or check for both uppercase and lowercase variants.
* **Implementation**: Validate the role by checking both cases (`session.user.role === 'admin' || session.user.role === 'ADMIN'`), or compare using `.toUpperCase()` or `.toLowerCase()`.
* **Example**:
  ```typescript
  // INCORRECT (Fails if role is "ADMIN")
  if (session.user.role !== "admin") { ... }

  // CORRECT
  if (session.user.role !== "admin" && session.user.role !== "ADMIN") { ... }
  ```
