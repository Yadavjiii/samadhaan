// Super Admin only. Mounted at /api/manage with authMiddleware + superAdminOnly in index.js.

const express = require("express");
const multer  = require("multer");
const path    = require("path");
const router  = express.Router();
const {
  listUsers, createUser, updateUser, resetPassword, deleteUser,
} = require("../controllers/userController");
const {
  listRouting, createRouting, updateRouting, deleteRouting,
} = require("../controllers/routingController");
const {
  listRoles, createRole, updateRole, deleteRole,
} = require("../controllers/roleController");
const {
  listGroups, createGroup, updateGroup, deleteGroup,
} = require("../controllers/groupController");
const {
  listAllDocs, uploadDoc, updateDoc, deleteDoc, LMS_DIR,
} = require("../controllers/lmsController");
const {
  listAllPages, createPage, updatePage, deletePage,
} = require("../controllers/contentPageController");
const {
  listSettings, updateSettings,
} = require("../controllers/settingsController");

// Users
router.get("/users",                 listUsers);
router.post("/users",                createUser);
router.put("/users/:id",             updateUser);
router.put("/users/:id/password",    resetPassword);
router.delete("/users/:id",          deleteUser);

// Ind AS routing
router.get("/routing",     listRouting);
router.post("/routing",    createRouting);
router.put("/routing/:id", updateRouting);
router.delete("/routing/:id", deleteRouting);

// Roles (permissions)
router.get("/roles",        listRoles);
router.post("/roles",       createRole);
router.put("/roles/:id",    updateRole);
router.delete("/roles/:id", deleteRole);

// Groups
router.get("/groups",        listGroups);
router.post("/groups",       createGroup);
router.put("/groups/:id",    updateGroup);
router.delete("/groups/:id", deleteGroup);

// Knowledge Corner (LMS documents)
const lmsUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, LMS_DIR),
    filename: (req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      cb(null, `${Date.now()}_${safe}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (req, file, cb) => {
    const ok = path.extname(file.originalname).toLowerCase() === ".pdf";
    cb(ok ? null : new Error("Only PDF files are allowed"), ok);
  },
});
router.get("/lms",           listAllDocs);
router.post("/lms",          lmsUpload.single("file"), uploadDoc);
router.put("/lms/:id",       lmsUpload.single("file"), updateDoc);
router.delete("/lms/:id",    deleteDoc);

// Content Pages (no-code sidebar pages)
router.get("/content-pages",        listAllPages);
router.post("/content-pages",       createPage);
router.put("/content-pages/:id",    updatePage);
router.delete("/content-pages/:id", deletePage);

// Site Settings
router.get("/settings", listSettings);
router.put("/settings", updateSettings);

module.exports = router;
