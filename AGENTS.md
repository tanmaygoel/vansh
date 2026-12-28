# Instructions for agents and developers

Read `README.md` first: what Vansh does, how it uses Sarvam, and how to run it.

## Rules that are never broken

1. **This repository is public, and no real family goes in it.** Tests, fixtures, screenshots, commit messages and pull requests use invented people only. Recordings, transcripts and family links stay out. So do personal details about the people who build it.
2. **Nothing secret is committed.** Keys go in `.env.local`. Only `.env.example` is tracked. A family link opens that family, so treat it like a password.
3. **Code decides, the model suggests.** The model reports the relation word it heard and quotes the speaker. `lib/family/changes.ts` checks the quote against the transcript, and `lib/family/apply.ts` works out where the person goes. Never let a model place, merge or remove a person by itself.
4. **When unsure, ask the speaker.** Do not save a guess.
5. **Every person and story keeps its evidence:** the recording and the exact words.
6. **`main` is the live site.** Work on a branch and open a draft pull request. Never push to `main`. Never merge without the owner's yes.

## Working next to other agents

More than one agent may be working here. Check `git status` and `git worktree list` first. If the checkout has changes that are not yours, leave it alone and work in your own worktree.

## Check your change

```sh
npm ci
npx next typegen    # needed once in a fresh copy, before the typecheck
npm run typecheck
npm test
```

- On a busy computer, `tests/postgres.test.ts` and `tests/relations.test.ts` can run out of time. If the only failures are timeouts, run them again with `npx vitest run tests/postgres.test.ts tests/relations.test.ts --testTimeout=60000 --hookTimeout=60000`. A wrong result is a real failure.
- `npm run check:sarvam` makes real calls and uses credits. Run it only when you change something in `lib/sarvam/`.
- Test the live site only with invented families, and delete them afterwards. The daily limits in `lib/limits.ts` are shared with real visitors, and the network limit is shared too.
- For a change people can see, open it at phone width and on a desktop, in Hindi and in English.

## Where things go

- **A relation word or a new language:** a table in `lib/family/relations/`, with cases in `tests/relations.test.ts`. Do not add special cases elsewhere.
- **The order of questions:** `lib/family/agenda.ts`. The whole tree first, then each person. A question is never asked twice.
- **A database change:** a new numbered file in `db/`. Never edit an old one. The Vercel build runs them, so they must be safe on the live database.
- **Colours and type:** the variables at the top of `app/globals.css`.

## Style

Plain names and short functions. Comments say why. Text for users is short, warm and plain, in the family's own words for relations. If a change makes a line in `README.md` untrue, fix that line in the same pull request.
