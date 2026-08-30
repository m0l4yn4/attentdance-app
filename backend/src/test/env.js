import 'dotenv/config'

const testDatabaseUrl = process.env.TEST_DATABASE_URL

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is required for integration tests. Use a dedicated PostgreSQL database; tests delete its data before every test.'
  )
}

process.env.DATABASE_URL = testDatabaseUrl
process.env.JWT_SECRET = 'test_secret_key_for_testing_only'
process.env.QR_SECRET = 'test_qr_secret_key_for_testing_only'
process.env.SUPER_ADMIN_PASSWORD = 'test_super_admin_password'
process.env.NODE_ENV = 'test'
process.env.MORNING_START_MIN = '0'
process.env.MORNING_END_MIN = '1440'
process.env.AFTERNOON_START_MIN = '0'
process.env.AFTERNOON_END_MIN = '1440'
