# Prisma Database & Client Generation Rules

These rules provide strict behavioral guardrails for managing Prisma ORM database models, migrations, and type-safe query compilation.

## 1. Synchronizing Prisma Client with Schema Changes

### Constraint
Any change made to `prisma/schema.prisma` (adding new fields, modifying types, creating model relationships) **MUST** be accompanied by client regeneration before compiling the TypeScript bundle.

### Guard Pattern
* **Rule**: Regenerate the Prisma Client whenever schema changes are made.
* **Command**: Run `npx prisma generate` in the root workspace directory.
* **Validation**: Run `npx tsc --noEmit` to verify that there are no type discrepancies or validation errors across the codebase.
