# Repository Guidelines

## Project Structure & Module Organization

This is a Next.js App Router application written primarily in TypeScript. Keep application code under `src/`:

- `src/app/` contains route groups, pages, layouts, and API endpoints.
- `src/components/` contains reusable UI, feature, admin, blog, and agent components.
- `src/lib/`, `src/services/`, `src/hooks/`, and `src/types/` hold shared logic, integrations, hooks, and type declarations.
- `prisma/` contains the Prisma schema and migrations; `db/` contains seed and legacy database artifacts.
- `tests/` contains Jest tests plus Playwright `e2e/` and `routes/` suites.
- `public/` holds static images and service-worker assets; `docs/` contains project documentation:

- [Project Design Architecture](docs/design.md)
- [Project Structure & Overview](docs/structure.md)

Use `@/` for imports from `src/`, for example `@/lib/utils`.

## Build, Test, and Development Commands

Use `pnpm` (the repository includes `pnpm-lock.yaml`).

- `pnpm dev` starts the local Next.js server on port 3000.
- `pnpm build` generates Prisma client code and creates the production build.
- `pnpm start` runs the standalone production server after a build.
- `pnpm lint` runs the Next.js ESLint configuration.
- `pnpm test` runs Jest unit and integration tests, excluding `tests/e2e/` and `tests/routes/`.
- `pnpm exec playwright test` runs browser and route suites, starting `pnpm dev` when needed.
- `pnpm db:generate`, `pnpm db:migrate`, and `pnpm db:seed` manage Prisma client generation, schema migrations, and seed data.

Copy `.env.example` to `.env.local` and supply required local secrets before running database-backed or browser tests.

## Coding Style & Naming Conventions

Follow the existing TypeScript and React patterns: two-space indentation, double quotes, semicolons, and named exports where already established. Use PascalCase for React component files and components (for example, `CourseCard.tsx`), camelCase for functions and variables, and `use-*.ts(x)` for hooks. Keep route files in Next.js conventions such as `page.tsx`, `layout.tsx`, and `route.ts`.

Tailwind CSS is the primary styling approach. Reuse components from `src/components/ui/` before creating new primitives. Run `pnpm lint` before requesting review.

## Testing Guidelines

Place Jest tests in `tests/` and name them `*.test.ts` or `*.test.tsx`. Use React Testing Library for component behavior and mock external services. Put browser workflows in `tests/e2e/` and route-focused Playwright coverage in `tests/routes/`. Add or update tests for behavior changes.

## Commit & Pull Request Guidelines

Use concise, imperative commits following the existing Conventional Commit style: `feat(admin): add course filter` or `fix: handle missing upload`. Keep each commit focused. Pull requests should describe user-visible changes, identify database or environment changes, link related issues, and include screenshots for UI changes. Confirm linting and relevant test suites pass before review.
