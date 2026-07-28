// Admin / Super Admin query-data management. authMiddleware + adminOnly are
// applied at mount time in index.js.

const express = require("express");
const router  = express.Router();
const {
  listTickets, getTicket, updateTicket, deleteTicket, bulkDelete,
} = require("../controllers/adminDataController");

router.get("/tickets",                 listTickets);
router.post("/tickets/bulk-delete",    bulkDelete);
router.get("/tickets/:id",             getTicket);
router.put("/tickets/:id",             updateTicket);
router.delete("/tickets/:id",          deleteTicket);

module.exports = router;
