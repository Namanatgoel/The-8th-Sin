# The 8th Sin

Your thumb has receipts. The 8th Sin is a Chrome extension that turns scrolling on the X home feed into a running tally of screenfuls.

## Local development

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the `extension/` folder.
3. Open or reload `https://x.com/home`. The widget appears when it detects the home timeline.

Progress is stored on this device. The extension measures scroll position and viewport size. It stores daily totals and makes no network requests of its own.

Run `npm test` with Node.js 20 or later. No dependency installation is required.

## Contributions

Use a short-lived branch and review the staged diff before committing. Keep commits focused and run the checks before opening a pull request. Use synthetic data for fixtures. Keep planning notes, production credentials and API tokens, signing keys, browser profiles, and user data in private storage. `.gitignore` catches common paths. Review staged files and commit history before publishing.
