# Test guide

Step 1 has no click-through product flow yet. The checks are the automated ones.

From the project folder, with Node.js 24.5 or newer:

```bash
npm ci --prefix packages/shared
npm test --prefix packages/shared
npm run lint --prefix packages/shared
npm run typecheck --prefix packages/shared
```

The same commands exist for `apps/hub` and `apps/portal`. The Twenty app unit test is `yarn test:unit` inside `apps/twenty-app` after `yarn install --immutable` (Yarn 4).

Curl examples for lead ingest are added in Step 8. The portal leak test is added in Step 12.
