
const express = require("express");
const router = express.Router();

const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");
const validateRequest = require("../../middleware/validateRequest");

const {
    scanQRValidator,
    paymentValidator
} = require("./qrPaymentValidator");

const {
    scanQR,
    payMerchantController
} = require("./qrPaymentController");

// Child scans merchant QR
router.post(
    "/scan",
    authMiddleware,
    roleMiddleware("child"),
    scanQRValidator,
    validateRequest,
    scanQR
);

// Child pays merchant
router.post(
    "/pay",
    authMiddleware,
    roleMiddleware("child"),
    paymentValidator,
    validateRequest,
    payMerchantController
);

module.exports = router;
