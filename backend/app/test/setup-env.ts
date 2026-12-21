process.env.NODE_ENV = 'test';
process.env.PORT = '3000';

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';

process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

process.env.GOOGLE_CLIENT_ID = 'test-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.GOOGLE_CALLBACK_URL =
  'http://localhost:3000/api/auth/google/callback';

process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.CORS_ORIGIN = 'http://localhost:5173';

process.env.UPLOAD_DIR = './test-uploads';

process.env.ROOM_CUSTOM_PARAGRAPH_MIN = '1';
process.env.ROOM_CUSTOM_PARAGRAPH_MAX = '1000';

process.env.ROOM_MAX_TIME_MIN = '1';
process.env.ROOM_MAX_TIME_MAX = '60';

process.env.ELO_PRIVATE_MATCHES = 'false';

process.env.TRUST_NGINX = 'false';
process.env.SMTP_LOCAL_SINK = 'true';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1025';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_REQUIRE_TLS = 'false';
process.env.SMTP_USER = '';
process.env.SMTP_PASSWORD = '';
process.env.SMTP_FROM = 'test@example.test';
