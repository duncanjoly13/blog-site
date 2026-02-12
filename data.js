const mysql = require("mysql2/promise");
require("dotenv").config();

const connPool = mysql.createPool({
    connectionLimit: process.env.DBCONNECTIONS,
    host: process.env.DBHOST,
    user: process.env.DBUSER,
    database: process.env.DBUSER,
    password: process.env.DBPASSWORD,
});

async function getPost(postId) {
    // retrieve a post by its ID from the database, returning a post object or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Posts WHERE post_id = ? AND deleted = FALSE`,
             [postId]
        );
        return result[0]; // return the post object
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }
}
async function addPost(postData) {
    // add a post to the database, returning the new post ID or throwing an error
    const connection = await connPool.getConnection();

    // insert into Posts table
    try {
        await connection.beginTransaction();

        const [result] = await connection.execute(
            `INSERT INTO Posts (user_id, title, content)
             VALUES (?, ?, ?)`,
            [postData.user_id, postData.title, postData.content]
        );
        await connection.execute(
            `INSERT INTO PostHistory (post_id, action) VALUES (?, ?)`,
            [result.insertId, 'Created']
        );

        await connection.commit();
        return result.insertId; // return the new post ID
    } catch (err) {
        await connection.rollback();
        console.error("Transaction failed: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function deletePost(postId) {
    // mark a post as deleted by its id, returning True or throwing an error
    const connection = await connPool.getConnection();

    // get all comment IDs for the post
    let commentIds = [];
    try {
        const [result] = await connPool.execute(
            `SELECT comment_id FROM Comments WHERE post_id = ?`,
            [postId]
        );
        if (result.length !== 0) {
            commentIds = result.map(row => row.comment_id);
        }
    } catch (err) {
        console.error("comment database query error: ", err);
        throw err;
    }

    try {
        await connection.beginTransaction();

        // delete post
        await connection.execute(
            `UPDATE Posts SET deleted = TRUE WHERE post_id = ?`,
            [postId]
        );
        await connection.execute(
            `INSERT INTO PostHistory (post_id, action)
             VALUES (?, ?)`,
            [postId, 'Deleted']
        );

        // delete all comments for the post
        if (commentIds.length !== 0) {
            await connection.query(
                `UPDATE Comments
                 SET deleted = TRUE
                 WHERE comment_id IN (?)`,
                [commentIds]
            );

            for (const commentId of commentIds) {
                // update comment history for each comment
                await connection.execute(
                    `INSERT INTO CommentHistory (comment_id, action)
                     VALUES (?, ?)`,
                    [commentId, 'Deleted as Part of Post Deletion']
                );
            }
        }

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("post database modification error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function updatePost(postId, postData) {
    // update a post by its ID in the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Posts SET title = ?, content = ? WHERE post_id = ?`,
            [postData.title, postData.content, postId]
        );
        await connection.execute(
            `INSERT INTO PostHistory (post_id, action)
             VALUES (?, ?)`,
            [postId, 'Updated']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("post database update error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function getCommentsForPost(postId) {
    // retrieve comments for a post by its ID from the database, returning a sorted array of comment objects or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Comments WHERE post_id = ? AND deleted = FALSE ORDER BY created_at DESC`,
            [postId]
        );
        // get usernames for each comment
        for (const comment of result) {
            const [userResult] = await connPool.execute(
                `SELECT username FROM Users WHERE user_id = ?`,
                [comment.user_id]
            );
            comment.username = userResult[0].username;
        }
        return result; // return the comment objects
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }
}
async function addCommentToPost(postId, commentData) {
    // add a comment to a post by its ID in the database, returning the new comment ID or throwing an error
    const connection = await connPool.getConnection();

    // insert into Comments table
    try {
        await connection.beginTransaction();

        const [result] = await connection.execute(
            `INSERT INTO Comments (post_id, user_id, content)
             VALUES (?, ?, ?)`,
            [postId, commentData.user_id, commentData.content]
        );
        await connection.execute(
            `INSERT INTO CommentHistory (comment_id, action)
             VALUES (?, ?)`,
            [result.insertId, 'Created']
        );

        await connection.commit();
        return result.insertId; // return the new comment ID
    } catch (err) {
        await connection.rollback();
        console.error("comment database insertion error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function updateComment(commentId, commentData) {
    // update a comment by its ID in the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Comments SET content = ? WHERE comment_id = ? AND deleted = FALSE`,
            [commentData.content, commentId]
        );
        await connection.execute(
            `INSERT INTO CommentHistory (comment_id, action)
             VALUES (?, ?)`,
            [commentId, 'Updated']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("comment database update error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function deleteComment(commentId) {
    // mark a comment as deleted by its ID, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Comments SET deleted = TRUE WHERE comment_id = ? AND deleted = FALSE`,
            [commentId]
        );
        await connection.execute(
            `INSERT INTO CommentHistory (comment_id, action)
             VALUES (?, ?)`,
            [commentId, 'Deleted']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("comment database modification error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function deleteAllCommentsForPost(postId) {
    // delete all comments for a post by its ID from the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    // get all comment IDs for the post
    let commentIds;
    try {
        const [result] = await connPool.execute(
            `SELECT comment_id FROM Comments WHERE post_id = ? AND deleted = FALSE`,
            [postId]
        );
        commentIds = result.map(row => row.comment_id);
        if (commentIds.length === 0) {
            return true; // no comments to delete
        }
    } catch (err) {
        console.error("comment database query error: ", err);
        throw err;
    }

    // mark each comment as deleted
    try {
        await connection.beginTransaction();

        const result = await connection.execute(
            `UPDATE Comments SET deleted = TRUE WHERE comment_id IN (?) AND deleted = FALSE`,
            [commentIds]
        );

        for (const row of result) {
            const commentId = row.comment_id;
            // update comment history for each comment
            await connection.execute(
                `INSERT INTO CommentHistory (comment_id, action)
             VALUES (?, ?)`,
                [commentId, 'Deleted as Part of Post Deletion']
            );
        }

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("comment database modification error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function getUsers() {
    // retrieve all users from the database, returning an array of user objects or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Users WHERE deleted = FALSE`
        );
        return result; // return the user objects
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function getUsernames() {
    // retrieve all usernames from the database, returning an array of usernames or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT username FROM Users WHERE deleted = FALSE`
        );
        if (result.length === 0) {
            return []; // no users found
        }
        // TODO: verify that result is in the expected format
        return result.map(row => row.username); // return the usernames
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function addUser(userData) {
    // add a user to the database, returning the new user ID or throwing an error
    const connection = await connPool.getConnection();

    // insert into Users table
    try {
        await connection.beginTransaction();

        const [result] = await connection.execute(
            `INSERT INTO Users (username, password_hash, email, is_admin)
             VALUES (?, ?, ?, ?)`,
            [userData.username, userData.password_hash, userData.email, userData.is_admin || false]
        );
        await connection.execute(
            `INSERT INTO UserHistory (user_id, action)
             VALUES (?, ?)`,
            [result.insertId, 'Created']
        );

        await connection.commit();
        return result.insertId; // return the new user ID
    } catch (err) {
        await connection.rollback();
        console.error("user database insertion error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function getUserByUsername(username) {
    // retrieve a user by their username from the database, returning a user object or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Users WHERE username = ? AND deleted = FALSE`,
             [username]
        );
        return result[0]; // return the user object
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function deleteUser(userId) {
    // mark a user as deleted by their ID, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Users SET deleted = TRUE WHERE user_id = ? AND deleted = FALSE`,
            [userId]
        );
        await connection.execute(
            `INSERT INTO UserHistory (user_id, action)
             VALUES (?, ?)`,
            [userId, 'Deleted']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("user database modification error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function promoteUserToAdmin(userId) {
    // promote a user to admin by their ID in the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Users SET is_admin = TRUE WHERE user_id = ? AND deleted = FALSE`,
            [userId]
        );
        await connection.execute(
            `INSERT INTO UserHistory (user_id, action)
             VALUES (?, ?)`,
            [userId, 'Promoted to Admin']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("user database update error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function demoteUserFromAdmin(userId) {
    // demote a user from admin by their ID in the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Users SET is_admin = FALSE WHERE user_id = ? AND deleted = FALSE`,
            [userId]
        );
        await connection.execute(
            `INSERT INTO UserHistory (user_id, action)
             VALUES (?, ?)`,
            [userId, 'Demoted from Admin']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("user database update error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function getPostsForUser(userId) {
    // retrieve posts for a user by their ID from the database, returning a sorted array of post objects or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Posts WHERE user_id = ? AND deleted = FALSE ORDER BY created_at ASC`,
            [userId]
        );
        if (result.length === 0) {
            return []; // no posts found
        }
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }

    return result; // return the post objects
}
async function getLastPosts(numPosts) {
    // retrieve the last numPosts posts from the database, returning a sorted array of post objects or throwing an error
    const limit = parseInt(numPosts, 10);
    if (isNaN(limit) || limit <= 0) {
        throw new Error("Invalid number of posts requested");
    }

    let result;
    try {
        [result] = await connPool.execute(
            `SELECT * FROM Posts WHERE deleted = FALSE ORDER BY created_at DESC LIMIT ?`,
            [limit.toString()] // need this as string to avoid SQL error unfortunately, see https://github.com/sidorares/node-mysql2/issues/1239#issuecomment-718471799
        );
        if (result.length === 0) {
            return []; // no posts found
        }
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }

    return result; // return the post objects
}
async function getPostCount() {
    // retrieve the total number of posts from the database, returning the count or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT COUNT(*) AS post_count FROM Posts WHERE deleted = FALSE`
        );
        if (result.length === 0) {
            return 0; // no posts found
        }
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }

    return result[0].post_count; // return the post count
}
async function getPasswordHashForUsername(username) {
    // retrieve the password hash for a username from the database, returning the hash or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT password_hash FROM Users WHERE username = ? AND deleted = FALSE`,
             [username]
        );
        return result[0].password_hash; // return the password hash
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function getUserFromPost(postId) {
    // retrieve the user who created a post by the post ID from the database, returning a user object or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT U.*
             FROM Users U
             JOIN Posts P ON U.user_id = P.user_id
             WHERE P.post_id = ?
             AND P.deleted = FALSE
             AND U.deleted = FALSE`,
            [postId]
        );
        return result[0]; // return the user object
    } catch (err) {
        console.error("user or post database query error: ", err);
        throw err;
    }
}
async function isUserAdmin(userId) {
    // check if a user is an admin by their ID in the database, returning True/False or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT is_admin FROM Users WHERE user_id = ? AND deleted = FALSE`,
            [userId]
        );
        return result[0].is_admin === 1; // return True if admin, False otherwise
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function doesUserExist(username) {
    // check if a user exists by their username in the database, returning True/False or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT COUNT(*) AS user_count FROM Users WHERE username = ? AND deleted = FALSE`,
            [username]
        );
        return result[0].user_count > 0; // return True if user exists, False otherwise
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function modifyUserPassword(userId, newPasswordHash) {
    // modify a user's password hash by their ID in the database, returning True or throwing an error
    const connection = await connPool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE Users SET password_hash = ? WHERE user_id = ? AND deleted = FALSE`,
            [newPasswordHash, userId]
        );
        await connection.execute(
            `INSERT INTO UserHistory (user_id, action)
             VALUES (?, ?)`,
            [userId, 'Password Changed']
        );

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        console.error("user database update error: ", err);
        throw err;
    } finally {
        connection.release();
    }
}
async function getUserFromComment(commentId) {
    // retrieve the user who created a comment by the comment ID from the database, returning a user object or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT U.*
             FROM Users U
             JOIN Comments C ON U.user_id = C.user_id
             WHERE C.comment_id = ?
             AND U.deleted = FALSE
             AND C.deleted = FALSE`,
            [commentId]
        );
        return result[0]; // return the user object
    } catch (err) {
        console.error("user or post database query error: ", err);
        throw err;
    }
}
async function doesPostExist(postId) {
    // check if a post exists by its ID in the database, returning True/False or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT COUNT(*) AS post_count FROM Posts WHERE post_id = ? AND deleted = FALSE`,
            [postId]
        );
        return result[0].post_count > 0; // return True if post exists, False otherwise
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }
}
async function doesCommentExist(commentId) {
    // check if a comment exists by its ID in the database, returning True/False or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT COUNT(*) AS comment_count FROM Comments WHERE comment_id = ? AND deleted = FALSE`,
            [commentId]
        );
        return result[0].comment_count > 0; // return True if comment exists, False otherwise
    } catch (err) {
        console.error("comment database query error: ", err);
        throw err;
    }
}
async function getUserIdFromUsername(username) {
    // retrieve the user ID for a username from the database, returning the user ID or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT user_id FROM Users WHERE username = ? AND deleted = FALSE`,
             [username]
        );
        return result[0].user_id; // return the user ID
    } catch (err) {
        console.error("user database query error: ", err);
        throw err;
    }
}
async function getComment(commentId) {
    // retrieve a comment by its ID from the database, returning a comment object or throwing an error
    let result;

    try {
        [result] = await connPool.execute(
            `SELECT * FROM Comments WHERE comment_id = ? AND deleted = FALSE`,
             [commentId]
        );
        return result[0]; // return the comment object
    } catch (err) {
        console.error("comment database query error: ", err);
        throw err;
    }
}
async function getSomePosts(numPosts, offset) {
    // retrieve the last numPosts posts after the offset from the database, returning a sorted array of post objects or throwing an error
    const limit = parseInt(numPosts, 10);
    if (isNaN(limit) || limit <= 0) {
        throw new Error("Invalid number of posts requested");
    }
    const offsetInt = parseInt(offset, 10);
    if (isNaN(offsetInt) || offsetInt < 0) {
        throw new Error("Invalid offset value");
    }

    let result;
    try {
        [result] = await connPool.execute(
            `SELECT * FROM Posts WHERE deleted = FALSE ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [limit.toString(), offsetInt.toString()] // need this as string to avoid SQL error unfortunately, see https://github.com/sidorares/node-mysql2/issues/1239#issuecomment-718471799
        );
        if (result.length === 0) {
            return []; // no posts found
        }
    } catch (err) {
        console.error("post database query error: ", err);
        throw err;
    }

    return result; // return the post objects
}

module.exports = {
    getPost,
    addPost,
    deletePost,
    updatePost,
    getCommentsForPost,
    addCommentToPost,
    updateComment,
    deleteComment,
    deleteAllCommentsForPost,
    getUsers,
    getUsernames,
    addUser,
    getUserByUsername,
    deleteUser,
    promoteUserToAdmin,
    demoteUserFromAdmin,
    getPostsForUser,
    getLastPosts,
    getPostCount,
    getPasswordHashForUsername,
    getUserFromPost,
    isUserAdmin,
    doesUserExist,
    modifyUserPassword,
    getUserFromComment,
    doesPostExist,
    doesCommentExist,
    getUserIdFromUsername,
    getComment,
    getSomePosts
};
