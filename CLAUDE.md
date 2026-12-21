# Card binder

A Pokémon card binder web app for a young collector: their own cards, filed like a real binder, with real names and prices. One page, `index.html`. Read `docs/briefs/lead.md`, then `README.md` for what each screen does.

- Work on your own branch. Nothing goes to `main`, which publishes the live site, without Evan's word. The repo is public: no personal details in it.
- Models: 5.6 only. `claude-opus-5-6` leads and does everything that needs taste; `claude-sonnet-5-6` helpers (`.claude/agents/`) do work with a clear pass or fail.
- Checks: `test/check.cjs`, and `evals/` (see `evals/README.md`; the correctness set is the one that matters most). Never change a baseline or a case to pass.
- Judging: `evals/PROTOCOL.md`.
- Commit and push as you go: cloud disks are wiped.
