
const express = require("express");
const router = express.Router();

const {
    registerChild,
    getChildDashboard
} = require("./childController");

const {
    childRegistrationValidator
} = require("./childValidator");

const validateRequest = require("../../middleware/validateRequest");

const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");

// Child Registration
router.post(
    "/register",
    childRegistrationValidator,
    validateRequest,
    registerChild
);

// Protected Child Dashboard
router.get(
    "/dashboard",
    authMiddleware,
    roleMiddleware("child"),
    getChildDashboard
);

module.exports = router;
