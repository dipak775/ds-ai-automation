# How changes are controlled

The rule: **`main` is always working.** Nothing is typed straight into `main`. Every change goes
through a branch, passes the automatic checks, and only then joins `main`.

## Making a change (Windows PowerShell, one line at a time)
```
cd D:\ds-ai-github
git checkout main
git pull
git checkout -b fix/short-name-of-the-change
```
Edit files, then save the work in small steps, one idea per commit:
```
git status --short
git add -A
git commit -m "fix: what changed and why, in one sentence"
git push -u origin fix/short-name-of-the-change
```
On GitHub press **Compare & pull request**. Wait for the **CI** checks to turn green (lint, server tests,
builds, portal tests), then **Merge**. A red cross means the change breaks something: fix it on the same branch.

## Releasing
After a few merged changes, give the state of `main` a version number:
```
git checkout main
git pull
git tag -a v1.5.0 -m "Short description"
git push origin v1.5.0
```
Add the same text to `CHANGELOG.md` first. Deploy from `main` (Render: Manual Deploy > Deploy latest commit).

## Going back when something is wrong
- **Undo one bad change, keep everything else:** `git revert <commit-id>` then `git push`. History stays honest.
- **Go back to a whole earlier version on the live site:** in Render choose the service, **Manual Deploy >
  Deploy a specific commit**, and pick the commit of the last good tag (`git log --oneline` or the GitHub **Tags** page).
- **Look at an old version locally:** `git checkout v1.3.0` (come back with `git checkout main`).

## Checks you can run yourself before pushing
```
cd server && npm test
cd student-portal && npm test && npm run build
cd client && npm run build
cd public-website && npm run build
npm install --legacy-peer-deps && npm run lint      (in the main folder, once)
```
Never commit `.env` files (they hold passwords). `.gitignore` already blocks them; if `git status` ever lists a
`.env`, stop and ask before committing.
