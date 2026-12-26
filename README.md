# env-pair-check

Find missing, blank and duplicate environment variables before starting your app. Compare a shared template with a local configuration file using Node.js alone. Reports show variable names and line numbers. Values stay out of the output.

## Compare development, staging and production

[Download v0.2.0 source](https://github.com/rudrapatel7338-gif/env-pair-check/archive/refs/tags/v0.2.0.zip) or clone this repository. Extract the archive and open a terminal in the folder containing matrix.js. Use Node.js 22.12 or newer. No installation or account is required to run the tool.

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

Run `node --test` from the project folder. For a bug report, include the Node.js version, expected output, and a small example using invented values. For a change, include a regression test in check.test.js or matrix.test.js and update the syntax notes above.

## License

MIT. See [LICENSE](LICENSE).
