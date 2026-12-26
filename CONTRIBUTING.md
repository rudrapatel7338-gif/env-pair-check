# Contributing to env-pair-check

## Try a change locally

1. Start from the latest main branch with Node.js 22.12 or newer.
2. Run `node --test`. The tests use local fixtures and built-in Node modules.
3. Reproduce your change using a small example made of invented keys and values.
4. Add a regression test in the appropriate test file. Include a case that checks stdout and stderr for unintended values if the output changes.
5. Run the suite again and describe the before and after behavior in your pull request.

## Where to start

| Area | Implementation | Tests |
| --- | --- | --- |
| Parsing and two-file comparison | compare.js and check.js | check.test.js |
| Multi-file comparison and offline HTML | matrix.js and report.js | matrix.test.js |
| Template changes and rollback | plan.js and action.yml | plan.test.js |

Useful contributions include a failing example from a supported shell, keyboard accessibility fixes for the report, or tests for documented parser edge cases. Please open an issue before proposing a new dependency or changing exit codes.

## Report a problem

[Open an issue](https://github.com/rudrapatel7338-gif/env-pair-check/issues/new) with the exact command, Node version, operating system, expected result, actual result and a small fictional example. Replace sensitive key names and labels too. Avoid attaching real environment files or raw logs.

For a potential disclosure of sensitive data, use the private reporting route on the repository Security tab if available. Keep confidential information out of public issues and pull requests.
