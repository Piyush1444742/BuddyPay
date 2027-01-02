
const express = require("express");
const router = express.Router();

const authMiddleware = require("../../middleware/authMiddleware");
const validateRequest = require("../../middleware/validateRequest");
const chatbotRateLimiter = require("../../middleware/chatbotRateLimiter");

const {
    chatMessageValidator
} = require("./aiChatbotValidator");

const {
    chatWithAI
} = require("./aiChatbotController");

router.post(
    "/chat",
    authMiddleware,
    chatbotRateLimiter,
    chatMessageValidator,
    validateRequest,
    chatWithAI
);

module.exports = router;
