
const { body } = require("express-validator");

const childRegistrationValidator = [

    body("first_name")
        .trim()
        .notEmpty()
        .withMessage("First name is required"),

    body("middle_name")
        .trim()
        .notEmpty()
        .withMessage("Middle name is required"),

    body("last_name")
        .trim()
        .notEmpty()
        .withMessage("Last name is required"),

    body("date_of_birth")
        .isISO8601()
        .withMessage("Valid date of birth is required")
        .custom(value => {
            const dob = new Date(value);
            const today = new Date();

            let age = today.getFullYear() - dob.getFullYear();

            if (
                today.getMonth() < dob.getMonth() ||
                (
                    today.getMonth() === dob.getMonth() &&
                    today.getDate() < dob.getDate()
                )
            ) {
                age--;
            }

            if (dob > today || age < 12 || age > 18) {
                throw new Error(
                    "Child must be between 12 and 18 years old"
                );
            }

            return true;
        }),

    body("parent_phone_number")
        .trim()
        .matches(/^(\+91)?[6-9]\d{9}$/)
        .withMessage("Invalid parent phone number"),

    body("email")
        .trim()
        .isEmail()
        .withMessage("Valid email is required")
        .normalizeEmail(),

    body("password")
        .isLength({ min: 8 })
        .withMessage("Password must contain at least 8 characters"),

    body("aadhaar")
        .trim()
        .matches(/^\d{12}$/)
        .withMessage("Aadhaar must contain exactly 12 digits"),

    body("consent")
        .custom(value => value === true || value === "true")
        .withMessage("Consent is required")
];

module.exports = { childRegistrationValidator };
