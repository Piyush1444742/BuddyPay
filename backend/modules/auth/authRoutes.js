
const express = require("express");
const router = express.Router();

const {
    sendLoginOTP,
    verifyLoginOTP
} = require("./authController");

const {
    sendLoginOTPValidator,
    verifyLoginOTPValidator
} = require("./authValidator");

const validateRequest = require("../../middleware/validateRequest");

const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");

router.post(
    "/send-login-otp",
    sendLoginOTPValidator,
    validateRequest,
    sendLoginOTP
);

router.post(
    "/verify-login-otp",
    verifyLoginOTPValidator,
    validateRequest,
    verifyLoginOTP
);


module.exports = router;
