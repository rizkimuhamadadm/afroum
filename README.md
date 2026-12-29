# aForum

A compact roleplay community forum built with Express and Node.js' built-in SQLite. It includes accounts, forums, threads and replies, profiles, moderation, notifications, reports, email verification/reset, 2FA, uploads, bookmarks, and an admin control panel. The UI is designed to work on desktop and mobile browsers.

## Install and run

Requires Node.js 22.13 or newer.

```sh
npm install
npm start
```

Open `http://127.0.0.1:3000`. Register an account, stop the server with `Ctrl+C`, then make that account the founder:

```sh
node server.js make-founder YourUsername
npm start
```

## Termux (Android)

Install the project in Termux's private home directory. Android shared storage such as `Downloads` does not support the symlinks npm needs.

```sh
pkg update
pkg install nodejs-lts git
cd ~
git clone https://github.com/rizkimuhamadadm/afroum.git aForum
cd ~/aForum
node -v
npm install
npm start
```

Open `http://127.0.0.1:3000` in the phone's browser. To update an existing checkout, stop the server and run `git pull` from `~/aForum`, then run `npm install` and `npm start`.

## Email setup

Copy `.env.example` to `.env` and set the Gmail SMTP fields if the forum should send verification and password-reset email. Use a Google App Password, never your normal Gmail password. Keep `.env` private and revoke any App Password that has been shared.

## Tests

```sh
bash test.sh
```

The smoke test requires Node.js and curl and uses a throwaway database.

## Project files

- `server.js`, `db.js`, `lib.js`: server setup, SQLite schema, shared helpers
- `routes/`: account, forum, moderation, admin, and other feature routes
- `views/`: shared HTML layout and rules
- `public/`: styles and browser-side interactions
