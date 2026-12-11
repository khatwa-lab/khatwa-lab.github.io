---
name: ship
description: Run checks, review the git diff for bugs and secrets, commit, and ask before pushing.
disable-model-invocation: true
---

# Ship

1. Run checks: `for f in *.js; do [ -e "$f" ] || continue; node --check "$f" || exit 1; done`, then run the project's tests if any exist (see `tests/`).
2. Review `git diff` (staged and unstaged) for bugs and for secrets (API keys, tokens, passwords, `.env` contents). If you find any, stop and report; do not commit.
3. Stage only the intended files and commit with a clear, imperative message that explains why.
4. Ask the user before any `git push`. Never push without an explicit yes. Never force-push.
