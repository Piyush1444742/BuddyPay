
const express = require("express");
const router = express.Router();

// Controllers
const {
    createMoneyRequestController,
    getParentRequestsController,
    getChildRequestsController,
    respondToMoneyRequestController
} = require("./moneyRequestController");

// Middleware
const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");
const validateRequest = require("../../middleware/validateRequest");

// Validators
const {
    createMoneyRequestValidator,
    respondToMoneyRequestValidator
} = require("./moneyRequestValidator");

// Child: Create money request
router.post(
    "/create",
    authMiddleware,
    roleMiddleware("child"),
    createMoneyRequestValidator,
    validateRequest,
    createMoneyRequestController
);

// Parent: View money requests
router.get(
    "/parent",
    authMiddleware,
    roleMiddleware("parent"),
    getParentRequestsController
);

// Parent: Approve or reject money request
router.patch(
    "/respond",
    authMiddleware,
    roleMiddleware("parent"),
    respondToMoneyRequestValidator,
    validateRequest,
    respondToMoneyRequestController
);

// Child views their money request history
router.get(
    "/child",
    authMiddleware,
    roleMiddleware("child"),
    getChildRequestsController
);

module.exports = router;
