# Blogging Site
Duncan Joly \
duncanjoly@protonmail.com

## Usage
Assumes you have MySQL server installed and your `.env` file matches your configuration. Make a copy of `changeme.env`, rename it to `.env`, and update the relevant values.

```bash
npm install
node server.js
```
The site is hosted at `http://localhost:4131`

## Information
* DB Schema: See `schema.sql`
* DB Connection Info: See `data.js`
* Dependencies:
  * `bcrypt`
  * `cookie-parser`
  * `dotenv`
  * `express`
  * `mysql2`
  * `pug`

## GET Routes
* `/`: Home page showing recent blog posts
* `/home`: Same as `/`
* `/posts`: View all blog posts
* `/posts/:id`: View a specific blog post and its comments
* `/createpost`: Create a new blog post (admin only)
* `/me`: View logged-in user's profile and posts
* `/user/:username`: View a specific user's profile and posts
* `/login`: User login page
* `/signup`: User registration page
* `/becomeadmin`: Visit to become admin

## File Structure
* `data.js`: Database connection and query functions
* `helpers.js`: Helper functions for server functionality
* `resources/`: Static files (CSS, JS)
* `schema.sql`: Database schema
* `server.js`: Main server file
* `templates/`: Pug templates

## Features Implemented
* C-grade
  * Collection of blog posts with:
    * Title
    * Content (whitespace/newlines preserved)
    * Author
    * Creation Date
    * Modification Date
    * Unique ID and page
  * Home page displaying recent post previews with links
  * Post CRUD operations
* B-grade
  * Comments with:
    * Content
    * Author
    * Creation Date
    * Modification Date
    * Unique ID
  * Comment section on post pages
  * Comment submission area on post pages (for logged-in users)
    * `fetch` used for live comment submission without page reload
  * All Posts page with pagination (10 posts per page)
* A-grade
  * Account system with:
    * User registration
    * User login/logout (non-admin by default)
    * Password hashing with `bcrypt`
    * Session management with cookies
  * User profiles displaying their posts
  * Escalation to admin status via `/becomeadmin` route
  * Actions based on account type

## User Permissions
  | User Type | Can View All Posts | Can Create Comments | Can Create Posts | Can Edit and Delete Own Posts and Comments | Can Edit and Delete All Posts and Comments |
  |-----------|--------------------|---------------------|------------------|--------------------------------------------|--------------------------------------------|
  | Guest     | Yes                | No                  | No               | N/A                                        | No                                         |
  | User      | Yes                | Yes                 | No               | Yes                                        | No                                         |
  | Admin     | Yes                | Yes                 | Yes              | Yes                                        | Yes                                        |

## Notes
* Comments are only shown on individual post pages
* Post actions are only shown on individual post pages
* SQL injection protection via parameterized queries
* There are a few database functions I wrote but didn't end up using
* Post titles and comments do not respect whitespace
