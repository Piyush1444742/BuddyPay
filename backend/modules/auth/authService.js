
const jwt = require("jsonwebtoken");

const generateToken = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    const payload = {
        user_id: user.user_id,
        role: user.role
    };

    return jwt.sign(
        payload,
        process.env.JWT_SECRET,
        {
            expiresIn: "1h",
            issuer: "BuddyPay"
        }
    );
};

module.exports = {
    generateToken
};
