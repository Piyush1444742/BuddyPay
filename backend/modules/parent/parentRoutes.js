
const express = require("express");
const router = express.Router();

const {
    registerParent,
    getParentDashboard
} = require("./parentController");

const {
    parentRegistrationValidator
} = require("./parentValidator");

const validateRequest = require("../../middleware/validateRequest");

const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");

// Parent registration
router.post(
    "/register",
    parentRegistrationValidator,
    validateRequest,
    registerParent
);

// Protected Parent Dashboard
router.get(
    "/dashboard",
    authMiddleware,
    roleMiddleware("parent"),
    getParentDashboard
);

module.exports = router;
