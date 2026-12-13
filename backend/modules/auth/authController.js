
const db = require("../../config/db");

const {
    generateOTP,
    saveOTP,
    verifyOTP
} = require("../otp/otpService");

const { generateToken } = require("./authService");

// Normalize Indian phone number
const normalizePhone = (number) => {
    const phone = number.trim().replace(/^\+91/, "");

    if (!/^[6-9]\d{9}$/.test(phone)) {
        return null;
    }

    return `+91${phone}`;
};

// Identify login method and OTP purpose
const getLoginDetails = (identifier, role) => {
    const value = identifier.trim();

    if (role === "child") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            return null;
        }

        return {
            identifier: value.toLowerCase(),
            purpose: "child_login_email",
            field: "email"
        };
    }

    // Parent email login
    if (value.includes("@")) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            return null;
        }

        return {
            identifier: value.toLowerCase(),
            purpose: "parent_login_email",
            field: "email"
        };
    }

    // Parent phone login
    const phone = normalizePhone(value);

    if (!phone) {
        return null;
    }

    return {
        identifier: phone,
        purpose: "parent_login_phone",
        field: "phone_number"
    };
};


// Send Login OTP
const sendLoginOTP = async (req, res) => {
    try {
        const { identifier, role } = req.body;

        const loginDetails = getLoginDetails(
            identifier,
            role
        );

        if (!loginDetails) {
            return res.status(400).json({
                success: false,
                message: role === "child"
                    ? "Child must use a valid registered email"
                    : "Enter a valid parent email or phone number"
            });
        }

        const { purpose, field } = loginDetails;

        // Check registered user
        const [users] = await db.execute(
            `SELECT user_id
             FROM users
             WHERE ${field} = ?
             AND role = ?
             LIMIT 1`,
            [loginDetails.identifier, role]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found. Please register first."
            });
        }

        // Generate and save OTP
        const otp = generateOTP();

        const result = await saveOTP(
            loginDetails.identifier,
            purpose,
            otp
        );

        if (!result.success) {
            return res.status(429).json({
                success: false,
                message: result.message
            });
        }

        return res.status(200).json({
            success: true,
            message: "Login OTP sent successfully"
        });

    } catch (error) {
        console.error("Send Login OTP Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to send login OTP"
        });
    }
};


// Verify Login OTP and Generate JWT
const verifyLoginOTP = async (req, res) => {
    try {
        const { identifier, role, otp } = req.body;

        const loginDetails = getLoginDetails(
            identifier,
            role
        );

        if (!loginDetails) {
            return res.status(400).json({
                success: false,
                message: "Invalid login details"
            });
        }

        const { purpose, field } = loginDetails;

        // Verify OTP
        const verification = await verifyOTP(
            loginDetails.identifier,
            purpose,
            otp
        );

        if (!verification.success) {
            return res.status(400).json({
                success: false,
                message: verification.message
            });
        }

        // Find user
        const [users] = await db.execute(
            `SELECT user_id, first_name, last_name, email, role
             FROM users
             WHERE ${field} = ?
             AND role = ?
             LIMIT 1`,
            [loginDetails.identifier, role]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const user = users[0];

        // Consume OTP after successful verification
        await db.execute(
            `UPDATE otp_verifications
             SET is_active = FALSE
             WHERE identifier = ?
             AND purpose = ?
             AND verified_at IS NOT NULL
             AND is_active = TRUE`,
            [loginDetails.identifier, purpose]
        );

        // Generate JWT
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                user_id: user.user_id,
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Verification Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

module.exports = {
    sendLoginOTP,
    verifyLoginOTP
};
