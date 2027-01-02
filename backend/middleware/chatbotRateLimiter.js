
const { rateLimit } = require("express-rate-limit");

const chatbotRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // Maximum 10 requests
    keyGenerator: (req) => String(req.user.user_id),

    message: {
        success: false,
        message: "Too many chatbot requests. Please try again after 15 minutes."
    },

    standardHeaders: "draft-8",
    legacyHeaders: false
});

module.exports = chatbotRateLimiter;
