# Security Policy

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Report security issues privately via **GitHub Private Vulnerability Reporting** under the **Security** tab of this repository, or by emailing `vcsantos@gmail.com`.

## Operational Security Reminders

- Never commit `.env` files, Zendesk API tokens, or exported CSV/JSON files (exports contain user and ticket PII).
- Never disable TLS certificate verification (`NODE_TLS_REJECT_UNAUTHORIZED=0`). Compiled binaries pass `--use-system-ca` to trust the OS certificate store, or use `NODE_EXTRA_CA_CERTS` for custom corporate CAs.
