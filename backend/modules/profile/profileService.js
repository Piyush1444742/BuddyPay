
const pool = require("../../config/db");

// Get logged-in user's profile
const getMyProfile = async (userId) => {
    const [users] = await pool.execute(
        `SELECT
            user_id,
            first_name,
            middle_name,
            last_name,
            date_of_birth,
            phone_number,
            email,
            role,
            relationship,
            created_at
         FROM users
         WHERE user_id = ?`,
        [userId]
    );

    if (users.length === 0) {
        throw new Error("USER_NOT_FOUND");
    }

    return users[0];
};

// Child views linked parent
const getLinkedParent = async (childId) => {
    const [parents] = await pool.execute(
        `SELECT
            u.user_id,
            u.first_name,
            u.middle_name,
            u.last_name,
            u.phone_number,
            u.email,
            u.relationship
         FROM parent_child pc
         JOIN users u ON pc.parent_id = u.user_id
         WHERE pc.child_id = ?`,
        [childId]
    );

    return parents;
};

// Parent views all linked children
const getLinkedChildren = async (parentId) => {
    const [children] = await pool.execute(
        `SELECT
            u.user_id,
            u.first_name,
            u.middle_name,
            u.last_name,
            u.date_of_birth,
            u.phone_number,
            u.email
         FROM parent_child pc
         JOIN users u ON pc.child_id = u.user_id
         WHERE pc.parent_id = ?
         ORDER BY u.created_at DESC`,
        [parentId]
    );

    return children;
};

module.exports = {
    getMyProfile,
    getLinkedParent,
    getLinkedChildren
};
