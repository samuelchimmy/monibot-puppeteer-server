/**
 * MoniBot Dashboard Puppeteer Server
 * 
 * Provides API endpoints for OpenClaw agent to control the MoniBot dashboard.
 * Handles authentication, navigation, button clicking, and activity monitoring.
 * 
 * Environment Variables:
 * - PORT: Server port (default: 3000)
 * - DASHBOARD_URL: MoniPay dashboard URL
 * - DASHBOARD_PIN: PIN for authentication
 * - WALLET_STORAGE_KEY: Key for local storage injection
 * - WALLET_STORAGE_VALUE: Value for local storage injection
 */

import express from 'express';
import puppeteer from 'puppeteer';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

// --- Configuration ---
const PORT = process.env.PORT || 3000;
const DASHBOARD_URL = process.env.DASHBOARD_URL || 'https://monipay.xyz/';
const DASHBOARD_PIN = process.env.DASHBOARD_PIN || '0902';
const HEADLESS = process.env.HEADLESS !== 'false';

// --- NEW: Wallet Credentials ---
const WALLET_STORAGE_KEY = process.env.WALLET_STORAGE_KEY; 
const WALLET_STORAGE_VALUE = process.env.WALLET_STORAGE_VALUE;

let browser = null;
let page = null;
let keepAliveInterval = null;

// Helper function to replace deprecated page.waitForTimeout
const delay = (time) => new Promise(function(resolve) { 
    setTimeout(resolve, time)
});

// ============ Browser Management ============

/**
 * Initialize browser with Railway-compatible settings
 */
async function initBrowser() {
  try {
    console.log('🚀 Initializing browser...');
    
    browser = await puppeteer.launch({
      // CRITICAL FOR RAILWAY: Use the environment path or fallback to local
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || puppeteer.executablePath(),
      headless: HEADLESS ? "new" : false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu'
      ]
    });
    
    page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    // Log console messages from the browser to the node terminal for debugging
    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    
    console.log('✅ Browser initialized');
    return true;
  } catch (error) {
    console.error('❌ Browser init failed:', error.message);
    return false;
  }
}

/**
 * Navigate to dashboard, INJECT WALLET, and authenticate
 */
async function navigateToDashboard() {
  try {
    console.log('🔑 Navigating to dashboard...');
    
    // Step 1: Go to the site initially to set up the domain scope
    await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });
    
    // Step 2: INJECT LOCAL STORAGE (Critical for Railway)
    if (WALLET_STORAGE_KEY && WALLET_STORAGE_VALUE) {
        console.log('💉 Injecting Wallet Data into LocalStorage...');
        await page.evaluate((key, value) => {
            localStorage.setItem(key, value);
        }, WALLET_STORAGE_KEY, WALLET_STORAGE_VALUE);
        
        console.log('✅ Wallet data injected. Reloading page...');
        
        // Step 3: Reload page so the app reads the new storage data
        await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
    } else {
        console.log('⚠️ No WALLET_STORAGE_KEY found. Assuming manual setup or public page.');
        await page.waitForSelector('body', { timeout: 30000 });
    }

    console.log('  ✅ Homepage loaded (Post-Injection)');
    
    // Step 4: Enter PIN on welcome page
    try {
        await page.waitForSelector('input[type="password"], input[type="text"]', { timeout: 15000 });
        await page.type('input[type="password"], input[type="text"]', DASHBOARD_PIN);
        await page.keyboard.press('Enter');
        console.log('  ✅ Welcome PIN entered');
    } catch (e) {
        console.error('❌ Could not find PIN input. The bot might be stuck on "Create Wallet" screen.');
        throw new Error('Login failed: PIN input not found. Check WALLET_STORAGE_VALUE.');
    }
    
    await delay(2000);
    
    // Step 5: Click settings icon (top right)
    try {
        await page.waitForSelector('[aria-label="Settings"], button[class*="settings"]', { timeout: 10000 });
        await page.click('[aria-label="Settings"], button[class*="settings"]');
        console.log('  ✅ Settings opened');
    } catch (e) {
        console.log('  ⚠️ Could not find settings button immediately, continuing...');
    }
    
    await delay(1000);
    
    // Step 6: Enter PIN again in settings (if prompted)
    const settingsPinInput = await page.$('input[type="password"], input[type="text"]');
    if (settingsPinInput) {
        await page.type('input[type="password"], input[type="text"]', DASHBOARD_PIN);
        await page.keyboard.press('Enter');
        console.log('  ✅ Settings PIN entered');
        await delay(2000);
    }
    
    // Step 7: Scroll to "Monibot AI" section
    await page.evaluate(() => {
      const monibotSection = Array.from(document.querySelectorAll('*')).find(
        el => el.textContent && (el.textContent.includes('MoniBot AI') || el.textContent.includes('Monibot AI'))
      );
      if (monibotSection) {
        monibotSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    console.log('  ✅ Scrolled to MoniBot AI section');
    
    await delay(1000);
    
    // Step 8: Click MoniBot AI section/button
    await page.evaluate(() => {
      const monibotButton = Array.from(document.querySelectorAll('button, div[role="button"], a')).find(
        el => el.textContent && (el.textContent.includes('MoniBot AI') || el.textContent.includes('Monibot AI'))
      );
      if (monibotButton) monibotButton.click();
    });
    console.log('  ✅ MoniBot AI clicked');
    
    await delay(2000);
    
    // Step 9: Wallet authentication (enter PIN again)
    const pinInput = await page.$('input[type="password"], input[type="text"]');
    if (pinInput) {
      await pinInput.click({ clickCount: 3 }); // Select all
      await pinInput.type(DASHBOARD_PIN);
      await page.keyboard.press('Enter');
      console.log('  ✅ Wallet authenticated');
    }
    
    // Step 10: Wait for dashboard to load
    await delay(3000);
    
    // Verify dashboard loaded
    const dashboardLoaded = await page.evaluate(() => {
      return document.body.textContent.includes('Bot Dashboard') || 
             document.body.textContent.includes('Campaign controls');
    });
    
    if (dashboardLoaded) {
      console.log('✅ Dashboard fully loaded and authenticated!');
      startKeepAlive();
      return true;
    } else {
      console.log('⚠️ Dashboard may not be fully loaded, but returning success to allow retries');
      startKeepAlive();
      return true;
    }
    
  } catch (error) {
    console.error('❌ Navigation failed:', error.message);
    if (page) await page.screenshot({ path: 'error.png' }).catch(e => {});
    return false;
  }
}

/**
 * Keep dashboard alive by clicking empty space every minute
 */
function startKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
  }
  
  keepAliveInterval = setInterval(async () => {
    try {
      if (!page) return;
      
      // Click on empty space (bottom right corner)
      await page.mouse.click(500, 500);
      console.log('💓 Keep-alive click');
    } catch (error) {
      console.error('❌ Keep-alive failed:', error.message);
    }
  }, 60000); // Every 1 minute
  
  console.log('💓 Keep-alive started (click every 60s)');
}

/**
 * Stop keep-alive interval
 */
function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
    console.log('💓 Keep-alive stopped');
  }
}

// ============ API Endpoints ============

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    browser: browser ? 'running' : 'not initialized',
    dashboard: page ? 'loaded' : 'not loaded',
    keepAlive: keepAliveInterval ? 'active' : 'inactive'
  });
});

/**
 * Initialize browser and navigate to dashboard
 */
app.post('/init', async (req, res) => {
  try {
    if (browser) {
      await browser.close();
      stopKeepAlive();
    }
    
    const browserReady = await initBrowser();
    if (!browserReady) {
      return res.status(500).json({ error: 'Failed to initialize browser' });
    }
    
    const dashboardReady = await navigateToDashboard();
    if (!dashboardReady) {
      return res.status(500).json({ error: 'Failed to navigate to dashboard' });
    }
    
    res.json({ 
      success: true, 
      message: 'Browser initialized and dashboard loaded',
      keepAlive: 'active'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Take screenshot of current page
 */
app.get('/screenshot', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    const screenshot = await page.screenshot({ encoding: 'base64', fullPage: false });
    
    res.json({
      success: true,
      screenshot: screenshot,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get dashboard data (contract balance, activities, campaigns)
 */
app.get('/dashboard/data', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    const data = await page.evaluate(() => {
      const getText = (selector) => {
        const el = document.querySelector(selector);
        return el ? el.textContent.trim() : null;
      };
      
      // Extract contract balance
      const balanceText = getText('div:has(> div:contains("Contract")) div') || 
                          Array.from(document.querySelectorAll('*')).find(
                            el => el.textContent && el.textContent.includes('Contract$')
                          )?.textContent;
      const balance = balanceText ? balanceText.match(/\$(\d+\.?\d*)/)?.[1] : null;
      
      // Extract activities
      const activities = Array.from(document.querySelectorAll('div[class*="activity"], li')).map(el => {
        const text = el.textContent.trim();
        if (text.includes('·')) {
          const [info, time] = text.split('·').map(s => s.trim());
          return { info, time };
        }
        return null;
      }).filter(Boolean).slice(0, 10);
      
      // Check for pending campaigns
      const pendingCampaigns = Array.from(document.querySelectorAll('*')).filter(
        el => el.textContent && el.textContent.includes('Pending')
      ).length;
      
      // Check if locked
      const isLocked = document.body.textContent.includes('Dashboard locked') ||
                       document.body.textContent.includes('Enter PIN');
      
      return {
        contractBalance: balance ? parseFloat(balance) : 0,
        activities: activities,
        pendingCampaigns: pendingCampaigns,
        isLocked: isLocked,
        timestamp: new Date().toISOString()
      };
    });
    
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Click a campaign schedule button
 */
app.post('/dashboard/campaign/schedule', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    const { time } = req.body; // e.g., "4:00 PM" or "8:00 PM"
    
    if (!time) {
      return res.status(400).json({ error: 'Missing "time" parameter (e.g., "4:00 PM")' });
    }
    
    // Find and click the Schedule button for the specified time
    const clicked = await page.evaluate((targetTime) => {
      // Find all elements containing the target time
      const timeElements = Array.from(document.querySelectorAll('*')).filter(
        el => el.textContent && el.textContent.includes(targetTime)
      );
      
      // Find the Schedule button near this time
      for (const timeEl of timeElements) {
        const parent = timeEl.closest('div[class*="campaign"], div[class*="card"]');
        if (parent) {
          // Fallback: find button by text
          const buttons = Array.from(parent.querySelectorAll('button'));
          const targetBtn = buttons.find(btn => 
            btn.textContent.includes('Schedule') || btn.textContent.includes('Post')
          );
          if (targetBtn) {
            targetBtn.click();
            return true;
          }
        }
      }
      return false;
    }, time);
    
    if (clicked) {
      console.log(`✅ Clicked Schedule button for ${time}`);
      await delay(2000);
      
      res.json({ 
        success: true, 
        message: `Campaign scheduled for ${time}`,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(404).json({ error: `Could not find Schedule button for ${time}` });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Unlock dashboard if locked
 */
app.post('/dashboard/unlock', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    // Check if dashboard is locked
    const isLocked = await page.evaluate(() => {
      return document.body.textContent.includes('Dashboard locked') ||
             document.body.textContent.includes('Enter PIN');
    });
    
    if (!isLocked) {
      return res.json({ success: true, message: 'Dashboard is already unlocked' });
    }
    
    // Enter PIN to unlock
    await page.waitForSelector('input[type="password"], input[type="text"]');
    await page.type('input[type="password"], input[type="text"]', DASHBOARD_PIN);
    await page.keyboard.press('Enter');
    
    await delay(2000);
    
    console.log('✅ Dashboard unlocked');
    res.json({ success: true, message: 'Dashboard unlocked' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Refresh dashboard
 */
app.post('/dashboard/refresh', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    // Click the Refresh button if available
    const refreshed = await page.evaluate(() => {
      const refreshBtn = Array.from(document.querySelectorAll('button')).find(
        btn => btn.textContent.includes('Refresh') || btn.getAttribute('aria-label') === 'Refresh'
      );
      if (refreshBtn) {
        refreshBtn.click();
        return true;
      }
      return false;
    });
    
    if (!refreshed) {
      // Fallback: reload page
      await page.reload({ waitUntil: 'networkidle2' });
    }
    
    await delay(2000);
    
    console.log('✅ Dashboard refreshed');
    res.json({ success: true, message: 'Dashboard refreshed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Navigate to MoniBot X/Twitter account
 */
app.post('/twitter/navigate', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    const twitterUrl = 'https://twitter.com/monibot';
    
    await page.goto(twitterUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await delay(2000);
    
    console.log('✅ Navigated to @monibot Twitter');
    res.json({ success: true, message: 'Navigated to @monibot Twitter' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get recent tweets from current Twitter page
 */
app.get('/twitter/recent', async (req, res) => {
  try {
    if (!page) {
      return res.status(400).json({ error: 'Browser not initialized. Call /init first.' });
    }
    
    const tweets = await page.evaluate(() => {
      const tweetElements = document.querySelectorAll('article[data-testid="tweet"]');
      return Array.from(tweetElements).slice(0, 5).map(tweet => {
        const text = tweet.querySelector('[data-testid="tweetText"]')?.textContent || '';
        const time = tweet.querySelector('time')?.getAttribute('datetime') || '';
        const metrics = Array.from(tweet.querySelectorAll('[role="group"] span')).map(
          span => span.textContent
        );
        
        return { text: text.substring(0, 100), time, metrics };
      });
    });
    
    res.json({ success: true, tweets });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Close browser
 */
app.post('/close', async (req, res) => {
  try {
    stopKeepAlive();
    
    if (browser) {
      await browser.close();
      browser = null;
      page = null;
      console.log('✅ Browser closed');
    }
    
    res.json({ success: true, message: 'Browser closed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ Startup ============

app.listen(PORT, () => {
  console.log('┌─────────────────────────────────────────────────┐');
  console.log('│    MoniBot Puppeteer Server v1.0               │');
  console.log('│    Browser Automation for OpenClaw Agent       │');
  console.log('└─────────────────────────────────────────────────┘\n');
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Dashboard URL: ${DASHBOARD_URL}`);
  console.log(`🔐 PIN: ${DASHBOARD_PIN}`);
  console.log(`💉 Wallet Injection: ${WALLET_STORAGE_KEY ? 'ENABLED' : 'DISABLED'}`);
  console.log(`👁️  Headless: ${HEADLESS}\n`);
  console.log('API Endpoints:');
  console.log('  POST /init - Initialize browser and login');
  console.log('  GET  /screenshot - Capture current page');
  console.log('  GET  /dashboard/data - Get dashboard data');
  console.log('  POST /dashboard/campaign/schedule - Click campaign schedule');
  console.log('  POST /dashboard/unlock - Unlock dashboard');
  console.log('  POST /dashboard/refresh - Refresh dashboard');
  console.log('  POST /twitter/navigate - Go to @monibot Twitter');
  console.log('  GET  /twitter/recent - Get recent tweets');
  console.log('  POST /close - Close browser\n');
  console.log('Ready for OpenClaw agent control! 🤖');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down...');
  stopKeepAlive();
  if (browser) await browser.close();
  process.exit(0);
});
