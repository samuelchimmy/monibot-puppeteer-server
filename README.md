# MoniBot Puppeteer Server

Browser automation server that allows OpenClaw AI agent to control the MoniBot dashboard remotely.

## What This Does

This server runs a headless Chrome browser that:
- ✅ Logs into MoniPay dashboard automatically
- ✅ Navigates through authentication (PIN: 0902)
- ✅ Clicks campaign Schedule buttons on command
- ✅ Monitors dashboard state (balance, activities)
- ✅ Prevents timeout by auto-clicking every minute
- ✅ Takes screenshots for AI vision
- ✅ Checks @monibot Twitter activity

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Copy env file
cp .env.example .env

# Start server
npm start
```

Server will be available at `http://localhost:3000`

### Railway Deployment

1. Create new Railway project
2. Connect this repository
3. Set environment variables:
   ```
   DASHBOARD_URL=https://monipay.xyz/
   DASHBOARD_PIN=0902
   HEADLESS=true
   ```
4. Deploy

Railway will automatically detect this as a Node.js project.

## API Reference

### POST /init
Initialize browser and login to dashboard.

**Response:**
```json
{
  "success": true,
  "message": "Browser initialized and dashboard loaded",
  "keepAlive": "active"
}
```

### GET /dashboard/data
Get current dashboard state.

**Response:**
```json
{
  "success": true,
  "data": {
    "contractBalance": 45.00,
    "activities": [
      { "info": "@jade P2P $0.95", "time": "about 6 hours ago" }
    ],
    "pendingCampaigns": 2,
    "isLocked": false,
    "timestamp": "2024-02-08T12:00:00Z"
  }
}
```

### POST /dashboard/campaign/schedule
Click Schedule button for a campaign.

**Request:**
```json
{
  "time": "4:00 PM"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Campaign scheduled for 4:00 PM",
  "timestamp": "2024-02-08T16:00:00Z"
}
```

### GET /screenshot
Capture current page as base64 image.

**Response:**
```json
{
  "success": true,
  "screenshot": "iVBORw0KGgoAAAANSUhEUgA...",
  "timestamp": "2024-02-08T12:00:00Z"
}
```

### POST /dashboard/unlock
Unlock dashboard if locked.

**Response:**
```json
{
  "success": true,
  "message": "Dashboard unlocked"
}
```

### POST /dashboard/refresh
Refresh the dashboard.

**Response:**
```json
{
  "success": true,
  "message": "Dashboard refreshed"
}
```

### POST /twitter/navigate
Navigate to @monibot Twitter profile.

**Response:**
```json
{
  "success": true,
  "message": "Navigated to @monibot Twitter"
}
```

### GET /twitter/recent
Get recent tweets from current Twitter page.

**Response:**
```json
{
  "success": true,
  "tweets": [
    {
      "text": "🎁 Campaign time! First 5 to reply with your monitag get $1...",
      "time": "2024-02-08T16:00:00Z",
      "metrics": ["5", "10", "2"]
    }
  ]
}
```

### GET /health
Check server and browser status.

**Response:**
```json
{
  "status": "ok",
  "browser": "running",
  "dashboard": "loaded",
  "keepAlive": "active"
}
```

### POST /close
Close browser gracefully.

**Response:**
```json
{
  "success": true,
  "message": "Browser closed"
}
```

## How It Works

### Authentication Flow

1. **Homepage** → Enter PIN (0902)
2. **Settings** → Click settings icon → Enter PIN again
3. **MoniBot AI** → Scroll to section → Click
4. **Wallet Auth** → Enter PIN one more time
5. **Dashboard** → Fully loaded and authenticated

### Keep-Alive Mechanism

The server clicks an empty area every 60 seconds to prevent the 10-minute timeout. This keeps the dashboard unlocked and ready for commands.

### Campaign Scheduling

When OpenClaw calls `/dashboard/campaign/schedule` with a time like "4:00 PM":
1. Server finds the UI element containing "4:00 PM"
2. Locates the Schedule button near it
3. Clicks the button
4. Campaign is queued for posting

## Debugging

### See the browser in action

Set `HEADLESS=false` in `.env`:

```bash
HEADLESS=false
npm start
```

A Chrome window will open and you can watch the automation.

### Check if dashboard is loaded

```bash
curl http://localhost:3000/health
```

### View current state

```bash
curl http://localhost:3000/screenshot | jq -r '.screenshot' | base64 -d > screenshot.png
open screenshot.png
```

## Architecture

```
Express Server (Port 3000)
    ↓
Puppeteer Browser (Headless Chrome)
    ↓
MoniPay Dashboard (monipay.xyz)
```

The server maintains a single browser instance with keep-alive, allowing OpenClaw to send commands anytime.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | Server port |
| DASHBOARD_URL | https://monipay.xyz/ | MoniPay dashboard URL |
| DASHBOARD_PIN | 0902 | Authentication PIN |
| HEADLESS | true | Run browser in headless mode |

## Requirements

- Node.js 18+
- 512MB+ RAM (for Puppeteer)
- Chromium dependencies (installed automatically)

## Integration with OpenClaw

See [OPENCLAW_INTEGRATION.md](./OPENCLAW_INTEGRATION.md) for complete setup guide.

## Troubleshooting

### "Browser not initialized" error
Call `/init` first to start the browser and login.

### "Could not find Schedule button" error
The time format must match exactly. Use "4:00 PM" not "4PM" or "16:00".

### Dashboard keeps locking
Check `/health` - keepAlive should be "active". If not, restart with `/init`.

### Puppeteer installation fails
Railway automatically installs Chromium. Locally, you may need:

```bash
# On Ubuntu/Debian
sudo apt-get install -y chromium-browser

# On macOS
brew install chromium
```

## License

MIT

## Support

For issues, contact the MoniPay team or check the main MoniBot repository.
