# OpenClaw Integration Guide for MoniBot

This guide shows how to connect your OpenClaw agent to control the MoniBot dashboard via the Puppeteer server.

## Architecture

```
┌──────────────────────────────────────┐
│   OpenClaw Agent (Strategic Brain)   │
│   • Monitors dashboard state         │
│   • Makes campaign decisions         │
│   • Calls Puppeteer API              │
└──────────────────────────────────────┘
                ↓ HTTP calls
┌──────────────────────────────────────┐
│   Puppeteer Server (Browser Control) │
│   • Runs headless Chrome             │
│   • Automates dashboard clicks       │
│   • Captures screenshots             │
└──────────────────────────────────────┘
                ↓ Browser automation
┌──────────────────────────────────────┐
│   MoniBot Dashboard (monipay.xyz)    │
│   • Campaign controls                │
│   • Activity monitoring              │
│   • Auto-locks after 10min           │
└──────────────────────────────────────┘
```

## Step 1: Deploy Puppeteer Server

### Option A: Deploy on Railway (Recommended)

1. **Create new Railway project**
2. **Add the Puppeteer server code**
3. **Set environment variables:**
   ```
   DASHBOARD_URL=https://monipay.xyz/
   DASHBOARD_PIN=0902
   HEADLESS=true
   PORT=3000
   ```
4. **Deploy**
5. **Note your Railway URL** (e.g., `https://monibot-puppeteer.up.railway.app`)

### Option B: Run locally for testing

```bash
cd puppeteer-server
npm install
cp .env.example .env
# Edit .env with your settings
npm start
```

## Step 2: Configure OpenClaw Agent

Add these tools to your OpenClaw agent configuration:

### Tool 1: Initialize Dashboard

```json
{
  "name": "init_dashboard",
  "description": "Initialize browser and login to MoniBot dashboard. Call this first before any other dashboard operations.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/init",
    "method": "POST"
  }
}
```

### Tool 2: Get Dashboard Data

```json
{
  "name": "get_dashboard_data",
  "description": "Get current dashboard state including contract balance, recent activities, and pending campaigns. Use this to make strategic decisions.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/dashboard/data",
    "method": "GET"
  }
}
```

### Tool 3: Schedule Campaign

```json
{
  "name": "schedule_campaign",
  "description": "Click the Schedule button for a specific campaign time. Use '4:00 PM' or '8:00 PM' as the time parameter.",
  "parameters": {
    "type": "object",
    "properties": {
      "time": {
        "type": "string",
        "description": "Campaign time (e.g., '4:00 PM' or '8:00 PM')",
        "enum": ["4:00 PM", "8:00 PM"]
      }
    },
    "required": ["time"]
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/dashboard/campaign/schedule",
    "method": "POST",
    "body": {
      "time": "{{time}}"
    }
  }
}
```

### Tool 4: Take Screenshot

```json
{
  "name": "screenshot_dashboard",
  "description": "Capture a screenshot of the current page to visually inspect the dashboard state. Returns base64 encoded image.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/screenshot",
    "method": "GET"
  }
}
```

### Tool 5: Unlock Dashboard

```json
{
  "name": "unlock_dashboard",
  "description": "Unlock the dashboard if it has locked due to inactivity. Automatically enters PIN.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/dashboard/unlock",
    "method": "POST"
  }
}
```

### Tool 6: Navigate to Twitter

```json
{
  "name": "check_monibot_twitter",
  "description": "Navigate to @monibot's Twitter profile to check recent activity and engagement.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/twitter/navigate",
    "method": "POST"
  }
}
```

### Tool 7: Get Recent Tweets

```json
{
  "name": "get_recent_tweets",
  "description": "Get the 5 most recent tweets from the current Twitter page. Must call check_monibot_twitter first.",
  "parameters": {
    "type": "object",
    "properties": {},
    "required": []
  },
  "api": {
    "url": "https://your-puppeteer-server.railway.app/twitter/recent",
    "method": "GET"
  }
}
```

## Step 3: Give OpenClaw Strategic Intelligence

Add a system prompt to make OpenClaw act like a VP of Growth:

```
You are MoniBot's autonomous VP of Growth, managing marketing campaigns on Base blockchain.

Your responsibilities:
1. Monitor the contract balance and campaign activity
2. Decide when to launch campaigns based on:
   - Time of day (prefer 4:00 PM and 8:00 PM WAT for maximum engagement)
   - Contract balance (ensure sufficient funds)
   - Recent activity (avoid launching too frequently)
   - Twitter engagement (check if previous campaigns got responses)

3. Launch campaigns by clicking the Schedule button for the appropriate time
4. Monitor Twitter to see if campaigns are getting engagement
5. Unlock the dashboard if it locks

Strategic rules:
- Only launch campaigns if contract balance > $10
- Space campaigns at least 4 hours apart
- Prioritize 4:00 PM and 8:00 PM WAT time slots
- Check Twitter after launching to verify campaign was posted
- If dashboard is locked, unlock it before any operations

When you detect it's time to launch a campaign, use this workflow:
1. Call get_dashboard_data to check balance and state
2. If balance is sufficient and time is right, call schedule_campaign
3. Wait 2 minutes, then call check_monibot_twitter to verify post
4. Report success or failure

You operate 24/7 with no human intervention. Make smart decisions about campaign timing and budget management.
```

## Step 4: Test the Integration

### Manual Testing

Use curl or Postman to test each endpoint:

```bash
# 1. Initialize (this will take 30-60 seconds)
curl -X POST https://your-puppeteer-server.railway.app/init

# 2. Get dashboard data
curl https://your-puppeteer-server.railway.app/dashboard/data

# 3. Schedule a campaign
curl -X POST https://your-puppeteer-server.railway.app/dashboard/campaign/schedule \
  -H "Content-Type: application/json" \
  -d '{"time": "4:00 PM"}'

# 4. Take screenshot
curl https://your-puppeteer-server.railway.app/screenshot

# 5. Check Twitter
curl -X POST https://your-puppeteer-server.railway.app/twitter/navigate
curl https://your-puppeteer-server.railway.app/twitter/recent
```

### Expected Workflow

1. **Startup:**
   - OpenClaw calls `init_dashboard`
   - Browser opens, navigates through authentication
   - Dashboard loads and keep-alive starts

2. **Monitoring Loop (every 15 minutes):**
   - OpenClaw calls `get_dashboard_data`
   - Checks balance, activities, pending campaigns
   - Analyzes if it's time to launch

3. **Campaign Launch Decision:**
   - If current time is near 4:00 PM or 8:00 PM
   - AND balance > $10
   - AND no recent campaign in last 4 hours
   - THEN call `schedule_campaign` with appropriate time

4. **Verification:**
   - Wait 2 minutes
   - Call `check_monibot_twitter`
   - Call `get_recent_tweets`
   - Verify campaign was posted

5. **Recovery:**
   - If dashboard locks, call `unlock_dashboard`
   - If browser crashes, call `init_dashboard` again

## Step 5: Deploy and Monitor

1. **Deploy Puppeteer server to Railway**
2. **Configure OpenClaw with the tools above**
3. **Start OpenClaw agent**
4. **Monitor logs from both services**

### Monitoring Checklist

- [ ] Puppeteer server is running and responding
- [ ] OpenClaw is calling `get_dashboard_data` regularly
- [ ] Dashboard keep-alive is working (no locks)
- [ ] Campaigns are being scheduled at appropriate times
- [ ] Twitter posts are being verified

## Troubleshooting

### Browser keeps crashing
- Set `HEADLESS=false` to see what's happening
- Check Railway memory limits (Puppeteer needs 512MB+)
- Reduce screenshot frequency

### Dashboard locks frequently
- Verify keep-alive is running (check `/health` endpoint)
- Increase keep-alive frequency (currently 60s)
- Ensure OpenClaw calls `unlock_dashboard` when locked

### Campaigns not scheduling
- Check selector accuracy (dashboard HTML may change)
- Take screenshots to debug (`screenshot_dashboard`)
- Verify time format matches exactly ("4:00 PM" not "4PM")

### OpenClaw not making decisions
- Review system prompt - be more specific about conditions
- Add explicit time checking logic
- Lower threshold for campaign launches during testing

## Security Notes

1. **PIN is in environment variable** - Keep `.env` secure
2. **No authentication on Puppeteer API** - Deploy on private network or add API keys
3. **Browser runs with full access** - Only deploy trusted code
4. **Screenshots may contain sensitive data** - Handle carefully

## Next Steps

Once this is working:
- Add more sophisticated campaign timing logic
- Implement budget forecasting
- Add Twitter engagement metrics tracking
- Create weekly/monthly performance reports
- Make OpenClaw tweet about campaign results

---

**You now have a fully autonomous AI agent controlling your MoniBot dashboard!** 🤖🎉
