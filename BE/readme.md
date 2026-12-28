# Backend

Backend REST SIPPP berbasis Laravel 13 dan MySQL. API di bawah `/api/v1` mencakup autentikasi Sanctum, data akademik, fasilitas, peminjaman, jadwal, dan notifikasi. Lihat [cakupan SIPPP](../docs/scope.md) dan [panduan produksi](../README.md#panduan-deployment-produksi).

## Setup

Use PHP 8.5.x, Composer 2, and MySQL 8.4. The verified versions and extensions are recorded in the [verified baseline](../docs/verification/baseline.md); `composer check-platform-reqs` checks the installed packages against the actual runtime.

For a new checkout, follow [backend setup](../docs/setup/backend.md) and [environment configuration](../docs/setup/environment.md) to install the existing Composer lockfile, supply private configuration, generate new keys, provision separate restricted development/test databases, and run forward migrations. Preserve existing environments and databases; do not run setup again to use an already configured application.

## Commands

Run from `BE/`:

```sh
composer run dev
```

The local server uses `http://localhost:8000`. `GET /up` reports application boot, not database readiness. A root-page 404 is expected for this API service.

| Command | Purpose |
| --- | --- |
| `composer validate --strict` | Validate the manifest and lockfile |
| `composer check-platform-reqs` | Check real PHP/platform requirements |
| `composer run format:check` | Check Pint's Laravel formatting preset without applying fixes |
| `composer run format` | Apply PHP formatting fixes |
| `composer test` | Run Pest against the prepared isolated test schema |
| `composer run check` | Run the formatting check, then Pest serially |
| `composer audit --locked` | Review current dependency advisories |
| `composer run prepare-production` | Cache configuration, routes, and events using PHP only |

Production preparation is an artifact check, not deployment. Cached configuration contains resolved secrets and remains ignored. Clear the generated caches before returning to local development as described in the setup guide.

Tests reject unsafe environment/driver/database/URL configuration. Persistence tests use transactions, require existing migrated tables, and must not run concurrently against the shared test schema. Use the reference seeder only after confirming the campus data. Use `DevelopmentSeeder` only in an isolated local demo or testing environment.

See [development standards](../docs/development/standards.md), [testing conventions](../docs/development/testing.md), [troubleshooting](../docs/setup/troubleshooting.md), [backend architecture](../docs/architecture/backend.md), and [backend agent instructions](AGENTS.md).
