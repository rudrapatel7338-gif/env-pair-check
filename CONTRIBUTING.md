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
| Code scanner and template generation | scanner.js, scan-cli.js and scan.html | scanner.test.js |
| Browser demo and inventory examples | index.html and inventory-*.example | playground.test.js |

Useful contributions include a failing example from a supported shell, keyboard accessibility fixes for the report, or tests for documented parser edge cases. Please open an issue before proposing a new dependency or changing exit codes.

## Report a problem

[Open an issue](https://github.com/rudrapatel7338-gif/env-pair-check/issues/new) with the exact command, Node version, operating system, expected result, actual result and a small fictional example. Replace sensitive key names and labels too. Avoid attaching real environment files or raw logs.

For a potential disclosure of sensitive data, use the private reporting route on the repository Security tab if available. Keep confidential information out of public issues and pull requests.


## A first contribution

Try the [inventory example](TRY_IT.md). If the difference between an extra key and a rollback requirement was confusing, propose a clearer explanation and include the command that prompted it.

To add a new demo scenario, update the selector and the scenarios object in index.html. Use only fictional key names. Keep each scenario small so playground.test.js can compare every combination with the real CLI. Update the expected number of combinations after checking the result.

For a UI change, check keyboard navigation, narrow screens and the Reset button. In the pull request, say which checks you ran and which still need review.


## Updating the source parser

The runtime ships with the MIT-licensed Babel parser in parser.js. Do not edit the generated file directly. To rebuild from the pinned versions in a fresh checkout, run

```sh
npm install --no-save --package-lock=false @babel/parser@7.29.21 esbuild@0.27.7
node build-parser.mjs
node --test
```

Add a regression test for each supported access pattern. Use invented names and values. Check that errors, reports and generated templates never echo values or raw source text.
