Upgrade all npm/yarn packages to their latest versions across both package.json files in this repo.

Steps:
1. In the repo root, run `npx npm-check-updates -u` to rewrite package.json with the latest versions, then run `yarn install` to install them and update yarn.lock.
2. In `.infrastructure/`, do the same: `npx npm-check-updates -u` then `yarn install`.
3. After both are done, show a summary of what changed (which packages were upgraded and their old vs new versions).

Run the two projects sequentially (root first, then .infrastructure).