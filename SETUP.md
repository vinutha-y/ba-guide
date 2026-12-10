# Setting up your study guide website

You get a website with a roadmap, a track sheet, a study timer and progress sync between your phone and laptop. Hosting is free.

**Right now it still shows the original owner's content (AI inference engineering).** That is expected. First get it running, then swap in your business analyst content (see `CONTENT-TO-GATHER.md`).

## Step 1: Install Node.js

- **Windows or Mac:** download the LTS installer from https://nodejs.org and run it.
- **Fedora:** `sudo dnf install -y nodejs npm`
- **Ubuntu:** `sudo apt install -y nodejs npm`

Check it worked by opening a terminal (on Windows: PowerShell) and typing `node -v`. You need version 18 or higher.

## Step 2: Run it on your laptop

Unzip this folder, open a terminal inside it, and run:

    node dev-server.js

Open http://localhost:3005 in your browser. To try sync, use the passphrase `test`. Press Ctrl+C to stop. (Progress synced here is forgotten when you stop the server.)

## Step 3: Put it online

1. Create a free account at https://vercel.com
2. In the same folder, run:

       npm i -g vercel
       vercel
       vercel --prod

   The first `vercel` asks you to log in. Accept the defaults. Choose a project name such as `ba-guide`. The last command prints your website address.

On Mac or Linux, if `npm i -g vercel` says "permission denied", put `sudo` in front of it.

## Step 4: Turn on sync

1. On vercel.com, open your project, then **Storage**, then pick **Upstash Redis** (free plan) and connect it to the project.
2. Invent a long passphrase, at least 20 random characters. Save it somewhere safe and do not share it.
3. In your project, go to **Settings**, then **Environment Variables**, and add `SYNC_KEY` with your passphrase as the value.
4. Run `vercel --prod` again.

## Step 5: Use it on your phone

Open your website address, tap the sync icon in the top bar, enter your passphrase and press **Connect**.

To install it like an app: on Android (Chrome) use the menu, then **Install app**. On iPhone (Safari) use **Share**, then **Add to Home Screen**.

## After changing content

You need Python 3 (https://python.org). Run:

    python3 source/build.py deploy      (Mac or Linux)
    python -X utf8 source/build.py deploy      (Windows)

Then `vercel --prod` to publish.
