
const express = require("express");
const router = express.Router();

const {
    sendPhoneOTP,
    sendEmailOTP,
    verifyRegistrationOTP
} = require("./otpController");

router.post("/send-phone", sendPhoneOTP);

router.post("/send-email", sendEmailOTP);

router.post("/verify", verifyRegistrationOTP);

module.exports = router;
