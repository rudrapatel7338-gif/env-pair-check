# env-pair-check

Find missing, blank and duplicate environment variables before starting your app. Compare a shared template with a local configuration file using Node.js alone. Reports show variable names and line numbers. Values stay out of the output.

## Try it in 10 seconds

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

Run `node --test` from the project folder. For a bug report, include the Node.js version, expected output, and a small example using invented values. For a parser change, include a regression test in check.test.js and update the syntax notes above.

## License

MIT. See [LICENSE](LICENSE).
