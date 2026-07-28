// Run: npm run setup
// Creates the database and all tables for the self-hosted SAMADHANAM app (no Google).

require("dotenv").config();
const mysql = require("mysql2/promise");

async function setup() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
  });
  console.log("✅ Connected to MySQL");

  const dbName = process.env.DB_NAME || "samadhanam_db";
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await conn.query(`USE \`${dbName}\``);
  console.log(`✅ Database '${dbName}' ready`);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      full_name     VARCHAR(150) NOT NULL,
      email         VARCHAR(150),
      username      VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role          ENUM('super_admin','admin','coefa','member') NOT NULL DEFAULT 'member',
      group_name    VARCHAR(50),
      is_active     TINYINT(1)   NOT NULL DEFAULT 1,
      created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
      updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'users' ready");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS tickets (
      id                   INT AUTO_INCREMENT PRIMARY KEY,
      ticket_number        VARCHAR(30)  NOT NULL UNIQUE,
      submitted_at         DATETIME     DEFAULT CURRENT_TIMESTAMP,
      name                 VARCHAR(150),
      office_name          VARCHAR(250),
      designation          VARCHAR(150),
      mobile_number        VARCHAR(20),
      alternate_mobile     VARCHAR(20),
      email                VARCHAR(150),
      ind_as               VARCHAR(100),
      company_name         VARCHAR(250),
      year_of_accounts     VARCHAR(20),
      query_text           TEXT,
      additional_points    TEXT,
      supporting_documents TEXT,
      select_wing          VARCHAR(100),
      mode_of_solution     VARCHAR(50),
      remarks              TEXT,
      last_updated_on      DATETIME,
      last_updated_by      VARCHAR(100),
      group_name           VARCHAR(50),
      consultation_date    DATE,
      slot                 VARCHAR(30),
      status               VARCHAR(120) DEFAULT 'Pending',
      assigned_to          VARCHAR(100),
      resolved_on          DATE,
      resolution_days      INT,
      meeting_time_slot    VARCHAR(60),
      meeting_date         DATE,
      discussion_box       TEXT,
      final_solution       TEXT,
      extra_answers        TEXT,
      created_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'tickets' ready");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS form_fields (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      field_key   VARCHAR(60)  NOT NULL UNIQUE,
      column_name VARCHAR(60),
      label       VARCHAR(200) NOT NULL,
      description VARCHAR(300),
      field_type  ENUM('text','textarea','email','tel','number','date','time','select','radio','checkbox','file','heading','office-select','group-select') NOT NULL DEFAULT 'text',
      options     TEXT,
      is_required TINYINT(1) NOT NULL DEFAULT 0,
      is_active   TINYINT(1) NOT NULL DEFAULT 1,
      is_core     TINYINT(1) NOT NULL DEFAULT 0,
      sort_order  INT NOT NULL DEFAULT 0
    )
  `);
  console.log("✅ Table 'form_fields' ready");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ind_as_groups (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      ind_as     VARCHAR(50) NOT NULL UNIQUE,
      group_name VARCHAR(50) NOT NULL
    )
  `);
  console.log("✅ Table 'ind_as_groups' ready");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS help_contacts (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      category    VARCHAR(120) NOT NULL DEFAULT 'General',
      name        VARCHAR(150),
      designation VARCHAR(150),
      email       VARCHAR(150),
      phone       VARCHAR(60),
      notes       TEXT,
      sort_order  INT NOT NULL DEFAULT 0,
      is_active   TINYINT(1) NOT NULL DEFAULT 1,
      created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'help_contacts' ready");

  await conn.end();
  console.log("\n🎉 Schema ready. Next: npm run seed");
  process.exit(0);
}

setup().catch(err => { console.error("❌ Setup failed:", err.message); process.exit(1); });
