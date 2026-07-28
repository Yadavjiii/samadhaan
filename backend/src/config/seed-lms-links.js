// Run: node src/config/seed-lms-links.js
// Seeds the Knowledge Corner (lms_documents) with the official reference links
// supplied in "Document_for_links_updated.docx" (52 entries).
//
// Each row is inserted as an external web link (doc_type='link'). The script is
// IDEMPOTENT: an entry is skipped if a row with the same title + link_url already
// exists, so it is safe to re-run and it never touches existing PDF uploads.
//
// Prerequisite: run migrate-lms-links.js first (adds doc_type / link_url columns).

require("dotenv").config();
const mysql = require("mysql2/promise");

const LINKS = [
  { sort:1, category:"Establishment & Cadre", title:"CCS (CCA) Rules, 1965", url:"https://dopt.gov.in/ccs-cca-rules-1965" },
  { sort:2, category:"Establishment & Cadre", title:"Recruitment Rules (IA&AD/CAG Cadres)", url:"https://cag.gov.in/en" },
  { sort:3, category:"Establishment & Cadre", title:"DoPT Seniority Instructions", url:"https://dopt.gov.in/download/acts" },
  { sort:4, category:"Establishment & Cadre", title:"MACP Scheme", url:"https://dopt.gov.in/download/acts" },
  { sort:5, category:"Establishment & Cadre", title:"Compassionate Appointment", url:"https://dopt.gov.in/download/acts" },
  { sort:6, category:"Establishment & Cadre", title:"CCS (Temporary Service) Rules", url:"https://dopt.gov.in/acts/central-civil-services-temporary-service-rules-1965" },
  { sort:7, category:"Establishment & Cadre", title:"Transfer Policy", url:"https://dopt.gov.in/download/acts" },
  { sort:8, category:"Establishment & Cadre", title:"Reservation (SC/ST/OBC/EWS/RPwD)", url:"https://dopt.gov.in/download/acts" },
  { sort:9, category:"Pay, Pension & Allowances", title:"CCS (Revised Pay) Rules, 2016", url:"https://doe.gov.in/orders-circulars" },
  { sort:10, category:"Pay, Pension & Allowances", title:"Fundamental Rules & Supplementary Rules", url:"https://dopt.gov.in/acts/compilation-fundamental-rules-and-supplementary-rules-part-i-0" },
  { sort:11, category:"Pay, Pension & Allowances", title:"CCS (Pension) Rules, 2021", url:"https://doppw.gov.in" },
  { sort:12, category:"Pay, Pension & Allowances", title:"CCS (Commutation of Pension) Rules", url:"https://doppw.gov.in" },
  { sort:13, category:"Pay, Pension & Allowances", title:"GPF Rules", url:"https://doppw.gov.in" },
  { sort:14, category:"Pay, Pension & Allowances", title:"NPS Circulars", url:"https://www.pfrda.org.in" },
  { sort:15, category:"Pay, Pension & Allowances", title:"House Building Advance Rules", url:"https://doe.gov.in/orders-circulars" },
  { sort:16, category:"Pay, Pension & Allowances", title:"CGEGIS", url:"https://doe.gov.in/orders-circulars" },
  { sort:17, category:"Pay, Pension & Allowances", title:"Annual TDS Circular", url:"https://incometaxindia.gov.in" },
  { sort:18, category:"Leave & Travel", title:"CCS (Leave) Rules, 1972", url:"https://dopt.gov.in/acts/central-civil-services-leave-rules-0" },
  { sort:19, category:"Leave & Travel", title:"LTC Rules", url:"https://dopt.gov.in/download/acts" },
  { sort:20, category:"Leave & Travel", title:"Foreign Travel Guidelines", url:"https://dopt.gov.in/download/acts" },
  { sort:21, category:"Leave & Travel", title:"Passport/NOC Guidelines", url:"https://www.passportindia.gov.in" },
  { sort:22, category:"Training & Capacity Building", title:"National Training Policy", url:"https://dopt.gov.in/download/acts" },
  { sort:23, category:"Training & Capacity Building", title:"Training Nomination Guidelines", url:"https://dopt.gov.in/download/acts" },
  { sort:24, category:"Training & Capacity Building", title:"NAAA Training Calendar", url:"https://naaa.cag.gov.in" },
  { sort:25, category:"Training & Capacity Building", title:"iCED Training Calendar", url:"https://iced.cag.gov.in" },
  { sort:26, category:"Training & Capacity Building", title:"Study Leave", url:"https://dopt.gov.in/download/acts" },
  { sort:27, category:"Medical & Health", title:"CGHS Rules", url:"https://cghs.mohfw.gov.in" },
  { sort:28, category:"Medical & Health", title:"CS (Medical Attendance) Rules", url:"https://mohfw.gov.in" },
  { sort:29, category:"Medical & Health", title:"Fixed Medical Allowance", url:"https://doppw.gov.in" },
  { sort:30, category:"Medical & Health", title:"Empanelled Hospitals", url:"https://cghs.mohfw.gov.in" },
  { sort:31, category:"Conduct, Discipline & Vigilance", title:"CCS (Conduct) Rules", url:"https://dopt.gov.in/acts/central-civil-services-conduct-rules-1964-updated-0" },
  { sort:32, category:"Conduct, Discipline & Vigilance", title:"CCS (CCA) Rules", url:"https://dopt.gov.in/ccs-cca-rules-1965" },
  { sort:33, category:"Conduct, Discipline & Vigilance", title:"Vigilance Guidelines", url:"https://www.cvc.gov.in" },
  { sort:34, category:"Legal, RTI & Statutes", title:"Administrative Tribunals Act", url:"https://www.indiacode.nic.in/handle/123456789/1832" },
  { sort:35, category:"Legal, RTI & Statutes", title:"RTI Act & Rules", url:"https://rti.gov.in/rti-act.pdf" },
  { sort:36, category:"Legal, RTI & Statutes", title:"Arbitration & Conciliation Act", url:"https://www.indiacode.nic.in" },
  { sort:37, category:"Legal, RTI & Statutes", title:"CAG's DPC Act, 1971", url:"https://cag.gov.in/en/page-duties-power-and-conditions-of-services-act" },
  { sort:38, category:"Works, Estate & Office Services", title:"CPWD Works Manual", url:"https://cpwd.gov.in" },
  { sort:39, category:"Works, Estate & Office Services", title:"GPRA Rules", url:"https://estates.gov.in" },
  { sort:40, category:"Works, Estate & Office Services", title:"Staff Car & POL Entitlement", url:"https://doe.gov.in/orders-circulars" },
  { sort:41, category:"Financial Rules & Procurement", title:"GFR 2017", url:"https://doe.gov.in/general-financial-rules" },
  { sort:42, category:"Financial Rules & Procurement", title:"Procurement of Goods Manual 2022", url:"https://doe.gov.in/orders-circulars" },
  { sort:43, category:"Financial Rules & Procurement", title:"Consultancy Services Manual", url:"https://doe.gov.in/orders-circulars" },
  { sort:44, category:"Financial Rules & Procurement", title:"DFPR, 1978", url:"https://doe.gov.in/orders-circulars" },
  { sort:45, category:"Financial Rules & Procurement", title:"GeM Guidelines", url:"https://gem.gov.in" },
  { sort:46, category:"Financial Rules & Procurement", title:"Tender Transparency", url:"https://www.cvc.gov.in" },
  { sort:47, category:"General Administration", title:"Official Language Act", url:"https://rajbhasha.gov.in" },
  { sort:48, category:"General Administration", title:"Holiday List", url:"https://dopt.gov.in/download/acts" },
  { sort:49, category:"General Administration", title:"CPGRAMS", url:"https://pgportal.gov.in" },
  { sort:50, category:"General Administration", title:"Service Associations Rules", url:"https://dopt.gov.in/download/acts" },
  { sort:51, category:"Reference Handbooks", title:"Swamy's Handbook (Unofficial)", url:"https://www.swamypublishers.com" },
  { sort:52, category:"Reference Handbooks", title:"CAG MSO (Administration)", url:"https://cag.gov.in/en" },
];

function normalizeUrl(u) {
  u = (u || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u;
}

async function seed() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("\u2705 Connected to MySQL");

  // Safety: make sure the link columns exist (in case the migration was skipped).
  const [cols] = await conn.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lms_documents'`
  );
  const have = new Set(cols.map(c => c.COLUMN_NAME));
  if (!have.has("doc_type") || !have.has("link_url")) {
    console.error("\u274C lms_documents is missing doc_type/link_url. Run migrate-lms-links.js first.");
    await conn.end(); process.exit(1);
  }

  let inserted = 0, skipped = 0;
  for (const row of LINKS) {
    const url = normalizeUrl(row.url);
    const [dupe] = await conn.execute(
      "SELECT id FROM lms_documents WHERE title=? AND link_url=? LIMIT 1",
      [row.title, url]
    );
    if (dupe.length) { skipped++; continue; }
    await conn.execute(
      `INSERT INTO lms_documents (title, category, doc_type, filename, link_url, size_kb, sort_order, is_active)
       VALUES (?,?,'link',NULL,?,0,?,1)`,
      [row.title, row.category, url, row.sort]
    );
    inserted++;
  }

  console.log(`\n\uD83C\uDF89 Knowledge Corner seed complete: ${inserted} inserted, ${skipped} already present.`);
  await conn.end();
  process.exit(0);
}

seed().catch(err => { console.error("\u274C Seed failed:", err.message); process.exit(1); });
