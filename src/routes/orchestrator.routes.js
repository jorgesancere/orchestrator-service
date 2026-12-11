const express = require("express");
const controller = require("../controllers/orchestrator.controller");

const router = express.Router();

router.get("/health", controller.getHealth);
router.post("/executions", controller.execute);

module.exports = router;