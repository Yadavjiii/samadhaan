// Run: node src/config/migrate-hq-role.js
// Adds 'hq' to the role ENUM in users table and sets Headquarters group users to role='hq'.
// Safe to re-run (idempotent).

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
  console.log("Connected to MySQL");

  // Alter ENUM to add 'hq' -- safe if already present
  try {
    await conn.query(
      `ALTER TABLE users MODIFY COLUMN role ENUM('super_admin','admin','coefa','hq','member') NOT NULL DEFAULT 'member'`
    );
    console.log("role ENUM updated: 'hq' added");
  } catch (e) {
    console.log("role ENUM already up to date or error:", e.message);
  }

  // Set all Headquarters group users to role='hq'
  const [res] = await conn.query(
    `UPDATE users SET role='hq' WHERE group_name='Higher Officials'`
  );
  console.log(`Updated ${res.affectedRows} Headquarters user(s) to role='hq'`);

  await conn.end();
  console.log("\nHQ role migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
