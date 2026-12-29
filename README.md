# env-pair-check

[**Try a 30-second challenge**](https://rudrapatel7338-gif.github.io/env-pair-check/try.html) · [Open the scanner](https://rudrapatel7338-gif.github.io/env-pair-check/scan.html) · [Rollback demo](https://rudrapatel7338-gif.github.io/env-pair-check/) · [Share feedback](https://github.com/rudrapatel7338-gif/env-pair-check/issues/1)

Your app reads `process.env.REDIS_URL`. Will a teammate cloning the repo know to set it? Check your JavaScript or TypeScript against `.env.example`, find missing names and generate a blank template. The browser handles files locally. The CLI requires Node.js 22.12+.

| Start here | What to do |
| --- | --- |
| Just exploring | Fix a missing setting in [Express](https://rudrapatel7338-gif.github.io/env-pair-check/try.html#express), [Vite + React](https://rudrapatel7338-gif.github.io/env-pair-check/try.html#vite) or [Next.js](https://rudrapatel7338-gif.github.io/env-pair-check/try.html#next). No login, downloads or project files needed. |
| Checking an app | [Scan a folder](https://rudrapatel7338-gif.github.io/env-pair-check/scan.html) and choose **Check .env.example**. Empty assignments count as documented. **Compare .env** checks whether values are filled. |
| First contribution | [Add a challenge](CONTRIBUTING.md#add-a-challenge) by editing one file, or [tell us](https://github.com/rudrapatel7338-gif/env-pair-check/issues/1) which example was confusing and what you expected. Use invented data only. |

## Check a template before merging

**GitHub Actions** · [View the workflow](env-template.yml) or [download the YAML](https://github.com/rudrapatel7338-gif/env-pair-check/raw/refs/heads/main/env-template.yml). In your project, save it as `.github/workflows/env-template.yml` and open a pull request. It checks out the app and a [pinned version of this checker](https://github.com/rudrapatel7338-gif/env-pair-check/commit/61be75450cefc615476c76182d87603d189c72f3) in separate folders. It uses read-only repository permissions and needs no app credentials or npm install. Only use this on projects where the variable names and paths can appear in CI logs.

The default checks the repository root. For a project with separate server and frontend templates, replace the last step with this one.

```yaml
      - name: Check both templates
        run: |
          node checker/check.js docs app/server
          node checker/check.js docs app/frontend
```

**Local use** · After [installing from GitHub](#install-with-npm-from-github), run the command that matches your layout. It reads source and the template, without requiring a local .env or running your project.

```sh
npx env-pair-check docs
npx env-pair-check docs src --template .env.example
npx env-pair-check docs server --json
```

The default template is `.env.example` in the scanned folder. An explicit path is relative to the working directory. Check frontend and server separately when they have different templates. If the report says `MISSING  REDIS_URL=  (server/cache.js:2)`, add `REDIS_URL=` to the example, then rerun the check.

- Exit 0 means every detected key has an entry. Blank values and extra template names are allowed. Fallback keys are included. Public-prefix warnings are informational in this mode and appear in JSON.
- Exit 1 means missing names, invalid or duplicate lines, a partial scan or no detected keys. Exit 2 means invalid arguments or a read error. Dynamic references can be missed.
- Reports include key names and file paths. Keep sensitive details out of logs.

[Download source ZIP](https://github.com/rudrapatel7338-gif/env-pair-check/archive/refs/heads/main.zip) · [Report a problem](https://github.com/rudrapatel7338-gif/env-pair-check/issues/new) · [Contribute](CONTRIBUTING.md)

## Scan a project

[Try the browser scanner](https://rudrapatel7338-gif.github.io/env-pair-check/scan.html). Start with fictional data, or choose **Scan folder** and select a small app. Choose **Compare .env** separately to check your settings. Select **Get .env.example** to review, copy or download blank assignments. The app runs locally in the browser. It never sends selected files to a server. For sensitive projects, use the CLI on a trusted local checkout.

[![The scanner with fictional settings and key coverage](scanner-preview.png)](https://rudrapatel7338-gif.github.io/env-pair-check/scan.html)

After installing from GitHub as described below, run these commands in your app folder. With an extracted ZIP, use `node /path/to/check.js` in place of `npx env-pair-check`.

```sh
npx env-pair-check scan
npx env-pair-check generate
npx env-pair-check generate --write
npx env-pair-check scan --html > report.html
```

The preview never writes files. The write command creates a new .env.example only if no file already exists and the scan found keys with no reported gaps in parsing. It never modifies your .env. Shell redirection can overwrite a report, so pick a fresh output path.

| Option | Use |
| --- | --- |
| `scan app --env app/.env.local` | Scan a single app in a monorepo. Explicit environment paths are relative to the working directory. |
| `scan --json` | Produce CI-friendly key states, relative paths and line numbers without source snippets or values. |
| `scan --html` | Write a self-contained offline dashboard to standard output. |
| `scan --demo` | Try a fictional 6-key example with 4 set, 1 missing and 1 blank. Exit 1 is expected. |
| `generate --demo` | Preview six empty assignments without reading project files. |

**Coverage** is the rounded percentage of unique detected keys with nonblank settings. It measures presence, including keys with fallback expressions. It cannot confirm a working credential or a successful deployment. Review warnings about sensitive-looking public names separately. An absent .env counts as no values. Malformed settings or zero keys yield no score. Review reports before sharing because key names and relative paths remain visible.

**Scanner scope.** The bundled Babel parser reads JS, JSX, TS, TSX, MJS, CJS, MTS and CTS. It recognizes static `process.env.PORT`, `import.meta.env.VITE_URL`, quoted bracket access and simple destructuring, including aliases. It ignores comments, strings and Vite built-ins. It does not execute project code. Computed keys and indirect access may be missed. Local shadowing, tests and framework-provided keys can create false positives. Unreadable or unsupported files and detected dynamic lookups are reported as partial results. The scanner skips dot paths within the project, common build and dependency folders, declaration files and minified bundles. The CLI skips symbolic links. Limits are 1 MiB per file, 1,500 source files and 25 MiB of source in total.

**Exit codes.** For scans, 0 means all detected keys are filled with no warnings. Status 1 means review needed, including partial and empty scans. Status 2 means an argument, read or write error. A successful template preview or creation returns 0 even if the project has no .env.

## Try the rollback demo without Node.js

Extract the ZIP and double-click **index.html**. Switch sample keys on and off to see when a deployment can pass while rollback fails. The three fictional scenarios run offline and require no credentials.

[Try an inventory app migration](TRY_IT.md) · [Share feedback](https://github.com/rudrapatel7338-gif/env-pair-check/issues/1) · [See automated test runs](https://github.com/rudrapatel7338-gif/env-pair-check/actions/workflows/test.yml)

## Install with npm from GitHub

With Node.js 22.12+ and Git, install directly from this public repository in a project folder. This command uses the current main branch. For a repeatable install, replace main with a commit you reviewed and keep your lockfile.

```sh
npm install --save-dev github:rudrapatel7338-gif/env-pair-check#main
npx env-pair-check --help
npx env-pair-plan --help
npx env-pair-matrix --help
```

For an offline install, run `npm pack` in a local copy of the checker. Then use `npm install --save-dev /path/to/env-pair-check-0.5.0.tgz` in your project. Both installation methods provide the three command names above. The examples below use the equivalent source files from the ZIP.

## Try a rollback check in 30 seconds

Extract the ZIP and open a terminal in the directory containing plan.js.

```sh
node plan.js --demo
```

Imagine a team replaces OLD_QUEUE with NEW_QUEUE. The deployment file contains PORT and NEW_QUEUE. The new version can start, but rolling back would leave the old worker without its queue setting.

| Check | Result |
| --- | --- |
| Added requirement | NEW_QUEUE |
| Removed requirement | OLD_QUEUE |
| New version gaps | None |
| Rollback gaps | OLD_QUEUE is missing |

The demo exits with status 1 on purpose. Keep both settings until every old worker has stopped and the rollback window closes. Use this check to find missing or blank keys. It cannot validate credentials, network connectivity or the behavior of your application.

## Pick a command

| Goal | Command |
| --- | --- |
| See changes between two templates | `node plan.js before.example after.example` |
| Check one file against both versions | `node plan.js before.example after.example .env` |
| Show a Markdown summary in CI | `node plan.js --markdown before.example after.example` |
| Compare several deployments | `node matrix.js .env.example dev=.env prod=.env.production` |
| Check a single local file | `node check.js .env.example .env` |

### Understand the deployment check

With two files, any change in the required key set returns status 1. With three, the check looks for missing or blank keys from **either** template in the current configuration. Add `--fail-on-change` to also require review of every key addition or removal. Choose `--json` for structured output. Example values and ordering do not affect the key set. A removed key and an added key appear separately because the tool cannot infer renames.

For plan.js, exit 0 means no blocking findings, 1 means review, and 2 means an input, syntax or argument error. The parser expects one assignment per line. No command edits the input files. Output includes key names, so inspect reports before sharing them.

## Check pull requests with GitHub Actions

The included composite action compares two **template** files and writes the key changes to the step summary. It requires Node.js 22.12+ and Bash. The following example assumes the repository has an existing .env.example in the base branch. It checks out the proposed commit and reads the prior template directly from the pull request's base commit. No production configuration is needed.

```yaml
name: Review environment changes
on: pull_request
permissions:
  contents: read
jobs:
  env-review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: 24
          package-manager-cache: false
      - name: Read previous template
        env:
          BASE_SHA: ${{ github.event.pull_request.base.sha }}
        run: git show "$BASE_SHA:.env.example" > "$RUNNER_TEMP/base.example"
      - uses: rudrapatel7338-gif/env-pair-check@main
        with:
          before: ${{ runner.temp }}/base.example
          after: .env.example
```

The example tracks main for convenience. Pin the action to a reviewed commit for repeatable builds. A changed key set makes the step fail so reviewers can check the migration. Run it as an advisory check if expected changes should not block merging.

## Compare development, staging and production

Generate a searchable offline report from fictional data.

```sh
node matrix.js --demo --html > demo.html
```

Open **demo.html** in a browser. Select **Only keys to review** or search for a key. The demo intentionally returns status 1 with four findings. The report also shows seven healthy keys.

| Key | Development | Staging | Production | What to check |
| --- | --- | --- | --- | --- |
| JWT_SECRET | Set | Set | Missing | Provide the required production key |
| REDIS_URL | Set | Blank | Set | Fill the empty staging value |
| DEBUG | Extra | — | — | Decide whether this belongs in the template |
| VITE_API_SECRET | — | — | Extra | Check whether this should be server-only |

To compare your own files, use a shared template and one or more named environments.

```sh
node matrix.js .env.example dev=.env staging=.env.staging prod=.env.production --html > report.html
node matrix.js .env.example dev=.env prod=.env.production --json
```

Choose a **new** output filename. Shell redirection overwrites the destination. Keep generated reports private if key names or environment labels reveal project details. Avoid putting secrets in labels.

- The default output is tab-separated text. HTML includes search and filters and works offline. JSON includes each key, its review status and a cell for each named file, in input order.
- The matrix always flags extra keys. A dash means a key outside the template is absent in this file. Set means nonblank. Values can differ across files without creating an issue.
- Names starting with `VITE_`, `NEXT_PUBLIC_`, `REACT_APP_`, `NUXT_PUBLIC_` or `PUBLIC_` and containing terms like `SECRET` or `TOKEN` trigger review. This naming check can miss issues and flag legitimate public settings. It does not inspect bundles or prove exposure.
- Duplicate keys, malformed lines and empty templates stop comparison. Fix the reported lines before rerunning. Status 0 means clean, 1 means review required, and 2 means an argument or read error.
- Environment labels start with a letter and accept up to 32 letters, digits, hyphens or underscores. Labels must be unique ignoring case. The label `template` is reserved.

## Check a single file

Use Node.js 22.12 or newer. Open a terminal in this folder and run the demo. No package installation or real credentials are needed.

```sh
node check.js --demo --strict
```

```text
MISSING  MONGO_URI  (template:2)
BLANK  CLIENT_URL  (local:2)
EXTRA  DEBUG  (local:3)
```

This example intentionally exits with status 1. Add MONGO_URI to the local file and fill in CLIENT_URL. If DEBUG belongs in the project, document it in the template or omit --strict.

## Check your own app

For a server with a template and local configuration in a sibling folder, run

```sh
node check.js ../server/.env.example ../server/.env
```

With no paths, the tool reads .env.example and .env from your current working directory. Each key in the template is required, even if the template includes a default. Values are never compared. Keep credentials out of templates, commits and bug reports.

| Option | Effect |
| --- | --- |
| `--strict` | Flag keys found only in the local file |
| `--json` | Emit a single JSON report for scripts |
| `--demo` | Use built-in sample data and skip file reads |
| `--help` | Show command syntax |

For automated checks, status 0 means success, 1 means configuration issues, and 2 means invalid arguments or a file read failure. A missing key points to the template line that requires it. A blank key points to the local line to edit.

## Supported syntax

Use one assignment per line, with an optional export prefix. Names are case-sensitive and start with an ASCII letter or underscore. Digits are allowed after the first character. Quote any value containing a literal #. Unquoted # starts a comment. Empty and whitespace-only values count as blank. For duplicate keys, the last entry determines blankness and duplicates still fail the check.

Multiline values are unsupported. Invalid lines stop the comparison so an incomplete parse cannot pass. This tool does not expand variables, execute shell commands, validate URLs or check whether a credential works. A placeholder like CHANGE_ME counts as filled. Reports include key names, so review them before sharing logs.

## Contributing

Run `node --test` to exercise all three commands. See [the contribution guide](CONTRIBUTING.md) for test locations and instructions for sharing a reproducible example.

## License

MIT. See [LICENSE](LICENSE). The bundled [Babel parser](parser.js) includes its MIT license notice.
