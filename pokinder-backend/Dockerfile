# syntax=docker/dockerfile:1.4

FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.13 /uv /usr/local/bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:$PATH"

WORKDIR /app

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --locked --no-install-project --no-default-groups

COPY . .

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-default-groups

RUN addgroup --system pokinder && adduser --system pokinder
USER pokinder

ENTRYPOINT ["/bin/sh", "-c"]
CMD ["./script/entry"]