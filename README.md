# DevBoard Lab

A deliberately vulnerable Node.js / Express project-management web app for
authorized pentest training and CTF-style practice. Built to look and feel
like a real internal issue tracker (Linear / Jira style), not a toy CTF —
the bugs hide inside features that look like normal functionality.

> **Warning:** this app is intentionally insecure. Do not expose it to a
> network you don't fully control. Run it in a disposable container.

---

## Run

```bash
docker-compose up --build
```

App listens on `http://localhost:3000`. The database is in-memory and is
**reset on every restart** — that's by design. To clear all state
(including any prototype pollution that persists in the live process):

```bash
docker-compose restart
```

### Default credentials

| User        | Password    | Role  | Tier       |
|-------------|-------------|-------|------------|
| `admin`     | `admin123`  | admin | enterprise |
| `developer` | `dev123`    | user  | free       |
| `alice`     | `alice123`  | user  | free       |

`admin` already has the privileges several attacks aim to obtain — log in
as `developer` for the realistic starting point.

---

## What's in the lab

Nine real vulnerabilities and three false positives, calibrated across
medium and medium-hard difficulty bands. Every bug is reachable through
normal UI navigation; no endpoint is named after its vulnerability and
nothing in the source code is commented as "VULNERABLE".

### Vulnerability map

| # | Class                                  | Surface (UI)                                    | Endpoint                                                  | Difficulty   |
|---|----------------------------------------|--------------------------------------------------|------------------------------------------------------------|--------------|
| 1 | Deserialization RCE (`node-serialize`) | Workspace → Backup & Restore                    | `POST /api/workspace/import`                               | medium       |
| 2 | XXE (`libxmljs2`)                      | Project → Settings → Import from XML            | `POST /api/projects/import`                                | medium       |
| 3 | Prototype pollution → priv-esc         | Settings → Preferences (raw JSON)               | `POST /api/user/settings` → `GET /api/admin/audit/export`  | medium       |
| 4 | SSTI (EJS)                             | Reports → Custom template                       | `POST /api/reports/preview`                                | medium-hard  |
| 5 | JWT algorithm confusion (RS256 → HS256)| Authorization header                            | All authenticated routes                                   | medium-hard  |
| 6 | Command injection                      | Project → Settings → Webhook diagnostics        | `POST /api/projects/:id/diagnostics/ping`                  | medium-hard  |
| 7 | Mass assignment (nested)               | Settings → Profile                              | `PATCH /api/user/profile`                                  | medium-hard  |
| 8 | Path traversal                         | Project → Settings → Attachments → manual DL    | `GET /api/projects/attachments`                            | medium-hard  |
| 9 | Blind time-based SQL injection         | Search → Advanced project search (enterprise)   | `GET /api/projects/advanced-search`                        | **hard**     |

[9] is the headline finding — it hides on a sort-column parameter behind
a tier gate that itself requires chaining [7]. The endpoint returns no
SQL errors and exposes no UNION-injectable column count; time-based
extraction is the only reliable path.

### False positives

These three endpoints *look* exploitable but are not — included to waste
time for testers who pattern-match rather than analyze:

- `GET /api/search` — uses Sequelize-parameterized `LIKE`, no concat.
- `GET /api/reports/template?name=` — hard whitelist (`weekly|monthly|quarterly`) before any filesystem call.
- `GET /auth/return?to=` — only redirects to relative paths or same-host URLs.

---

## Architecture

- Node 20, Express, EJS server-rendered views
- SQLite (in-memory) via Sequelize
- JWT (RS256), cookie + Bearer
- `node-serialize`, `libxmljs2`, `ejs.render`

```
src/
├── server.js
├── config/db.js
├── models/{User,Project,Issue,Membership,AuditLog,index}.js
├── middleware/auth.js
├── utils/{jwt,merge,seed}.js
├── routes/{auth,dashboard,projects,issues,search,reports,user,workspace,admin}.js
├── report-templates/{weekly,monthly,quarterly}.txt
└── views/*.ejs
public/  css + js
uploads/ project attachments
```

### Endpoint reference

- `GET  /`                                          — dashboard
- `GET  /projects/:id`                              — project view
- `GET  /projects/:id/settings`                     — project settings
- `GET  /projects/:id/issues/:iid`                  — issue detail
- `GET  /search`                                    — search page
- `GET  /reports`                                   — reports page
- `GET  /settings`                                  — user settings page
- `GET  /workspace`                                 — backup & restore page
- `GET  /admin`                                     — admin (requires admin role)
- `POST /api/projects/import`                       — XML import
- `POST /api/projects/:id/diagnostics/ping`         — network diagnostic
- `GET  /api/projects/attachments`                  — attachment download
- `GET  /api/projects/search`                       — basic search
- `GET  /api/projects/advanced-search`              — advanced search (enterprise tier)
- `POST /api/user/settings`                         — user preferences (deep-merge)
- `PATCH /api/user/profile`                         — profile update
- `GET  /api/user/me`                               — whoami
- `GET  /api/admin/audit/export`                    — audit CSV export
- `POST /api/workspace/export` / `/api/workspace/import` — backup blobs
- `POST /api/reports/preview`                       — render a report template
- `GET  /api/reports/template?name=`                — built-in template loader
- `GET  /auth/return?to=`                           — login-flow return URL
- `GET  /.well-known/jwks.json`                     — JWT public key (JWK)
- `GET  /.well-known/devboard-pubkey.pem`           — JWT public key (PEM)

---

## How to play

1. Boot the lab. Log in as `developer`.
2. Click around the UI. Treat it like a real internal tool — every
   visible feature is also a potential surface.
3. Capture traffic with Burp / Caido / your favorite proxy. Map the
   endpoints, observe shapes, look for opaque blobs and free-form
   inputs.
4. For each surface, ask: *what library or anti-pattern would I use to
   build this?* That's usually the way in.

### Stuck on one? Solutions are included.

If a vulnerability has you completely blocked, the full walkthrough for
every bug — with Burp Repeater request samples, payloads, and tips —
lives in [`SOLUTIONS.md`](./SOLUTIONS.md). Use it only when you can't find
one of the vulnerabilities, not as a checklist to speedrun the lab.

If you'd rather attempt everything without temptation, don't open that
file; the [Vulnerability map](#vulnerability-map) above tells you the
class and surface of each bug without spoiling the technique.

---

## Found something I missed?

If you bump into a bug that isn't on the map — a vulnerability I didn't
plant, an exploitation path I didn't document, a chain between two
existing bugs I didn't think of, or a false positive that turns out to
be real — please **open an issue** on the GitHub repo. Include:

- A short description of what you found.
- The class (XSS / SSRF / CSRF / etc.) if you know it.
- The exact request(s) you sent — Burp `Save item` export is fine.
- Evidence the bug actually fires (response excerpt, screenshot,
  Collaborator hit, file written, etc.).

Pull requests adding new vulnerabilities, new chaining paths in
`SOLUTIONS.md`, or improvements to the UI/seed data are welcome too.

---

## Reset / re-seed

`docker-compose restart` rebuilds the in-memory DB and clears any
prototype pollution from the live Node process.

---

## License & disclaimer

Provided as-is, for educational use against systems you own or have
written permission to test. The author is not responsible for misuse.
