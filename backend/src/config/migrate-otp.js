// Run: node src/config/migrate-otp.js
// Adds the otp_verifications table used for:
//   purpose='login'      -> staff 2FA (member/coefa/hq/msme), identifier = username
//   purpose='form_email' -> querist email verification on the public query form, identifier = email
//
// One active OTP per (purpose, identifier) at a time, enforced via UNIQUE KEY + upsert.

require("dotenv").config();
const mysql = require("mysql2/promise");

async function migrate() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("✅ Connected to MySQL");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS otp_verifications (
      id           INT AUTO_INCREMENT PRIMARY KEY,
      purpose      VARCHAR(30)  NOT NULL,
      identifier   VARCHAR(150) NOT NULL,
      otp_hash     VARCHAR(255) NOT NULL,
      expires_at   DATETIME     NOT NULL,
      attempts     INT          NOT NULL DEFAULT 0,
      last_sent_at DATETIME     NOT NULL,
      verified     TINYINT(1)   NOT NULL DEFAULT 0,
      created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_purpose_identifier (purpose, identifier)
    )
  `);
  console.log("✅ Table 'otp_verifications' ready");

  await conn.end();
  console.log("\n🎉 OTP migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
