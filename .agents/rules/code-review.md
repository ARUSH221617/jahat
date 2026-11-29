## Pre-Commit Code Review

After making code changes—and after all linters, tests, and type-safety checks pass—always follow the `requesting-code-review` skill (`d:\arush\jahat\.agents\skills\requesting-code-review\SKILL.md`) before committing or finishing:
1. Extract the exact git diff (`git diff HEAD`).
2. Run a quick static security scan on added lines.
3. Dispatch an independent `Code Reviewer` subagent (`invoke_subagent` with `TypeName="self"`) with clean context (requirements, summary of changes, exact diff, and check results).
4. Address any Critical (P0) or Important (P1) findings and re-verify before committing.
