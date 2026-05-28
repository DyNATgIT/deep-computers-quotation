# 🚀 Deploy Deep Computers to Vercel (Step-by-Step)

This walks you through deploying your app from `localhost:3000` to a real internet URL like `https://deep-computers.vercel.app` — completely free.

**Total time:** ~15 minutes
**Cost:** ₹0/month forever (for your usage volume)

---

## 📋 Prerequisites Checklist

Before starting, make sure you have:

- [ ] A working app on `localhost:3000` (✓ you do)
- [ ] Your Supabase keys saved somewhere (`.env.local` has them)
- [ ] Your Gemini API key (`.env.local` has it)
- [ ] A GitHub account ([sign up free](https://github.com/signup) if you don't have one)
- [ ] A Vercel account ([sign up free](https://vercel.com/signup) — use "Continue with GitHub" for fastest setup)

That's it!

---

## STEP 1 — Push Your Code to GitHub (5 minutes)

GitHub stores your code. Vercel reads from GitHub. Every time you `git push`, Vercel auto-redeploys.

### 1a. Open PowerShell in your project folder

```powershell
cd C:\Users\Aayu\deep-computers
```

### 1b. Check if git is installed

```powershell
git --version
```

If you see `git version 2.xx.x`, skip to step 1c.

**If you see "command not found":** Install git from https://git-scm.com/download/win → install with defaults → close and reopen PowerShell.

### 1c. Initialize the git repository

```powershell
git init
git add .
git status
```

You should see a list of files in green. **CRITICAL:** verify `.env.local` is **NOT** in the list. If you see it:

```powershell
# Make sure it's ignored
echo .env.local >> .gitignore
git rm --cached .env.local
git add .gitignore
```

### 1d. Commit your code

```powershell
git config user.email "you@example.com"
git config user.name "Your Name"
git commit -m "Initial commit of Deep Computers"
```

### 1e. Create a GitHub repo

1. Open https://github.com/new in your browser
2. **Repository name:** `deep-computers`
3. **Visibility:** **Private** ⭐ (very important — your code contains business logic)
4. **DO NOT** check "Add a README", "Add .gitignore", or "Add a license" (you already have these)
5. Click **Create repository**

### 1f. Push your code to GitHub

GitHub will show you 3 commands. They look like this — **copy YOUR commands**, not these:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/deep-computers.git
git branch -M main
git push -u origin main
```

A browser window will open asking you to log into GitHub. Allow it.

You should see something like:
```
Writing objects: 100% (XX/XX), done.
Branch 'main' set up to track remote branch 'main' from 'origin'.
```

**Refresh your GitHub repo page** — you should see all your files. ✅

---

## STEP 2 — Deploy to Vercel (5 minutes)

### 2a. Go to https://vercel.com/new

(If you're not logged in, click "Continue with GitHub".)

### 2b. Find your repo

You'll see a list called "Import Git Repository". Find `deep-computers` and click **Import**.

If you don't see it:
- Click **Adjust GitHub App Permissions** at the top
- Grant Vercel access to the `deep-computers` repo
- Come back and refresh

### 2c. Configure your project

Vercel auto-detects it's a Next.js app. The form is pre-filled correctly.

**Don't change anything except Environment Variables** — scroll to that section and click to expand it.

### 2d. Add Environment Variables

You need to add **4 variables** (the same ones in your `.env.local`). For each:

1. Type the **Name** (e.g. `NEXT_PUBLIC_SUPABASE_URL`)
2. Paste the **Value** (open your `.env.local` in Notepad to copy)
3. Leave Environment as **All** (Production, Preview, Development)
4. Click **Add**

Add all 4:

| Name | Where to find the value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your `.env.local` |
| `SUPABASE_SERVICE_ROLE_KEY` | Your `.env.local` |
| `GEMINI_API_KEY` | Your `.env.local` |

### 2e. Click Deploy

Wait ~2 minutes. You'll see:
- Cloning your repo ✓
- Installing dependencies ✓
- Building ✓
- Deploying ✓

Then a celebration screen with confetti and your live URL like:
```
https://deep-computers-yourusername.vercel.app
```

🎉 **You're live!** Click "Continue to Dashboard."

---

## STEP 3 — Update Supabase to Allow Your New URL (2 minutes)

Supabase needs to know about your new Vercel URL so login works there.

1. Open your Supabase dashboard
2. Click **Authentication** in the sidebar
3. Click **URL Configuration**
4. Find **Site URL** → set it to your Vercel URL (e.g. `https://deep-computers-yourusername.vercel.app`)
5. Find **Redirect URLs** → click **Add URL** → enter:
   `https://deep-computers-yourusername.vercel.app/**` (with the `/**` at the end)
6. Click **Save**

---

## STEP 4 — Test Your Live App (1 minute)

1. Open your Vercel URL in a fresh browser tab (or use incognito/private mode for a clean test)
2. You should be redirected to `/login`
3. Sign in with your existing account
4. Try everything: create a quote, AI Suggest, download PDF, WhatsApp share

If anything fails, scroll down to **Troubleshooting** below.

---

## STEP 5 — Custom Domain (Optional, ~10 minutes)

If you want `quotations.deepcomputers.in` instead of the long Vercel URL:

1. **Buy a domain** from Namecheap, GoDaddy, or Cloudflare (~₹800/year)
2. In Vercel: **Project Settings → Domains → Add Domain**
3. Type your domain (e.g. `quotations.deepcomputers.in`)
4. Vercel shows you DNS records to add — copy them
5. Log into your domain registrar's DNS panel and add those records (usually 1-2 CNAMEs)
6. Wait 5-30 minutes for DNS to propagate
7. Vercel auto-issues a free SSL certificate

Update Supabase **Site URL** and **Redirect URLs** to include your custom domain too.

---

## 🔄 Making Updates After Deployment

Once deployed, updates are dead simple:

```powershell
cd C:\Users\Aayu\deep-computers

# Make your changes (edit files, add features)

git add .
git commit -m "Describe what you changed"
git push
```

Vercel auto-detects the push and re-deploys in ~1 minute. You don't have to do anything else.

---

## 🐛 Troubleshooting

### "Build failed" on Vercel
- Click the deployment in Vercel to see the full build log
- Almost always means an environment variable is missing or misspelled
- Fix it in **Settings → Environment Variables** → click **Redeploy** on the failed deployment

### Login works but pages show "Server error 500"
- One of your env vars has a typo or is empty
- Most common: `SUPABASE_SERVICE_ROLE_KEY` (the long one) wasn't copied correctly
- Re-paste it in Vercel → **Redeploy**

### "Authentication failed" or login redirects in a loop
- Supabase doesn't know about your Vercel URL yet
- Re-do **Step 3** — add `https://your-url.vercel.app/**` to Supabase Redirect URLs

### `npm run dev` still works locally but Vercel build fails
- Your local `node_modules` might have packages that aren't in `package.json`
- Run `npm install` locally first to make sure everything is committed
- `git add package.json package-lock.json && git commit -m "lock" && git push`

### AI Suggest works locally but says "Unauthorized" on Vercel
- `GEMINI_API_KEY` wasn't set in Vercel
- Settings → Environment Variables → add it → Redeploy

### Tally Excel upload fails with "Body too large"
- Vercel's free tier has a 4.5 MB request limit
- If your Tally export is bigger, split it into multiple smaller exports
- Or upgrade to Vercel Pro ($20/mo)

---

## 📊 What Free Tier Covers

Your Vercel free tier includes:
- ✅ **100 GB bandwidth/month** (= roughly 50,000 quotations served)
- ✅ **Unlimited deployments**
- ✅ **Unlimited preview URLs** (each `git push` to a branch makes one)
- ✅ **Free SSL certificates**
- ✅ **Free custom domains**
- ✅ **Serverless function executions** — 100,000/day (way more than you need)

For a single computer shop generating 5-50 quotations/day, you'll use **less than 1%** of the free tier. You'll never have to pay.

Supabase free tier (already in use):
- ✅ 500 MB database
- ✅ 1 GB file storage
- ✅ 50,000 monthly active users
- ✅ Daily backups (7-day retention)

Gemini free tier:
- ✅ 500 requests/day on `gemini-2.5-flash`
- ✅ More than enough for 100+ quotations/day

---

## ✅ Post-Deployment Checklist

After deploying, verify these work in production:

- [ ] Login at `/login`
- [ ] Dashboard loads at `/dashboard`
- [ ] Inventory page shows your stock at `/inventory`
- [ ] AI Suggest works at `/quotation` (the slow one — confirms Gemini key works)
- [ ] PDF download works
- [ ] WhatsApp share works (opens WhatsApp Web)
- [ ] Customer autocomplete shows past customers
- [ ] Duplicate quotation works
- [ ] Settings page loads (admin only)
- [ ] User management loads (admin only)
- [ ] Mobile responsive (open the URL on your phone)

---

## 💡 Pro Tips

1. **Bookmark your Vercel URL** on your shop PC and phone
2. **Add it to your home screen** on Android/iPhone (Chrome → ⋮ → "Add to Home screen") — it'll look like a real app
3. **Don't share the URL publicly** — your login still gates access, but no need to invite trouble
4. **Set up Vercel notifications** in Settings → Notifications so you get alerted if a deployment fails
5. **Test in incognito** when you change anything auth-related (avoids cached sessions)

---

🎉 **That's it!** Your AI-powered quotation system is now live on the internet, accessible from anywhere, for free, forever.
