# Security review — 13 December 2026

This review covers the frontend source, installed npm dependencies, browser URL/HTML sinks, exports, session handling and mocked workflow checks. It is not a penetration test of the backend or production hosting, and does not establish that the whole system is secure.

## Fixes in this update

| Finding                                                                                                                 | Correction                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API-provided tracking, label, school and book-image destinations reached links or new windows without scheme validation | Shared HTTP(S)/local-path validation blocks executable schemes, protocol-relative URLs, embedded credentials, control characters and backslashes. New windows use `noopener,noreferrer`. |
| CSV exports could contain spreadsheet formulas from record values, formatters or column headings                        | Formula/control prefixes are escaped before serialization. Numeric amounts retain their numeric values.                                                                                  |
| Shared chart styles interpolated configuration into raw HTML                                                            | Styles render as text; identifiers and declarations are constrained to prevent HTML/CSS breakout.                                                                                        |
| Absolute Axios URL/base overrides could forward the staff bearer token to another origin                                | Requests must resolve to the configured API origin. HTTPS pages also reject HTTP API destinations.                                                                                       |
| Sign-out left previously fetched data and permissions in application memory                                             | Sign-out removes credentials and performs a full navigation to discard that browser document's caches and state.                                                                         |
| Production Redux DevTools exposed authentication action/state history to debugging extensions                           | Redux DevTools are enabled only in development.                                                                                                                                          |
| External navigation could disclose the current admin path through referrers                                             | The document sets `no-referrer`.                                                                                                                                                         |
| ERP downloads accepted error responses and followed redirects                                                           | Credentialed downloads reject redirects, check HTTP success and show a failure message. ERP URL identifiers are encoded.                                                                 |
| Future environment files could be committed accidentally                                                                | Added `.env` patterns to `.gitignore`. The already tracked `.env` contains only the public `VITE_API_URL` setting; ignore rules do not remove tracked files or history.                  |

Allowed HTTP(S) links can still lead to malicious websites. These checks prevent executable schemes and opener access; they do not establish the reputation of external domains.

## Verification

- `npm audit --json`: **0 known vulnerabilities** at review time. This does not cover undisclosed vulnerabilities or backend dependencies.
- `node --test tests/security.test.mjs`: regression coverage for URL handling, new-window isolation, actual serialized CSV output, chart injection, API token destination checks, and unauthorized-session cleanup.
- `npm run build`: production build passed.
- Mocked browser checks: login payload/token storage, product/order/customer searches, normal and bunch-order status updates, dashboard charts and expandable details, policy sanitization, banner validation and mobile layouts. No live API records were changed.
- Targeted scan for common private-key, GitHub-token, AWS-access-key and payment-key patterns found one known AWS documentation example in the static email-settings preview; no usable secret was established. This is a limited pattern scan, not a full historical secret audit.
- `npx tsc --noEmit`: **71 existing errors remain**. A passing frontend build does not imply repository-wide type safety.

## Work requiring backend or hosting access

These items remain **unverified or unresolved** in this frontend-only repository:

| Area                       | Required verification or correction                                                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session storage            | Access tokens remain in `localStorage` to preserve the current API/session contract. XSS can read them. Coordinate a server-managed session using `HttpOnly`, `Secure`, appropriately scoped `SameSite` cookies, with CSRF protection for cookie-authenticated mutations.         |
| Authorization              | Enforce staff roles, record ownership and every action at the API. Browser navigation, local user roles and route guards are not authorization boundaries. Test unauthorized reads and writes, including ERP payloads, integration credentials and direct password resets.        |
| Authentication             | Verify rate limiting, password/OTP policies, recovery-token binding, token expiry/rotation/revocation and server-side logout. The login-page password-change request sends no token; the server must reject unauthorized password changes. No endpoint behavior was changed here. |
| Uploads and stored content | Repeat file-type, size, dimension and content validation on the server; use safe storage/serving headers. Sanitize rich content at every backend/storefront rendering boundary, not just this editor. Other media-upload endpoints also need server enforcement.                  |
| Deployment headers         | Verify HTTPS, HSTS, CSP, `frame-ancestors`, `X-Content-Type-Options`, cache rules for sensitive responses and restrictive CORS on the actual hosts. These are not enforced by a Vite build. Test a tailored CSP in report-only mode before enforcing it.                          |
| Secrets and integrations   | Keep payment, SMTP, courier and signing secrets server-side; return masked values and enforce restricted access. Rotate any real credential discovered in repository history or deployment logs. `VITE_` values are public bundle configuration.                                  |
| Audit and monitoring       | Verify sensitive changes are logged without passwords, tokens or unnecessary customer data, and that alerts/backups are operational.                                                                                                                                              |

OWASP guidance: [browser storage and HTML5 security](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html), [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [destination validation](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html).
