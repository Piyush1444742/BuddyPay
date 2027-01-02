const { body } = require("express-validator");

const chatMessageValidator = [
    body("message")
        .isString()
        .withMessage("Message must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Message cannot be empty")
        .isLength({ max: 1000 })
        .withMessage("Message cannot exceed 1000 characters")
];

module.exports = {
    chatMessageValidator
};