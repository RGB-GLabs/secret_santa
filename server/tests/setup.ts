// Configure safe test environment variables before application modules load.
process.env.NODE_ENV = "test";
process.env.PORT = "5000";
process.env.DATABASE_URL = "postgresql://test_user:test_pass@localhost:5432/secret_santa_test";
process.env.DIRECT_URL = "postgresql://test_user:test_pass@localhost:5432/secret_santa_test";
process.env.FRONTEND_URL = "http://localhost:5173";
