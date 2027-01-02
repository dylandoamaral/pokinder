# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Overview

[Pokinder](https://pokinder.com/) lets players of Pokemon Infinite Fusion vote for their favorite fusion sprites, collect them and explore the community ranking. It is a monorepo with a Python backend (Litestar, SQLAlchemy, PostgreSQL, Redis, MinIO) and a React frontend (Vite, plain JavaScript).

## Standards

- Keep code clear for human
- Type hints required on all functions
- Use conventional commit for PR title and commits
- When you find a unrelated issue then open an issue in GitHub otherwise fix it
- Make reusable code in both frontend and backend
- Have a consistent strucutre
- Respect same structure for both sources and tests

## Commands

Infrastructure, from the root (needs `configuration/.env`, copied from `configuration/.env.example`):

```bash
make local                          # start PostgreSQL, MinIO, Redis, Grafana and Prometheus
```

Backend, from `pokinder-backend/`:

```bash
uv sync --python 3.12               # install (same Python as the Dockerfile, 3.14 fails to build scikit-image)
just local                          # run the API in debug mode
just format                         # black and isort
just check                          # black, isort and ruff, without modifying files
just test                           # run all the tests (needs Docker, uses a disposable PostgreSQL)
just test test/security/test_jwt.py -k expired   # run a single test
just db-generate "add some table"   # autogenerate an alembic revision
just db-upgrade-all                 # apply all the revisions
just db-downgrade                   # revert the last revision
```

Frontend, from `pokinder-frontend/`:

```bash
yarn install
yarn start                          # run on http://localhost:3000
yarn test                           # run all the tests
yarn test test/utils/pokemon.test.js -t "Hoothoot"   # run a single test (Vitest)
yarn format                         # prettier, also sorts imports
yarn format:check                   # prettier, without modifying files
yarn build
```

## Verification

- Backend: run `just check` then `just test`
- Frontend: run `yarn format:check`, `yarn test` and `yarn build`
- The CI (`.github/workflows/ci.yaml`) runs the linters and the tests of both projects and the frontend build on pull requests

## Ask first

Never run these without an explicit request:

- `just migration-commit`: stages everything, commits and pushes the current branch
- `just migration-run`: applies a sprite pack in local then on the server, commits and pushes
- `just migration-apply`, `just db-reset` and `pokinder-backend/script/*.py`: can modify the database and MinIO targeted by `configuration/.env`
- `script/release.sh`: tags and pushes `main`, which publishes a GitHub release
- `script/deploy.sh` and `script/restart.sh`: act on the live stack

Never commit `configuration/.env` or print its secrets.

## Structure

- `pokinder-backend/src/component/<name>/` holds one domain each: `_controller` (routes), `_dependency` (protocol), `_dependency_postgres` (implementation), `_table` (SQLAlchemy), `_dto` and `_model`
- `pokinder-backend/src/app.py` registers every controller and dependency, a new one must be added there
- `pokinder-backend/src/shared/dependency/` holds the email, notification and statistics dependencies, `src/security/` the JWT authentication and guards
- `pokinder-backend/script/` holds the data scripts, run from `pokinder-backend/` with `uv run python script/<name>.py`. Their dependencies go in the `script` group of `pyproject.toml`: `uv sync` installs it, the production image doesn't
- `pokinder-backend/alembic/versions/` holds the schema revisions, `pokinder-backend/migration/<from>_<to>/` the sprite pack data (large generated JSON, avoid reading it whole)
- `pokinder-frontend/src/page/` holds the pages, `component/` the shared components (`atom`, `molecule`, `organism`), `api/` the backend calls
- `pokinder-frontend/src/lang/` holds the translations, a new text must be added to both `en.json` and `fr.json`
- `configuration/` holds the environment and service settings, `script/` the release and deployment scripts

## Gotchas

- `fusion_denormalized` and `account_ranking` are materialized views refreshed hourly by `pg_cron`, so rankings are not updated right after a vote. They need their unique index to refresh concurrently
- The API runs several workers: keep workers x (`pool_size` + `max_overflow`) below the PostgreSQL `max_connections`
- The git tag is the source of truth for the version, don't bump `package.json` or `pyproject.toml`
