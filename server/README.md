# PropertyHub API

Express and Mongoose API for PropertyHub. Local development uses MongoDB at the URI configured by `MONGO_URI`.

## Setup and run

From this directory, run `npm install` and copy `.env.example` to `.env` if the file is missing. Review the local MongoDB URI, trusted CORS origins, and email provider settings.

```sh
npm run dev
npm test
npm audit --omit=dev
```

For local development, the API connects to MongoDB before listening. If the database is unavailable, startup logs an error and exits without opening the API port. On Vercel, database-backed routes connect on request and reuse a cached connection.

## Configuration and checks

Environment variable names and local defaults are listed in `.env.example`. `APP_ENV` distinguishes Local, Vercel Preview, and Production; Vercel's `VERCEL_ENV` must match it. `CORS_ORIGINS` must include the exact frontend origin. `EMAIL_PROVIDER=mock` writes account verification, password reset, and inquiry links to server logs; it does not send email. `PASSWORD_RESET_TTL_MINUTES` controls how long reset links stay valid. For real delivery, configure `EMAIL_PROVIDER=resend`, a verified `EMAIL_FROM`, and the server-only `RESEND_API_KEY`; SMTP is also supported. Production rejects mock email. Never put API keys or secrets in client variables.

- `GET /api/health` and `GET /api/v1/health`: process health.
- `GET /api/v1/health/ready`: database readiness.
- Uploaded property images are served from `/uploads`.

Public registration creates regular user accounts. Applicants may choose Seller during registration to submit an application; administrator approval is required before the account receives seller privileges. The `npm run create-admin` bootstrap script is restricted to development mode and should be used only with an isolated local database. No production administrator provisioning workflow is provided.

See [the testing plan](../docs/TESTING_PLAN.md) for account setup, API checks, and upload steps.
See the [deployment guide](../docs/DEPLOYMENT.md) for Vercel configuration and production storage requirements.
