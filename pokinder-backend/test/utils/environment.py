import os

MILESTONE = 5

# NOTE: every variable read by the backend is set, so that configuration/.env is never used by the tests.
TEST_ENVIRONMENT = {
    "VERSION": "test",
    "JWT_SECRET": "test-jwt-secret",
    "CSRF_SECRET": "test-csrf-secret",
    "POSTGRES_HOST": "localhost",
    "POSTGRES_PORT": "1",
    "POSTGRES_PASSWORD": "test-password",
    "POSTGRES_DB": "pokinder_test",
    "MINIO_HOST": "localhost",
    "MINIO_PORT": "1",
    "REDIS_HOST": "test.invalid",
    "REDIS_PASSWORD": "test-password",
    "BACKEND_HOST": "localhost",
    "FRONTEND_HOST": "localhost",
    "GMAIL_EMAIL": "test@test.invalid",
    "GMAIL_PASSWORD": "test-password",
    "DISCORD_URL": "http://test.invalid",
    "MILESTONE_VOTE": str(MILESTONE),
    "MILESTONE_ACCOUNT": str(MILESTONE),
    "MILESTONE_REFERENCE": str(MILESTONE),
}


def load_test_environment() -> None:
    os.environ.update(TEST_ENVIRONMENT)
