import os  # noqa: I001 - isort considers alembic as local because of the alembic folder
import subprocess
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from testcontainers.community.postgres import PostgresContainer

from alembic.command import upgrade
from alembic.config import Config

BACKEND_PATH = Path(__file__).resolve().parents[2]
POSTGRES_DOCKERFILE_PATH = BACKEND_PATH.parent / "Dockerfile.postgres"
POSTGRES_IMAGE = "pokinder-postgres-test"


def _build_image() -> None:
    # NOTE: the Dockerfile is sent without any context because it doesn't copy files.
    subprocess.run(  # noqa: S603
        ["docker", "build", "--quiet", "--tag", POSTGRES_IMAGE, "-"],  # noqa: S607
        input=POSTGRES_DOCKERFILE_PATH.read_bytes(),
        check=True,
    )


def _apply_migrations() -> None:
    config = Config()
    config.set_main_option("script_location", str(BACKEND_PATH / "alembic"))
    upgrade(config, "head")


@contextmanager
def run_postgres() -> Iterator[None]:
    """Run a disposable PostgreSQL having the production schema, destroyed at the end of the tests."""
    _build_image()

    database = os.environ["POSTGRES_DB"]
    container = PostgresContainer(
        POSTGRES_IMAGE,
        username="postgres",
        password=os.environ["POSTGRES_PASSWORD"],
        dbname=database,
    ).with_command(f"postgres -c shared_preload_libraries=pg_cron -c cron.database_name={database} -c fsync=off")

    with container:
        os.environ["POSTGRES_HOST"] = container.get_container_host_ip()
        os.environ["POSTGRES_PORT"] = str(container.get_exposed_port(5432))
        _apply_migrations()
        yield
