# Los Santos RP forum (core)
Requires Node 22.13+.
    npm install
    npm start          # http://localhost:3000
Register your account, then: `node server.js make-founder YourName`
Smoke test (Linux/macOS): `bash test.sh`

Stack for this core: Express + built-in SQLite (not yet Next.js/Prisma/PostgreSQL).

## Plan
- [x] Partial: register/login, forums, threads, replies, delete, pin/lock, roles, basic admin
- [x] Basic profiles, edit posts, likes, search, members, staff, rules
- [ ] Avatars, cover images, email verification, password reset, remember me
- [ ] Tags, quotes, attachments, rich text, bookmarks, subscriptions
- [ ] Full ACP: role editor, dedicated admin login, 2FA, appearance, pages, navigation, plugins, backups, settings
- [ ] Notifications, reports
- [ ] Security, responsive and performance testing; deployment

## Files
server.js, db.js, lib.js, routes/, views/ (HTML), public/ (CSS, browser JS)
