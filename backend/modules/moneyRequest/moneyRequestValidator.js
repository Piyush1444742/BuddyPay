
const { body } = require("express-validator");

// Validate child money request
const createMoneyRequestValidator = [
    body("amount")
        .notEmpty()
        .withMessage("Amount is required")
        .bail()
        .isString()
        .withMessage("Amount must be a string")
        .bail()
        .matches(/^\d+(\.\d{1,2})?$/)
        .withMessage("Enter a valid amount with up to 2 decimal places")
        .bail()
        .custom((value) => {
            const amount = Number(value);

            if (!Number.isFinite(amount) || amount <= 0) {
                throw new Error("Amount must be greater than zero");
            }

            if (amount > 50000) {
                throw new Error("Maximum request amount is ₹50,000");
            }

            return true;
        }),

    body("description")
    .optional()
    .isString()
    .withMessage("Description must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Description cannot be empty")
    .isLength({ max: 255 })
    .withMessage("Description cannot exceed 255 characters")
];

// Validate parent response
const respondToMoneyRequestValidator = [
    body("request_id")
        .notEmpty()
        .withMessage("Request ID is required")
        .bail()
        .isInt({ min: 1 })
        .withMessage("Invalid request ID"),

    body("action")
        .notEmpty()
        .withMessage("Action is required")
        .bail()
        .isIn(["approve", "reject"])
        .withMessage("Action must be approve or reject")
];

module.exports = {
    createMoneyRequestValidator,
    respondToMoneyRequestValidator
};
