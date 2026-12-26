# Try env-pair-check and share feedback

## 1. Spot a rollback problem in the browser

[Open the live demo](https://rudrapatel7338-gif.github.io/env-pair-check/) or [download the project](https://github.com/rudrapatel7338-gif/env-pair-check/archive/refs/heads/main.zip), extract it, and open **index.html** in your browser. The demo works offline and accepts no credentials.

1. In **Rename a queue**, check which version is missing a key. Turn on OLD_QUEUE. Both versions should now have their required keys.
2. In **Add a login service**, leave CALLBACK_URL off. The previous version should still have everything it needs.
3. In **Move a database**, toggle DB_LIMIT. This shared setting affects both versions.

Each switch represents the presence of a nonblank key. The checks cannot verify database access, connectivity, or a successful deployment.

## 2. Try a realistic change locally

Use Node.js 22.12 or newer. Open a terminal in the extracted project directory. The commands work in PowerShell, Command Prompt and Bash.

A small inventory app used a single stock service. It now reads from a separate endpoint. Check the previous and new templates against a file that contains only the new endpoint.

```sh
node plan.js inventory-before.example inventory-after.example inventory-current.example
```

Expect a missing STOCK_URL for rollback and no gaps for the new version. Exit status 1 is intentional. Now check the transition file with both settings.

```sh
node plan.js inventory-before.example inventory-after.example inventory-transition.example
```

Both gap lists should be empty and the exit status should be 0. Compare the two files side by side if you want to see which keys are present.

```sh
node matrix.js inventory-after.example current=inventory-current.example transition=inventory-transition.example
```

The matrix flags STOCK_URL as extra because the new template does not require it. The deployment planner accepts it during the transition because the previous version still needs it. These commands answer different questions.

## 3. Try a project you maintain

Run this from the checker folder if your own Node server is in a sibling folder named server. Use local copies and a template containing only the keys you require.

```sh
node check.js ../server/.env.example ../server/.env
```

A missing key points to the template. A blank key points to the local file. Use fictional names and values if you need to share an example. Never post .env files, private URLs, or screenshots containing real configuration.

## 4. Help improve the project

[Share feedback on GitHub](https://github.com/rudrapatel7338-gif/env-pair-check/issues/1) or [report a reproducible bug](https://github.com/rudrapatel7338-gif/env-pair-check/issues/new). One concrete observation is useful.

- Which demo or command did you use?
- What did you expect to see, and what happened?
- Which piece of information would have helped you decide what to change?

To contribute code, start with [the contributor guide](CONTRIBUTING.md). You can also improve one unclear sentence or add a tiny reproducible test.
