
const ai = require("../../config/gemini");
const db = require("../../config/db");

const MAX_HISTORY_MESSAGES = 20;

// Parent instructions
const parentPrompt = `
You are BuddyPay AI Assistant for parents.

Help parents with:
- Teaching children to save money.
- Pocket money and allowance budgeting.
- Encouraging responsible spending.
- Developing good financial habits.
- Explaining wallet freeze and unfreeze procedures.
- Explaining how to respond to money requests.
- Explaining how to monitor transactions.

Rules:
- Use simple and practical English.
- Never claim to know actual wallet balances or transactions.
- Never claim to have performed an account operation.
- Never request passwords, OTPs or Aadhaar numbers.
- Do not provide another user's private information.
- Do not execute financial transactions.
`;

// Child instructions
const childPrompt = `
You are BuddyPay AI Assistant for children.

Help children with:
- Saving pocket money.
- Understanding budgeting.
- Managing spending.
- Understanding needs versus wants.
- Developing good saving habits.
- Learning basic financial concepts.

Rules:
- Use simple, friendly and age-appropriate English.
- Give practical examples.
- Encourage responsible financial habits.
- Never claim to know actual wallet balances or transactions.
- Never request passwords, OTPs or Aadhaar numbers.
- Do not provide risky financial advice.
`;

// Save one conversation message
const saveMessage = async (userId, role, messageRole, message) => {
    await db.execute(
        `INSERT INTO ai_chat_history
         (user_id, role, message_role, message)
         VALUES (?, ?, ?, ?)`,
        [userId, role, messageRole, message]
    );
};

// Retrieve recent conversation messages
const getChatHistory = async (userId, role) => {
    const [rows] = await db.execute(
        `SELECT message_role, message
         FROM ai_chat_history
         WHERE user_id = ? AND role = ?
         ORDER BY chat_id DESC
         LIMIT ?`,
        [userId, role, MAX_HISTORY_MESSAGES]
    );

    return rows.reverse();
};

// Generate Gemini response
const generateChatResponse = async (userId, role, message) => {

    let systemPrompt;

    if (role === "parent") {
        systemPrompt = parentPrompt;
    } else if (role === "child") {
        systemPrompt = childPrompt;
    } else {
        throw new Error("INVALID_ROLE");
    }

    // Retrieve authenticated user's conversation history
    const history = await getChatHistory(userId, role);

    // Build conversation context
    const contents = [
        ...history.map(item => ({
            role: item.message_role,
            parts: [{ text: item.message }]
        })),
        {
            role: "user",
            parts: [{ text: message }]
        }
    ];

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents,
            config: {
                systemInstruction: systemPrompt,
                temperature: 0.7,
                maxOutputTokens: 500
            }
        });

        const reply = response.text;

        if (!reply || !reply.trim()) {
            throw new Error("EMPTY_AI_RESPONSE");
        }

        // Save messages after successful AI response
        await saveMessage(userId, role, "user", message);

        await saveMessage(userId, role, "model", reply);

        return reply;

    } catch (error) {
        console.error("Gemini API Error:", error.message);
        throw error;
    }
};

module.exports = {
    generateChatResponse
};
