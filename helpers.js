const bcrypt = require('bcryptjs');
const databaseFuncs = require('./data');
// const express = require("express");

function getUserFromRequest(req) {
    // get currently logged-in username from cookies, return null if not logged in
    if (req.cookies && req.cookies.username) {
        return req.cookies.username;
    } else {
        return null;
    }
}

async function checkPassword(username, password) {
    // returns true if password is correct for username, false if incorrect, null if user does not exist
    const userExists = await databaseFuncs.doesUserExist(username);
    if (!userExists) {
        // user does not exist
        console.error('User does not exist:', username);
        return null;
    }

    // check password from request against stored password hash
    const storedHash = await databaseFuncs.getPasswordHashForUsername(username);
    return await bcrypt.compare(password, storedHash);
}

function setLoginCookies(res, username) {
    // set cookies to log in user
    res.cookie('username', username, { httpOnly: true, maxAge: 1000 * 60 * 60 * 24 * 7 }); // 1 week
}

function clearLoginCookies(res) {
    // clear cookies to log out user
    res.clearCookie('username');
}

function isUserLoggedIn(req) {
    const username = getUserFromRequest(req);
    return username !== null;
}

function hashPassword(password) {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
}

async function login(username, password, req, res) {
    // check password validity, handle errors, and set cookies if valid, returning res object if valid, false if invalid
    let validLogin;
    try {
        validLogin = await checkPassword(req.body.username, req.body.password);
    } catch (err) {
        throw new Error('Error checking password: ' + err);
    }

    // invalid login
    if (!validLogin) {
        return false;
    }

    // valid login
    setLoginCookies(res, username);
    return res;
}

async function checkUser(username) {
    let userExists;
    try {
        userExists = await databaseFuncs.doesUserExist(username);
    } catch (err) {
        throw new Error('Error checking user existence: ' + err);
    }
    return userExists;
}

async function checkPost(postId) {
    let postExists;
    try {
        postExists = await databaseFuncs.doesPostExist(postId);
    } catch (err) {
        throw new Error('Error checking post existence: ' + err);
    }
    return postExists;
}

async function checkComment(commentId) {
    let commentExists;
    try {
        commentExists = await databaseFuncs.doesCommentExist(commentId);
    } catch (err) {
        throw new Error('Error checking post existence: ' + err);
    }
    return commentExists;
}

module.exports = {
    getUserFromRequest,
    clearLoginCookies,
    isUserLoggedIn,
    hashPassword,
    login,
    checkUser,
    checkPost,
    checkComment
};