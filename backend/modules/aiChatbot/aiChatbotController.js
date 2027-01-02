
const {
    generateChatResponse
} = require("./aiChatbotService");

const chatWithAI = async (req, res) => {
    try {
        const { message } = req.body;

        const userId = req.user.user_id;
        const role = req.user.role;

        const response = await generateChatResponse(
            userId,
            role,
            message.trim()
        );

        return res.status(200).json({
            success: true,
            message: "AI response generated successfully",
            data: {
                reply: response
            }
        });

    } catch (error) {
        console.error("AI Chatbot Error:", error.message);

        if (error.message === "INVALID_ROLE") {
            return res.status(403).json({
                success: false,
                message: "Unauthorized chatbot access"
            });
        }

        const status = error.status || error.statusCode;

        if (status === 429) {
            return res.status(429).json({
                success: false,
                message: "AI usage limit reached. Please try again later."
            });
        }

        if (status === 503 || status === 504) {
            return res.status(503).json({
                success: false,
                message: "AI assistant is temporarily unavailable."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to process your message."
        });
    }
};

module.exports = {
    chatWithAI
};
