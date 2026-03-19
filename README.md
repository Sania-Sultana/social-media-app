# Mini Social Media App (Frontend)

A multi-page frontend web app implementing:

- User registration and login (authentication)
- User profiles
- Create posts
- Comment on posts
- Like posts
- Follow/unfollow users

## Tech Stack

- HTML
- CSS
- JavaScript (modular ES modules)

## Folder Structure

```text
social media app/
├─ index.html
├─ pages/
│  ├─ login.html
│  ├─ register.html
│  ├─ feed.html
│  └─ profile.html
├─ assets/
│  ├─ css/
│  │  └─ styles.css
│  └─ js/
│     ├─ config.js
│     ├─ api/
│     │  ├─ endpoints.js
│     │  ├─ http.js
│     │  └─ mockServer.js
│     ├─ services/
│     │  ├─ authService.js
│     │  ├─ userService.js
│     │  └─ postService.js
│     ├─ utils/
│     │  ├─ session.js
│     │  └─ ui.js
│     └─ pages/
│        ├─ common.js
│        ├─ login.js
│        ├─ register.js
│        ├─ feed.js
│        └─ profile.js
└─ .dist/
```

## Run (XAMPP + MySQL)

1. Start **Apache** and **MySQL** from XAMPP.
2. Import `database/socialmedia.sql` into phpMyAdmin (or run it in MySQL CLI).
3. Ensure this project is in: `C:/xampp/htdocs/social media app`.
4. Open in browser: `http://localhost/social%20media%20app/`

The app is configured to use the real PHP/MySQL API at `/social media app/api/*`.

## API Style

Frontend services are mapped to REST endpoints in `assets/js/api/endpoints.js` and accessed through `assets/js/api/http.js`.

Default mode in this project is now the real API (`USE_MOCK_API: false`).

If you want to switch back to local mock mode, edit `assets/js/config.js`:

- `USE_MOCK_API: true`
- `API_BASE_URL: ""`

## Backend Files Added

- `api/index.php` (REST API router + handlers)
- `api/db.php` (PDO connection to `socialmedia`)
- `api/.htaccess` (route rewriting to `index.php`)
- `database/socialmedia.sql` (schema)
