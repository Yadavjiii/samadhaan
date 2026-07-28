const express = require("express");
const { authMiddleware, adminOnly, escalationTeam, allReportsScope } = require("../middleware/auth");
const {
  exportTickets,
  myPerformance, myPerformanceXlsx,
  myGroupPerformance, myGroupPerformanceXlsx,
  membersPerformance, membersPerformanceXlsx, memberPerformanceXlsx,
  dashboardXlsx,
} = require("../controllers/reportController");

const router = express.Router();

// Everyone (role scoped inside the controller)
router.get("/tickets.xlsx",              authMiddleware,                  exportTickets);
router.get("/my-performance",            authMiddleware,                  myPerformance);
router.get("/my-performance.xlsx",       authMiddleware,                  myPerformanceXlsx);
// My Performance also includes the user's own group report:
router.get("/my-group-performance",      authMiddleware,                  myGroupPerformance);
router.get("/my-group-performance.xlsx", authMiddleware,                  myGroupPerformanceXlsx);

// "All Performance Reports" -- Super Admin, or any role granted view_all_reports in Manage
router.get("/members-performance",           authMiddleware, allReportsScope, membersPerformance);
router.get("/members-performance.xlsx",      authMiddleware, allReportsScope, membersPerformanceXlsx);
router.get("/member/:name/performance.xlsx", authMiddleware, allReportsScope, memberPerformanceXlsx);
router.get("/dashboard.xlsx",                authMiddleware, allReportsScope, dashboardXlsx);

module.exports = router;
