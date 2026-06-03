# 🛡️ Security Playbook — Deep Computers

> Local-only doc (gitignored). Reference whenever you suspect a leak or do
> routine security maintenance.

---

## 🚨 If You Suspect Any Key Is Leaked — DO THIS NOW

### Symptoms that suggest a leak

- Unexpected charges on Gemini / Google Cloud billing
- Supabase usage spike (way more requests than usual)
- Unknown rows appearing in your database
- Vercel build minutes / bandwidth spike
- Random sign-ups in your `profiles` table
- Push notifications going out that you didn't send

### Immediate response (in this order)

#### 1️⃣ Rotate Supabase Service Role Key (biggest risk — full DB access)

```
1. Supabase Dashboard → Project Settings → API
2. Find "service_role" key (the long one marked "secret")
3. Click "Reset service_role key" (button below the key)
4. Confirm — a new key is generated
5. Old key is INSTANTLY invalidated
6. Copy the new key
7. Update in TWO places:
   • Local: .env.local → SUPABASE_SERVICE_ROLE_KEY=new_value
   • Vercel: Project → Settings → Environment Variables → edit → Redeploy
```

⚠️ **Until you redeploy Vercel with the new key, your live app is broken.**
Do steps 6–7 within 5 minutes of clicking Reset.

#### 2️⃣ Rotate Supabase Anon Key (lower risk — public-facing)

```
Same flow as service_role, but click "Reset anon public key"
Update NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local AND Vercel
```

#### 3️⃣ Rotate Gemini API Key

```
1. Go to https://aistudio.google.com/apikey
2. Find your key in the list
3. Click the trash icon to delete it
4. Click "Create API key" → "Create API key in new project" (or existing)
5. Copy the new key
6. Update GEMINI_API_KEY in .env.local AND Vercel
7. Redeploy Vercel
```

#### 4️⃣ Rotate VAPID Keys (push notifications)

⚠️ **Rotating VAPID INVALIDATES ALL EXISTING PUSH SUBSCRIPTIONS.**
Every user must re-enable notifications. Only rotate if truly compromised.

```bash
# In PowerShell
cd C:\Users\Aayu\deep-computers
npx web-push generate-vapid-keys
```

Then:
- Update `NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` in `.env.local` and Vercel
- Truncate the push_subscriptions table:
  ```sql
  -- In Supabase SQL Editor
  delete from push_subscriptions;
  ```
- Re-deploy. All users will see "Enable notifications" again.

#### 5️⃣ Reset User Passwords (if accounts compromised)

```sql
-- In Supabase SQL Editor — force a user to reset password
-- Then they can use "Forgot password" on next login
update auth.users
set encrypted_password = ''
where email = 'compromised@example.com';
```

OR via Supabase Dashboard → Authentication → Users → ⋯ → "Send password recovery"

#### 6️⃣ Check for Unauthorized Access

Run this in Supabase SQL Editor to see recent activity:

```sql
-- Recent auth events
select * from auth.audit_log_entries
order by created_at desc
limit 50;

-- Recent admin actions
select sl.*, p.email
from sync_log sl
join profiles p on p.id = sl.user_id
order by sl.created_at desc
limit 50;

-- All admin users (verify only people YOU added)
select id, email, role, created_at
from profiles
where role = 'admin';

-- Any user accounts you don't recognize?
select email, created_at, last_sign_in_at
from auth.users
order by created_at desc
limit 100;
```

---

## 📋 Routine Security Maintenance

### Monthly (5 minutes)

- [ ] Open Supabase → Reports → check usage isn't unusually high
- [ ] Open Vercel → Analytics → verify bandwidth normal
- [ ] Open Google Cloud → Billing → verify Gemini spend is ₹0 (free tier)
- [ ] Run `select email, role from profiles;` — confirm no unknown admins
- [ ] Update Windows + browser

### Quarterly (15 minutes)

- [ ] Rotate Gemini API key (preventive — keys do leak via logs/screenshots over time)
- [ ] Review GitHub repo collaborators (Settings → Collaborators) — remove anyone who shouldn't have access
- [ ] Check GitHub → Settings → Security log for unusual logins
- [ ] Enable 2FA on GitHub if not already on (Settings → Password and authentication)
- [ ] Enable 2FA on your Google account (for Gemini + Vercel login)

### Yearly (30 minutes)

- [ ] Rotate Supabase service_role key (just to be safe)
- [ ] Audit the `profiles` table — demote anyone who left
- [ ] Review `.env.example` to make sure no actual values slipped in
- [ ] Run `npm audit` and update vulnerable packages
- [ ] Update Next.js + Supabase to latest stable

---

## 🛡️ Hardening Checklist (One-Time Setup)

If you haven't already, do these once:

### GitHub
- [ ] Enable 2FA (Settings → Password and authentication)
- [ ] Use **passkeys** or **authenticator app**, not SMS
- [ ] Review **OAuth apps** with repo access (Settings → Applications)
- [ ] Disable any GitHub Apps you don't recognize

### Vercel
- [ ] Sign in with GitHub (not email/password)
- [ ] Inherits GitHub's 2FA — keep it strong
- [ ] Review team members regularly

### Supabase
- [ ] Enable 2FA on your account
- [ ] In Authentication → Settings → enable "Confirm email" for new signups (prevents spam accounts)
- [ ] Review RLS policies after every schema change

### Google (Gemini)
- [ ] 2FA on your Google account (use authenticator app)
- [ ] Set **API key restrictions**: Google Cloud Console → APIs & Services → Credentials → click your key
  - **Application restrictions** → "HTTP referrers" → add `https://*.vercel.app/*` and your custom domain
  - **API restrictions** → "Restrict key" → select only "Generative Language API"
  - This means even if the key leaks, attackers can't use it from any other site

### Your shop PC
- [ ] Windows Defender enabled + auto-updates on
- [ ] Don't install random Chrome extensions (they can read every page)
- [ ] Don't paste `.env.local` contents into any chat, screenshot, or AI tool

---

## ❌ Things That Are NOT Risks (Don't Worry About These)

| "Sounds scary but isn't" | Why it's fine |
|---|---|
| Code on GitHub | Anyone reading it learns nothing they couldn't learn from your live app |
| GSTIN visible | GSTINs are public records — Google "GSTIN lookup" |
| Your shop address in code | Already on every PDF you send and on Google Maps |
| Customer names in the DB | Protected by RLS — only authenticated admins/salespersons see them |
| `NEXT_PUBLIC_*` env vars | Designed to be public (it's literally in the name) — only the anon key, not the service role |
| Logo file in repo | Logos are meant to be seen |

---

## 🚨 Worst Case Scenarios — What's the Damage?

| If this leaks | Worst case | Mitigation |
|---|---|---|
| **Supabase service_role key** | Attacker reads/writes your DB, deletes everything | Rotate immediately (5 min) + restore from Supabase daily backup |
| **Gemini API key** | Attacker runs up free tier (then gets throttled), no $ damage unless you've added billing | Rotate the key, free tier auto-caps |
| **VAPID private key** | Attacker can send push notifications to your users | Rotate; users will need to re-subscribe |
| **Your GitHub password** | Attacker pushes malicious code to your repo, breaks live site | Reset password, enable 2FA, revoke all sessions |
| **Your Vercel session** | Attacker changes env vars, breaks deploys | Re-deploy from GitHub (truth lives there), reset Vercel password |
| **Your laptop is stolen** | Anyone with your laptop can read `.env.local` and use those keys | Rotate ALL keys ASAP. Use Windows Hello / login password. |
| **Customer data leaked** | Customer names, phones, addresses, quote history | Report to customers, take down site, restore from clean backup |

**Recovery is always possible.** Just rotate keys + restore from Supabase daily backup. Total damage window: ~15 minutes if you act fast.

---

## 📞 Emergency Contacts / Where To Look

| If… | Go to… |
|---|---|
| Database compromised | Supabase Dashboard → Database → Backups (7-day retention free tier) |
| Code repo compromised | GitHub → Settings → Security log + revoke sessions |
| Vercel deploy issue | Vercel → Deployments → roll back to a previous version (1 click) |
| Bills going up | Google Cloud Billing alerts (set up at console.cloud.google.com/billing/alerts) |
| Unsure if compromised | Better safe than sorry — rotate all keys, takes 10 minutes |

---

## 🔐 What I Recommend You DO Right Now (10 minutes)

1. **Enable 2FA on GitHub** if not done — single biggest security improvement
2. **Restrict your Gemini API key** to your Vercel domain (Google Cloud Console)
3. **Test your Supabase daily backups** — Dashboard → Database → Backups → ensure they exist
4. **Save this playbook somewhere safe** (this file + a copy in your Google Drive)

Then you're in the top 5% of small-business app security. Most shops don't do any of this.

---

_Last updated: 2026-05-31. Update if you change auth providers, add OAuth, or expose new APIs._
