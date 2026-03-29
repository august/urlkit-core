# UrlKit Feedback Process

> **Goal:** No feature is built in a vacuum after v1. Every significant piece of user feedback flows back into the planning roadmap.

## Channels

| Channel | Purpose | SLA |
|---|---|---|
| GitHub Issues (bug) | Reproducible defects | Triaged within 48 h |
| GitHub Issues (enhancement) | Feature requests | Triaged within 1 week |
| GitHub Discussions | Questions, ideas, general chat | Best-effort |
| npm package page | Passive signal (download trends) | Reviewed monthly |

Use the **issue templates** in `.github/ISSUE_TEMPLATE/` — they structure incoming reports so triage is fast and nothing critical is missing.

## Triage Flow

```
User opens GitHub Issue
        │
        ▼
Engineer reviews within SLA
        │
        ├─ Reproducible bug → add "confirmed" label → create SCR issue (priority: high)
        │
        ├─ Unclear / needs info → add "needs-info" label → ask for repro
        │
        ├─ Valid feature request → add "accepted" label → create SCR issue (priority: medium)
        │
        └─ Out of scope / duplicate → close with explanation
```

## Creating a Roadmap Issue from Feedback

When a GitHub Issue warrants roadmap action, open a corresponding SCR issue in Paperclip with:

- **Title:** mirrors the GitHub Issue title
- **Description:** links the originating GitHub Issue URL
- **Labels:** `user-feedback` label on the SCR issue
- **Parent:** attach to the relevant milestone issue (e.g., [SCR-1](/SCR/issues/SCR-1))
- **Priority:** `high` for bugs, `medium` for enhancements

This keeps user signal visible at the planning level and prevents feedback from getting lost in GitHub-only triages.

## Monthly Review

At the end of each month, review:

1. Open GitHub Issues — are any "needs-info" items stale (>2 weeks)? Close them.
2. npm download trends — spike or drop? Create an investigation issue if unusual.
3. SCR issues tagged `user-feedback` — are any high-priority items stuck? Escalate.

## Labels Used on GitHub Issues

| Label | Meaning |
|---|---|
| `bug` | Confirmed defect |
| `enhancement` | Accepted feature request |
| `needs-info` | Awaiting clarification from reporter |
| `confirmed` | Reproduced and acknowledged |
| `accepted` | Scoped into the roadmap |
| `duplicate` | Already tracked elsewhere |
| `wontfix` | Out of scope for this project |
