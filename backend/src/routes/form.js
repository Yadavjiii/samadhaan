// Admin + Super Admin + CoEFA form builder. Mounted at /api/form with authMiddleware + formEditTeam.
const express = require("express");
const router  = express.Router();
const { listFields, createField, updateField, deleteField, reorder } = require("../controllers/formController");

router.get("/",           listFields);
router.post("/",          createField);
router.post("/reorder",   reorder);
router.put("/:id",        updateField);
router.delete("/:id",     deleteField);

module.exports = router;
