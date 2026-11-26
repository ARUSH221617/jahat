---
name: requesting-code-review
description: >-
  Pre-commit and pre-merge verification pipeline. Dispatches an independent code-reviewer
  subagent with clean context (git diff, commit range, requirements) to catch bugs, regressions,
  security vulnerabilities, and logic flaws without self-review bias. Use when completing tasks,
  implementing major features, or before committing, pushing, or merging code.
---

# Requesting Code Review Skill

> **Core Philosophy:** *"No agent should verify its own work; fresh context finds what you miss."*

The `requesting-code-review` skill enforces an automated, segregated verification pipeline inspired by the **Hermes Agent** and **`obra/superpowers`** frameworks. 

When an agent writes code, it quickly accumulates implementation bias and context fatigue. Reviewing its own diff inline burns valuable context and misses subtle errors. This skill delegates the audit to an **independent reviewer subagent** equipped with clean, isolated context (git diff, commit range, and target requirements).

---

## 1. When to Request Review

### Mandatory Trigger Points:
- **Task Completion:** After finishing any discrete implementation task in multi-step workflows.
- **Major Features:** After implementing or modifying core architecture, API endpoints, or database models.
- **Pre-Commit / Pre-Merge:** Prior to running `git commit`, opening a pull request, or merging into `main`.
- **High-Risk Changes:** Refactoring auth, cryptography, permissions, payment logic, or data migrations.

### Optional but High-Value:
- When feeling stuck or uncertain about an architectural decision (fresh perspective).
- Before starting a major refactor (establishing a clean baseline).
- Immediately after fixing a complex, flaky, or elusive bug.

---

## 2. Review Pipeline Architecture

```mermaid
flowchart TD
    TaskDone["Task Implementation Completed"] --> DiffStep["1. Extract Git Diff & Scope"]
    DiffStep --> SecScan["2. Automated Static Security Scan"]
    SecScan --> GateCheck{"Security Clear?"}
    GateCheck -->|"Secrets Found"| FixSecret["Auto-Remove Credentials / Keys"] --> DiffStep
    GateCheck -->|"Pass"| TestsLint["3. Run Baseline Linters & Tests"]
    TestsLint --> Subagent["4. Dispatch Independent Reviewer Subagent"]
    Subagent --> Triage["5. Triage Findings (Critical, Important, Minor)"]
    Triage --> ActionRouter{"Evaluate Severity"}
    ActionRouter -->|"Critical / Important"| FixLoop["6. Auto-Fix Loop / Justified Pushback"]
    FixLoop --> TestsLint
    ActionRouter -->|"Minor Only / Clean"| CommitReady["7. Cleared for Commit / PR Merge"]
```

---

## 3. Step-by-Step Execution Workflow

### Step 1: Extract Git Diff & SHAs

Capture the exact scope of modifications. Never dump the entire codebase into the reviewer's context.

1. **For committed work (branch vs main or commit range):**
   ```powershell
   # In PowerShell
   $BASE_SHA = git merge-base origin/main HEAD
   if (-not $BASE_SHA) { $BASE_SHA = git rev-parse HEAD~1 }
   $HEAD_SHA = git rev-parse HEAD
   git diff $BASE_SHA..$HEAD_SHA
   ```
2. **For uncommitted / staged working copy changes:**
   ```powershell
   git status --short
   git diff --cached   # Staged changes
   git diff HEAD       # Working tree changes
   ```

---

### Step 2: Automated Static Security Scan

Before invoking the reviewer, scan all added lines (`+` lines) in the diff for secrets and unsafe patterns:

- **Hardcoded Credentials:** Private keys (`BEGIN (RSA|EC|OPENSSH) PRIVATE KEY`), API keys (`AKIA[0-9A-Z]{16}`, `ghp_[A-Za-z0-9]`, `sk-ant-[A-Za-z0-9]`, `sk-[A-Za-z0-9]{32,}`), JWT tokens, database URLs with inline passwords (`postgres://user:pass@...`).
- **Command & SQL Injection:** String concatenation in raw shell execution or raw SQL queries (`exec()`, `query(f"...")`).
- **Path Traversal:** Unsanitized file paths taken directly from user input (`path.join(baseDir, userInput)` without canonicalization).

> [!CAUTION]
> If hardcoded secrets or raw command injections are found, halt immediately and remediate before proceeding to code review.

---

### Step 3: Run Baseline Linters and Tests

Run the project's native verification tools with **baseline awareness** (differentiating between pre-existing errors and newly introduced regressions):

- **TypeScript / Node.js:** `pnpm test` / `npm test`, `pnpm lint` / `npx tsc --noEmit`
- **Dart / Flutter:** `dart analyze`, `flutter test`
- **Python:** `pytest`, `ruff check` / `flake8`
- **Go / Rust:** `go test ./...`, `cargo test`

Document any test failures or lint warnings to supply to the reviewer subagent.

---

### Step 4: Dispatch Independent Code Reviewer Subagent

Invoke a dedicated subagent using `invoke_subagent`.

> [!IMPORTANT]
> The reviewer must receive **clean context**:
> 1. Target requirements and user request.
> 2. Summary of changes made.
> 3. Git commit range or exact diff.
> 4. Test/linter results.
> 
> **DO NOT** pass the entire parent conversation history or agent internal thoughts.

#### Example Dispatch Call:
```python
invoke_subagent(
    TypeName="self",
    Role="Code Reviewer",
    Prompt="""You are an independent, objective senior code reviewer.
Review the following changes against the target requirements.

## Requirements / Goal:
{REQUIREMENTS_OR_TASK_DESCRIPTION}

## What Was Implemented:
{SUMMARY_OF_IMPLEMENTATION}

## Git Diff / Commit Range:
{BASE_SHA}..{HEAD_SHA}
(Or paste diff here)

## Reviewer Template:
Follow the evaluation criteria and structured output format defined in:
resources/code-reviewer.md
"""
)
```

---

### Step 5: Triage and Act on Findings

Findings from the reviewer subagent must be categorized into standard severity tiers:

| Tier | Severity | Definition | Action Required |
| :--- | :--- | :--- | :--- |
| **Critical** | **P0** | Security vulnerabilities, data corruption, crashes, memory leaks, broken builds/tests, severe regressions. | **Blocker.** Must fix immediately before doing anything else. |
| **Important** | **P1** | Requirement deviations, missing edge-case handling, unhandled error paths, performance anti-patterns, missing tests. | **Must address** before completing task or merging. |
| **Minor** | **P2** | Stylistic nits, naming suggestions, docstring improvements, small cleanups. | Note for later or fix if quick. |

#### The Pushback Protocol:
If a reviewer's critique is based on a misunderstanding of domain constraints or an intentional architectural trade-off:
1. Provide concrete technical reasoning explaining why the current implementation was chosen.
2. If the justification holds, accept the trade-off and document it.
3. If uncertain, prioritize the reviewer's conservative safety recommendation.

---

### Step 6: Auto-Fix Loop & Sign-Off

1. Apply targeted code edits to address all **Critical** and **Important** items.
2. Re-run project linters and tests to ensure no regressions were introduced by the fix.
3. Once all blocking items are verified clean:
   - Provide the user with a concise review summary.
   - Proceed to commit or merge.

---

## 4. Associated Resources

- Reviewer Checklist & Prompt Template: [code-reviewer.md](./resources/code-reviewer.md)
