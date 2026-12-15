// Configure safe test environment variables before application modules load.
process.env.NODE_ENV = "test";
process.env.PORT = "5000";
process.env.DATABASE_URL = "postgresql://test_user:test_pass@localhost:5432/secret_santa_test";
process.env.DIRECT_URL = "postgresql://test_user:test_pass@localhost:5432/secret_santa_test";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.APP_URL = "http://localhost:5173";
process.env.JWT_ACCESS_SECRET = "test-only-jwt-access-secret-key-at-least-32-chars";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.REFRESH_TOKEN_EXPIRES_DAYS = "7";
process.env.EMAIL_VERIFICATION_EXPIRES_HOURS = "24";
process.env.PASSWORD_RESET_EXPIRES_MINUTES = "60";
process.env.BCRYPT_SALT_ROUNDS = "4";
process.env.REQUIRE_EMAIL_VERIFICATION = "true";
process.env.EMAIL_PROVIDER = "console";
