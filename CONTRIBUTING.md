# Contributing to Second Brain

## Branch Naming Convention

All branches must follow the pattern:

```
task/TASK-XXX-short-description
```

Examples:
- `task/TASK-001-init-project`
- `task/TASK-042-fix-auth-bug`
- `task/TASK-123-add-notes-api`

## Commit Message Format

All commits must include the task ID:

```
TASK-XXX: description
```

Examples:
- `TASK-001: initialize project structure`
- `TASK-042: fix authentication bug in login flow`

## Pull Request Requirements

- **Architect review required** before merge
- PR title must follow: `TASK-XXX: Description`
- Include link to task/issue in PR description
- All CI checks must pass

## Merge Strategy

Use `--no-ff` to preserve task boundaries:

```bash
git merge --no-ff task/TASK-XXX-description
```

This creates a merge commit that clearly marks where a task was completed.

## Workflow

1. Create feature branch from `main`
2. Work on task, commit with proper format
3. Push branch and open PR
4. Request review from Architect
5. After approval, merge with `--no-ff`
