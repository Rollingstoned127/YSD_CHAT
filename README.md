# YSD Chat — Deploy Instructions

## What's in this project
- server.js       → Node.js WebSocket server (handles accounts + messages)
- public/index.html → Full chat frontend
- package.json    → Dependencies (just "ws")
- data.json       → Created automatically when first user registers (do NOT commit)

---

## HOW TO DEPLOY FREE ON RAILWAY (takes ~10 minutes)

### Step 1 — Create a free GitHub account (if you don't have one)
Go to https://github.com and sign up. It's free.

### Step 2 — Upload this project to GitHub
1. Go to https://github.com/new
2. Name it: ysd-chat
3. Set it to Private
4. Click "Create repository"
5. On the next page, click "uploading an existing file"
6. Upload ALL the files from this folder:
   - server.js
   - package.json
   - .gitignore
   - public/index.html  ← make sure to keep the "public" folder structure
7. Click "Commit changes"

### Step 3 — Deploy on Railway
1. Go to https://railway.app
2. Click "Start a New Project"
3. Sign in with your GitHub account
4. Click "Deploy from GitHub repo"
5. Select your "ysd-chat" repo
6. Railway will auto-detect it's a Node.js app and deploy it
7. Click on your project → Settings → Networking → click "Generate Domain"
8. Railway gives you a free URL like: https://ysd-chat-production.up.railway.app

### Step 4 — Open it on any device
Share that URL with your crew. Anyone can:
- Open it on their phone or computer
- Create an account (username + password)
- Message any other logged-in user in real time

---

## NOTES
- Free Railway tier gives you 500 hours/month (enough for testing and daily use)
- Messages are saved in data.json on the server (persistent)
- Passwords are hashed (SHA-256) — not stored as plain text
- If you want it running 24/7 permanently, upgrade Railway ($5/mo) or move to a VPS

---

## RUNNING LOCALLY (to test before deploying)
```
npm install
node server.js
```
Then open http://localhost:3000 in your browser.
Open two different browser windows and create two accounts — they'll message each other live.
