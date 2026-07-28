/*
 * SAMADHANAM Desk — CAG Help Desk Portal Query Management Portal (Backend API)
 * Developed by CoEFA (Centre of Excellence in Financial Auditing), Hyderabad.
 * Developer: Prateek Yadav, CoEFA Hyderabad.
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 * All rights reserved. See COPYRIGHT.txt.
 */
require("dotenv").config();
const express        = require("express");
const cors           = require("cors");
const helmet         = require("helmet");
const path           = require("path");
const { testConnection } = require("./config/db");
const authRoutes     = require("./routes/auth");
const ticketRoutes   = require("./routes/tickets");
const queryRoutes    = require("./routes/queries");
const manageRoutes   = require("./routes/manage");
const formRoutes     = require("./routes/form");
const reportRoutes   = require("./routes/reports");
const dataRoutes     = require("./routes/data");
const helpRoutes     = require("./routes/help");
const publicHelpRoutes = require("./routes/publicHelp");
const lmsRoutes      = require("./routes/lms");
const groupsRoutes   = require("./routes/groups");
const notificationRoutes = require("./routes/notifications");
const contentPageRoutes = require("./routes/contentPages");
const { authMiddleware, superAdminOnly, adminOnly, formEditTeam } = require("./middleware/auth");

const app  = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = [
  process.env.CLIENT_URL || "http://localhost:5173",
  "http://localhost:5173",
  "http://localhost:5174",
];
app.use(cors({ origin: allowedOrigins, credentials: true }));

// Security headers (X-Frame-Options, X-Content-Type-Options, HSTS, etc.).
// CSP is left to the Nginx layer, which is what actually serves the frontend
// HTML in production, this API only ever returns JSON + static /uploads files.
// Cross-Origin-Resource-Policy is relaxed to cross-origin since the frontend
// (a different origin/port) needs to load PDFs/images from /uploads directly.
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

app.use(express.json({ limit: "2mb" }));

// Public query form posts here (no login). Also serves uploaded files.
app.use("/api/queries", queryRoutes);
app.use("/api/public-help", publicHelpRoutes); // Public: read-only help contacts for Login/Query Form pages
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Staff/admin (login required inside the routers)
app.use("/api/auth",    authRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/manage",  authMiddleware, superAdminOnly, manageRoutes);
app.use("/api/form",    authMiddleware, formEditTeam, formRoutes);

// Reports (role scoped inside) and admin query-data management
app.use("/api/reports", reportRoutes);
app.use("/api/data",    authMiddleware, adminOnly, dataRoutes);
app.use("/api/help",    authMiddleware, helpRoutes);
app.use("/api/lms",    lmsRoutes);  // Public: no auth needed for LMS listing
app.use("/api/groups", authMiddleware, groupsRoutes); // Any logged-in user: live group list for filters
app.use("/api/notifications", authMiddleware, notificationRoutes); // Per-user in-app notification feed
app.use("/api/content-pages", authMiddleware, contentPageRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", db: "mysql", time: new Date().toISOString() });
});

// Unmatched routes: plain JSON 404, never Express's default HTML page.
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Catch-all error handler. Always returns a generic message to the client,
// full details go to the server log only, regardless of NODE_ENV, so a stray
// unhandled exception can never leak a stack trace or internal path to a user.
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err?.stack || err?.message || err);
  if (res.headersSent) return next(err);
  res.status(err?.status || 500).json({ error: "Something went wrong. Please try again." });
});

// Log, don't silently swallow, anything that slips past route-level try/catch.
// uncaughtException indicates the process may be in a bad state, so exit and
// let PM2/the process manager restart cleanly rather than keep running corrupted.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception, exiting for a clean restart:", err);
  process.exit(1);
});

async function start() {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`🚀 SAMADHANAM API running on http://localhost:${PORT}`);
    console.log(`🗄️  Database: MySQL`);
  });
}

start();
