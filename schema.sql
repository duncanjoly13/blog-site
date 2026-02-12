CREATE TABLE Posts (
    post_id SERIAL,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    user_id BIGINT UNSIGNED,
    deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id),
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);

CREATE TABLE Users (
    user_id SERIAL,
    username VARCHAR(32) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id)
);

CREATE TABLE Comments (
    comment_id SERIAL,
    post_id BIGINT UNSIGNED,
    user_id BIGINT UNSIGNED,
    content TEXT NOT NULL,
    deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (comment_id),
    FOREIGN KEY (post_id) REFERENCES Posts(post_id),
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);

CREATE TABLE UserHistory (
    action_id SERIAL,
    action VARCHAR(50) NOT NULL,
    user_id BIGINT UNSIGNED,
    action_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (action_id),
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);

CREATE TABLE PostHistory (
    action_id SERIAL,
    action VARCHAR(50) NOT NULL,
    post_id BIGINT UNSIGNED,
    action_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (action_id),
    FOREIGN KEY (post_id) REFERENCES Posts(post_id)
);

CREATE TABLE CommentHistory (
    action_id SERIAL,
    action VARCHAR(50) NOT NULL,
    comment_id BIGINT UNSIGNED,
    action_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (action_id),
    FOREIGN KEY (comment_id) REFERENCES Comments(comment_id)
);