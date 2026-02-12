// constants
const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const app = express();
const PORT = 4131;

const POST_LIMIT = 10;

const databaseFuncs = require('./data');
const helperFuncs = require('./helpers');

const error500 = {
    error_message: 'Internal server error',
    err_code: 500
}

// logging middleware
app.use(async (req, res, next) => {
    res.on('finish', async () => {
        const user = helperFuncs.getUserFromRequest(req);
        console.log(`user ${user}: ${req.method} ${req.originalUrl} - res ${res.statusCode}`);
    });
    next();
});
// fetch user info middleware
async function loadUser(req, res, next) {
    const username = helperFuncs.getUserFromRequest(req);

    // check if user is logged in
    if (!username) {
        req.user = null; // not logged in
        return next();
    }

    let user;
    try {
        // fetch all necessary user data (ID, isAdmin, etc.) in one query
        user = await databaseFuncs.getUserByUsername(username);
    } catch (err) {
        console.error("Error loading user data for middleware:", err);
        req.user = null;
        return next();
    }

    if (!user) {
        // stale cookie
        helperFuncs.clearLoginCookies(res);
        req.user = null;
    } else {
        // attach the essential user data to the request object
        req.user = {
            id: user.user_id,
            username: user.username,
            isAdmin: user.is_admin === 1
        };
    }
    next();
}
// user authorization middleware
function checkAdmin(req, res, next) {
    // check if user object exists AND if the user is an admin
    if (!req.user || !req.user.isAdmin) {
        // if not logged in or not admin, return 403 Forbidden
        const username = req.user ? req.user.username : 'Guest';
        console.warn('User', username, 'was denied access to admin route');
        return res.status(403).render('error.pug', {
            error_message: 'You do not have permission to access this resource',
            err_code: 403,
            username: username
        });
    }

    // user is an admin, proceed to the route handler
    next();
}
// user logged-in middleware
function checkLoggedIn(req, res, next) {
    if (!req.user) {
        return res.redirect('/login');
    }
    next();
}

// setup
app.set('view engine', 'pug');
app.set('views', 'templates');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(loadUser);
app.use('/css', express.static(path.join(__dirname, 'resources/css/')));
app.use('/js', express.static(path.join(__dirname, 'resources/js/')));
app.use('/images', express.static(path.join(__dirname, 'resources/images/')));

// error handling middleware for JSON parse errors
app.use((err, req, res, next) => {
    const isBodyParserError = err && (err.type === 'entity.parse.failed' ||
        (err instanceof SyntaxError && err.status === 400 && 'body' in err));

    if (!isBodyParserError) {
        return next(err);
    }

    // if the client expects JSON, return JSON
    if (req.is('application/json')) {
        return res.status(400).json({ status: 'error', errors: ['Invalid JSON'] });
    }

    // otherwise render the error page
    return res.status(400).render('error.pug', { error_message: 'Invalid JSON', err_code: 400 });
});

// GET routes
app.get(['/', '/home'], async (req, res) => {
    // check if logged in
    const username = req.user ? req.user.username : undefined;
    const isAdmin = req.user ? req.user.isAdmin : false;

    // get posts from database
    let posts;
    try {
        posts = await databaseFuncs.getLastPosts(POST_LIMIT);
        // attach author usernames to posts
        posts = await Promise.all(posts.map(async (post) => {
            const author = await databaseFuncs.getUserFromPost(post.post_id);
            return {
                ...post,
                author: author ? author.username: 'Unknown'
            };
        }));
    } catch (err) {
        return res.render('error.pug', {error500, username, isAdmin});
    }

    res.render('home.pug', {username: username, posts: posts, isAdmin: isAdmin});
});
app.get('/me', checkLoggedIn, async (req, res) => {
    // get user info and pass to template

    const username = req.user.username;
    let user;
    try {
        user = await databaseFuncs.getUserByUsername(username);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username });
    }
    if (!user) {
        return res.status(404).render('error.pug', { error_message: 'User not found', err_code: 404 });
    }

    // get user posts
    let posts;
    try {
        posts = await databaseFuncs.getPostsForUser(user.user_id);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username });
    }

    res.render('myprofile.pug', { username: username, isAdmin: req.user.isAdmin, posts: posts });
});
app.get('/user/:username', async (req, res) => {
    // get user info and pass to template
    const username = req.params.username;

    // go to /me if username matches logged-in user
    if (req.user && req.user.username === username) {
        return res.redirect('/me');
    }

    let user, posts;
    try {
        user = await databaseFuncs.getUserByUsername(username);
        if (!user) {
            return res.status(404).render('error.pug', { error_message: `User ${username} not found`, err_code: 404 });
        }
        posts = await databaseFuncs.getPostsForUser(user.user_id);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username });
    }
    if (!user) {
        return res.status(404).render('error.pug', { error_message: 'User not found', err_code: 404 });
    }
    res.render('userprofile.pug', { user, posts });
});
app.get('/login', (req, res) => {
    if (helperFuncs.isUserLoggedIn(req)) {
        console.debug('User already logged in, redirecting to /me');
        return res.redirect('/me');
    }
    res.render('login.pug');
});
app.get('/signup', (req, res) => {
    res.render('signup.pug');
});
app.get('/posts/:post_id', async (req, res) => {
    // get post info and pass to template
    const postId = req.params.post_id;
    const currentUsername = req.user ? req.user.username : undefined;
    let post, postauthor, comments;
    try {
        post = await databaseFuncs.getPost(postId);
        postauthor = await databaseFuncs.getUserFromPost(postId);
        comments = await databaseFuncs.getCommentsForPost(postId);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, currentUsername });
    }
    if (!post) {
        return res.status(404).render('error.pug', { error_message: 'Post not found', err_code: 404 });
    }

    post.author = postauthor.username;

    try {
        comments = await Promise.all(comments.map(async (comment) => {
            const commentAuthor = await databaseFuncs.getUserFromComment(comment.comment_id);
            return {
                ...comment,
                isOwner: commentAuthor.username === currentUsername
            };
        }));
    } catch (err) {
        return res.status(500).render('error.pug', { error500, currentUsername });
    }

    if (!post) {
        return res.status(404).render('error.pug', { error_message: 'Post not found', err_code: 404, username: currentUsername });
    }

    // check if user is the post author or an admin
    const isAdmin = req.user ? req.user.isAdmin : false;
    const isPostOwner = currentUsername === post.author;

    const canModify = isAdmin || isPostOwner;

    res.render('displaypost.pug', { post: post, username: currentUsername, comments: comments, canModify: canModify });
});
app.get('/posts', async (req, res) => {
    let username = req.user ? req.user.username : undefined;
    const page = parseInt(req.query.page) || 1;
    const offset = (page - 1) * POST_LIMIT;
    let totalPages;

    // get posts from database
    let posts;
    try {
        const totalPosts = await databaseFuncs.getPostCount();
        totalPages = Math.ceil(totalPosts / POST_LIMIT);
        if ((page > totalPages) || page < 1 || isNaN(page) || isNaN(totalPages) || totalPages < 1) {
            return res.status(404).render('error.pug', { error_message: 'Page not found', err_code: 404, username });
        }
        if (totalPosts === 0) {
            // return early
            return res.render('allposts.pug', { posts: [], username });
        }

        posts = await databaseFuncs.getSomePosts(POST_LIMIT, offset);
        // attach author usernames to posts
        posts = await Promise.all(posts.map(async (post) => {
            const author = await databaseFuncs.getUserFromPost(post.post_id);
            return {
                ...post,
                author: author ? author.username: 'Unknown'
            };
        }));
    } catch (err) {
        return res.status(500).render('error.pug', {error500, username});
    }
    const pagination = {
        currentPage: page,
        totalPages: totalPages
    }

    res.render('allposts.pug', {posts, username, pagination});
})
app.get('/createpost', checkAdmin, (req, res) => {
    res.render('makepost.pug', {
        username: req.user.username
    });
});
app.get('/becomeadmin', checkLoggedIn, async (req, res) => {
    const userId = req.user.id;
    const username = req.user.username;

    if (!req.user.isAdmin) {
        try {
            await databaseFuncs.promoteUserToAdmin(userId);
            console.debug('User', username, 'is now an admin');
            // the user object in req.user is now stale, but a redirect is fine
            res.redirect('/home');
        } catch (err) {
            return res.status(500).render('error.pug', {error500, username});
        }
    } else {
        res.redirect('/me');
    }
});

// POST routes
app.post('/login', async (req, res) => {
    const username = req.body.username;
    const valid_login = await helperFuncs.login(username, req.body.password, req, res);

    if (valid_login == null || valid_login === false) {
        // invalid login
        console.log('Invalid login attempt for user:', username);
        return res.status(401).render('error.pug', {error_message: 'Invalid username or password', err_code: 401});
    }

    // valid login
    console.debug('User', username, 'logged in successfully');
    res.redirect('/');
});
app.post('/logout', (req, res) => {
    helperFuncs.clearLoginCookies(res);
    console.debug('User logged out successfully');
    res.render('logout.pug'); // automatically redirect to home after logout
});
app.post('/createpost', checkAdmin, async (req, res) => {
    const username = req.user.username;
    if (!req.body.title || !req.body.content) {
        return res.status(400).render('error.pug', { error_message: 'Title and content are required to create a post', err_code: 400, username: req.user.username });

    }

    // create post and submit to database
    const post = {
        title: req.body.title,
        content: req.body.content,
        user_id: req.user.id
    }

    let newPostID;
    try {
        newPostID = await databaseFuncs.addPost(post);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username });
    }
    if (!newPostID) {
        return res.status(500).render('error.pug', { error500, username });
    }

    console.debug('Post created successfully with ID ', newPostID);

    res.redirect(`/posts/${newPostID}`);
});
app.post('/modifypost/:postId', checkAdmin, async (req, res) => {
    const postId = req.params.postId;
    if (!postId) {
        return res.status(400).render('error.pug', { error_message: 'Post ID is required to modify a post', err_code: 400 });
    }

    if (!req.body.title || !req.body.content) {
        return res.status(400).render('error.pug', { error_message: 'Title and content are required to modify a post', err_code: 400, username: req.user.username });

    }

    const newPostData = {
        title: req.body.title,
        content: req.body.content
    }

    let result;
    try {
        result = await databaseFuncs.updatePost(postId, newPostData);
    } catch (err) {
        return res.status(500).render('error.pug', {error500, username: req.user.username});
    }
    if (!result) {
        return res.status(500).render('error.pug', {error500, username: req.user.username});
    }

    console.debug('Post', postId, 'modified successfully by user', req.user.username);

    // Return JSON
    res.json({
        success: true,
        post: newPostData
    });
})
app.post('/createcomment/:postId', checkLoggedIn, async (req, res) => {
    const postId = req.params.postId;
    const username = req.user.username;

    if (!postId) {
        return res.status(400).render('error.pug', { error_message: 'Post ID is required to create a comment', err_code: 400 });

    }

    const commentText = req.body.content;
    if (!commentText) {
        return res.status(400).render('error.pug', { error_message: 'Content is required to create a comment', err_code: 400, username: username });
    }

    // create comment
    const comment = {
        postid: postId,
        content: commentText,
        user_id: req.user.id
    }
    // submit to database
    let newCommentID, createdAt;
    try {
        newCommentID = await databaseFuncs.addCommentToPost(postId, comment);
        const newComment = await databaseFuncs.getComment(newCommentID);
        createdAt = newComment.created_at;
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username });
    }
    if (!newCommentID) {
        return res.status(500).render('error.pug', { error500, username });
    }

    console.debug('Comment created successfully with ID', newCommentID);

    res.json({
        success: true,
        comment: {
            comment_id: newCommentID,
            content: req.body.content,
            username: req.user.username,
            created_at: createdAt
        }
    });
});
app.post('/modifycomment/:commentId', checkLoggedIn, async (req, res) => {
    const commentId = req.params.commentId;
    const currentUsername = req.user.username;
    const isAdmin = req.user.isAdmin;
    let commentAuthor;

    if (!commentId) {
        return res.status(400).render('error.pug', { error_message: 'Post ID is required to create a comment', err_code: 400 });
    }

    try {
        const comment = await databaseFuncs.getComment(commentId);
        if (!comment) {
            return res.status(404).render('error.pug', {
                error_message: 'Comment not found',
                err_code: 404,
                username: currentUsername
            });
        }

        commentAuthor = await databaseFuncs.getUserFromComment(commentId);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username: currentUsername });
    }

    // authorization check
    if (commentAuthor.username !== currentUsername && !isAdmin) {
        console.debug(`Non-admin user ${currentUsername} tried to modify comment ${commentId} owned by ${commentAuthor.username}`);
        return res.status(403).render('error.pug', {
            error_message: 'You do not have permission to modify this comment',
            err_code: 403,
            username: currentUsername
        });
    }

    if (!req.body.content) {
        return res.status(400).render('error.pug', { error_message: 'Content is required to modify a comment', err_code: 400, username: currentUsername });
    }

    const newCommentData = {
        content: req.body.content
    }

    let result;
    try {
        result = await databaseFuncs.updateComment(commentId, newCommentData);
    } catch (err) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }
    if (!result) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }

    console.debug('Comment', commentId, 'modified successfully by user', currentUsername);

    // return JSON
    res.json({
        success: true,
        comment: {
            content: req.body.content
        }
    });
});
app.post('/signup', async (req, res) => {
    // validate info
    if (!req.body.username || !req.body.password || !req.body.email) {
        return res.status(400).render('error.pug', { error_message: 'Username, password, and email are required to sign up', err_code: 400 });
    }

    const actualUsername = req.body.username;

    // check if username already exists
    if (await helperFuncs.checkUser(actualUsername)) {
        return res.status(409).render('error.pug', { error_message: 'Username already exists', err_code: 409 });
    }

    // hash password and create new user
    const hashedPassword = await helperFuncs.hashPassword(req.body.password);
    const newUser = {
        username: actualUsername,
        password_hash: hashedPassword,
        email: req.body.email
    };
    let result;
    try {
        result = await databaseFuncs.addUser(newUser);
    } catch (err) {
        return res.status(500).render('error.pug', { error500 });
    }
    if (!result) {
        return res.status(500).render('error.pug', { error500 });
    }

    console.log('User' + actualUsername + 'created successfully');

    // log in as new user
    const loggedin = helperFuncs.login(req.body.username, req.body.password, req, res);
    if (!loggedin) {
        return res.status(500).render('error.pug', { error_message: 'Internal server error', err_code: 500 });
    }

    res.redirect('/me');
});
app.post('/modifyuser', checkLoggedIn, async (req, res) => {
    const actualUsername = req.body.username;
    const currentUsername = req.user.username;

    // check if username exists
    if (!await helperFuncs.checkUser(actualUsername)) {
        return res.status(400).render('error.pug', { error_message: 'User not found', err_code: 400 });

    }
    if (!req.body.new_password) {
        return res.status(400).render('error.pug', { error_message: 'New password is required to modify user information', err_code: 400, username: currentUsername });

    }

    // TODO: allow modifying other user info (email, display name, etc.)
    // only allow modifying own password
    if (currentUsername !== actualUsername) { // admin can't do this
        return res.status(403).render('error.pug', { error_message: 'You do not have permission to modify this user', err_code: 403, username: currentUsername });
    }

    // hash new password and update user info
    const newPasswordHash = await helperFuncs.hashPassword(req.body.new_password);
    let result;
    try {
        result = await databaseFuncs.modifyUserPassword(req.user.id, newPasswordHash);
    } catch (err) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }

    if (!result) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }

    console.debug('User', actualUsername, 'was modified successfully');

    res.redirect('/me');
});
app.post('/deletepost/:postId', checkAdmin, async (req, res) => {
    const postId = req.params.postId;
    const currentUsername = req.user.username;

    if (!postId) {
        return res.status(400).render('error.pug', { error_message: 'Post ID is required to create a comment', err_code: 400, username: currentUsername });
    }

    try {
        const post = await databaseFuncs.getPost(postId);
        if (!post) {
            // post not found
            return res.status(404).render('error.pug', {
                error_message: 'Post not found',
                err_code: 404,
                username: currentUsername
            });
        }
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username: currentUsername });
    }

    // delete post (and associated comments)
    let result;
    try {
        result = await databaseFuncs.deletePost(postId);
    } catch (err) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }

    if (!result) {
        return res.status(500).render('error.pug', {error500, username: currentUsername});
    }

    console.debug('Post', postId, 'deleted successfully by user', currentUsername);

    // redirect to home page after deletion
    res.redirect('/');
});
app.post('/deletecomment/:commentId', checkLoggedIn, async (req, res) => {
    const commentId = req.params.commentId;
    let postId;
    const currentUsername = req.user.username;
    let commentAuthor;
    const isAdmin = req.user.isAdmin;

    if (!commentId) {
        return res.status(400).render('error.pug', { error_message: 'Post ID is required to create a comment', err_code: 400 });
    }

    try {
        const comment = await databaseFuncs.getComment(commentId);
        if (!comment) {
            return res.status(404).render('error.pug', {
                error_message: `Comment ${commentId} not found`,
                err_code: 404,
                username: currentUsername
            });
        }
        commentAuthor = await databaseFuncs.getUserFromComment(commentId);
        postId = comment.post_id;
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username: currentUsername });
    }

    // authorization check
    if (commentAuthor.username !== currentUsername && !isAdmin) {
        console.debug(`Non-admin user ${currentUsername} tried to delete comment ${commentId} owned by ${commentAuthor.username}`);
        return res.status(403).render('error.pug', {
            error_message: 'You do not have permission to modify this comment',
            err_code: 403,
            username: currentUsername
        });
    }

    // delete comment
    try {
        await databaseFuncs.deleteComment(commentId);
    } catch (err) {
        return res.status(500).render('error.pug', {error500, currentUsername});
    }

    console.debug('Comment', commentId, 'deleted successfully by user', currentUsername);

    // redirect back to the post page
    res.redirect(`/posts/${postId}`);
});
app.post('/deleteuser', checkLoggedIn, async (req, res) => {
    const currentUsername = req.user.username;
    const currentUserId = req.user.id;

    // the username specified in the form to be deleted
    const usernameToDelete = req.body.username;

    // validate input
    if (!usernameToDelete) {
        return res.status(400).render('error.pug', {
            error_message: 'Username is required to delete an account',
            err_code: 400,
            username: currentUsername
        });
    }

    // authorization check
    if (currentUsername !== usernameToDelete) {
        console.debug(`User ${currentUsername} tried to delete account for ${usernameToDelete}. Access denied.`);
        return res.status(403).render('error.pug', {
            error_message: 'You do not have permission to delete this user',
            err_code: 403,
            username: currentUsername
        });
    }

    // delete
    try {
        await databaseFuncs.deleteUser(currentUserId);
    } catch (err) {
        return res.status(500).render('error.pug', { error500, username: currentUsername });
    }

    console.debug('User', currentUsername, 'deleted their account successfully');

    // log out
    helperFuncs.clearLoginCookies(res);

    res.redirect('/');
});

// 404 handler
app.use((req, res, next) => {
    res.status(404).render('error.pug', { err_code: 404 });
});

// listen
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});