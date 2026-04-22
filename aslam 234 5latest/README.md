# KFAHAD Academy — Netlify Deployment

## Files in this package
```
kfahad-academy/
├── index.html                    ← Main HTML page
├── styles.css                    ← All styles
├── app.js                        ← All app logic
├── netlify.toml                  ← Netlify config
└── netlify/
    └── functions/
        └── chat.js               ← AI bot serverless function
```

## Deploy in 3 steps

### Step 1 — Drop to Netlify
Go to **https://netlify.com/drop** and drag this entire folder onto the page.
Your site goes live in seconds at a URL like `https://random-name.netlify.app`

### Step 2 — Add your Anthropic API key (required for AI bot)
1. Go to your Netlify site dashboard
2. Click **Site configuration** → **Environment variables**
3. Click **Add a variable**
4. Key: `ANTHROPIC_API_KEY`
5. Value: your key from https://console.anthropic.com/
6. Click **Save**, then **Deploy site** to restart

### Step 3 — Done!
Your KFAHAD Academy is live with:
- ✅ AI Tutor connected to Claude with internet/web search
- ✅ Real Mobile Money payments via Xyle API
- ✅ Full course management for admin
- ✅ Dark/light mode
- ✅ Mobile responsive

## Get your Anthropic API key
1. Go to https://console.anthropic.com/
2. Sign up / log in
3. Click **API Keys** → **Create Key**
4. Copy the key and paste it as the `ANTHROPIC_API_KEY` environment variable in Netlify

## Demo login credentials
- **Admin:** admin@kfahad.com / admin123
- **Student:** student@test.com / test123
