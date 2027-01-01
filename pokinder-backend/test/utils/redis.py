from collections.abc import Iterator
from contextlib import contextmanager

from testcontainers.community.redis import RedisContainer

# NOTE: same minor version as docker-compose.live.yml.
REDIS_IMAGE = "redis:8.12"


@contextmanager
def run_redis() -> Iterator[str]:
    """Run a disposable Redis, destroyed at the end of the tests."""
    with RedisContainer(REDIS_IMAGE) as container:
        yield f"redis://{container.get_container_host_ip()}:{container.get_exposed_port(container.port)}"
