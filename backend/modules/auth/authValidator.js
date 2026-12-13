
const { body } = require("express-validator");

const sendLoginOTPValidator = [
    body("identifier")
        .trim()
        .notEmpty()
        .withMessage("Email or phone number is required"),

    body("role")
        .trim()
        .isIn(["parent", "child"])
        .withMessage("Role must be parent or child")
];

const verifyLoginOTPValidator = [
    body("identifier")
        .trim()
        .notEmpty()
        .withMessage("Email or phone number is required"),

    body("role")
        .trim()
        .isIn(["parent", "child"])
        .withMessage("Role must be parent or child"),

    body("otp")
        .trim()
        .matches(/^\d{6}$/)
        .withMessage("OTP must contain exactly 6 digits")
];

module.exports = {
    sendLoginOTPValidator,
    verifyLoginOTPValidator
};
