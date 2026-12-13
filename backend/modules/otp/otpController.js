
const db = require("../../config/db");

const {
    generateOTP,
    saveOTP,
    verifyOTP
} = require("./otpService");

// Normalize Indian phone number
const normalizePhone = (number) => {

    const phone = number.trim().replace(/^\+91/, "");

    if (!/^[6-9]\d{9}$/.test(phone)) {
        return null;
    }

    return `+91${phone}`;
};


// Send Parent Phone OTP
const sendPhoneOTP = async (req, res) => {

    try {
        const { phone_number } = req.body;

        if (typeof phone_number !== "string") {
            return res.status(400).json({
                success: false,
                message: "Phone number is required"
            });
        }

        const identifier = normalizePhone(phone_number);

        if (!identifier) {
            return res.status(400).json({
                success: false,
                message: "Invalid Indian phone number"
            });
        }

        // Check existing parent phone
        const [existing] = await db.execute(
            `SELECT user_id
             FROM users
             WHERE phone_number = ?`,
            [identifier]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Phone number already registered"
            });
        }

        const otp = generateOTP();

        const result = await saveOTP(
            identifier,
            "parent_phone",
            otp
        );

        if (!result.success) {
            return res.status(429).json(result);
        }

        return res.status(200).json({
            success: true,
            message: "Phone OTP generated successfully"
        });

    } catch (error) {

        console.error("Send Phone OTP:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate phone OTP"
        });
    }
};


// Send Parent or Child Email OTP
const sendEmailOTP = async (req, res) => {

    try {
        const { email, role } = req.body;

        if (
            typeof email !== "string" ||
            !["parent", "child"].includes(role)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid email and role are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const [existing] = await db.execute(
            `SELECT user_id
             FROM users
             WHERE email = ?`,
            [normalizedEmail]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const purpose =
            role === "parent"
                ? "parent_email"
                : "child_email";

        const otp = generateOTP();

        const result = await saveOTP(
            normalizedEmail,
            purpose,
            otp
        );

        if (!result.success) {
            return res.status(429).json(result);
        }

        return res.status(200).json({
            success: true,
            message: "Email OTP generated successfully"
        });

    } catch (error) {

        console.error("Send Email OTP:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate email OTP"
        });
    }
};


// Verify Registration OTP
const verifyRegistrationOTP = async (req, res) => {

    try {
        const { identifier, otp, purpose } = req.body;

        const allowedPurposes = [
            "parent_phone",
            "parent_email",
            "child_email"
        ];

        if (
            typeof identifier !== "string" ||
            !/^\d{6}$/.test(String(otp)) ||
            !allowedPurposes.includes(purpose)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification details"
            });
        }

        let normalizedIdentifier;

        if (purpose === "parent_phone") {

            normalizedIdentifier = normalizePhone(identifier);

            if (!normalizedIdentifier) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid phone number"
                });
            }

        } else {

            normalizedIdentifier = identifier.trim().toLowerCase();

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(normalizedIdentifier)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid email address"
                });
            }
        }

        const result = await verifyOTP(
            normalizedIdentifier,
            purpose,
            String(otp)
        );

        return res.status(
            result.success ? 200 : 400
        ).json(result);

    } catch (error) {

        console.error("Verify OTP:", error);

        return res.status(500).json({
            success: false,
            message: "OTP verification failed"
        });
    }
};


module.exports = {
    sendPhoneOTP,
    sendEmailOTP,
    verifyRegistrationOTP
};
