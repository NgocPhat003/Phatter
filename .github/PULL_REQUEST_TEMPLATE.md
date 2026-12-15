## Summary

<!-- What changed and why. Link the issue / defect ID (e.g. BUG-006). -->

## Type of change

- [ ] Feature
- [ ] Bug fix (link defect: `BUG-___`)
- [ ] Test automation only
- [ ] Refactor / chore
- [ ] Docs

## QA checklist

- [ ] `pnpm test` passes locally (Vitest: validation, server, client)
- [ ] New or changed behaviour is covered by a test at the **lowest** useful pyramid level (unit → API/SQL → E2E)
- [ ] Bug fixes include a regression test that fails without the fix
- [ ] DB schema changes: `pnpm test:db` passes and `docs/qa/TEST_CASES.md` (TC-SQL-*) is updated
- [ ] UI changes: stable `data-testid` / accessible names added where page objects need them
- [ ] E2E: `pnpm test:e2e` passes on desktop **and** mobile viewport (or CI is green)
- [ ] Security impact considered (auth, cookies, CORS, input validation, secrets)
- [ ] `docs/qa/TEST_CASES.md` / RTM updated for new test cases

## Evidence

<!-- Screenshots, Playwright report link or CI run, k6 summary if performance-relevant. -->
