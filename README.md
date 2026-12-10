# Abram Engineering Jobs

Takes each PBS Part B inspection job from a forwarded customer email to a signed-off Part B and CAD drawing in Google Drive.

- What it does: [docs/SPEC.md](docs/SPEC.md)
- How it's built and the milestones: [docs/PLAN.md](docs/PLAN.md)
- Google Cloud, OAuth, keys and deployment: [docs/SETUP.md](docs/SETUP.md)

| Folder | Contents |
|---|---|
| `packages/rules` | Shared, offline-safe rules: status machine, Job IDs, folder/photo/Part B naming |
| `apps/server` | Fastify API, database (Drizzle + Postgres), Google sign-in and mailbox grant |
| `apps/web` | React PWA |
| `config/` | Business settings kept out of code |
| `fixtures/` | Sample rating letters and the NHVIM, used by tests |

```bash
npm install && npm test
```

Safety rules enforced in code and tests: no email is sent without Send being pressed; nothing is ever deleted from Gmail or Drive (`npm run check:safety`); values are never overwritten silently; the app never adds a signature.
