# Quick Start Guide

## 5-Minute Setup

### Step 1: Install Dependencies
```bash
cd /Users/ankitalokhande/Desktop/aimodescrapper
npm install
```

### Step 2: Configure Environment
```bash
# Copy example to actual config
cp .env.example .env
```

Edit `.env` if needed (otherwise defaults work):
- `INPUT_CSV_PATH` - your input colleges CSV
- `MONGODB_URI` - optional, leave blank if no MongoDB

### Step 3: Prepare Input CSV
Your `college name - Sheet1.csv` should have:
```
college_name
IIT Bombay
VJTI Mumbai
PCCOE Pune
...
```

### Step 4: Preview Prompts
```bash
npm run preview-prompts
```
This shows you exactly what will be asked to AI Mode (no execution).

### Step 5: Start Scraping
```bash
npm start
```

**What happens:**
1. System checks internet & CSV
2. Browser launches
3. **If first time:** You log into Google
   - Just click your account
   - Press ENTER when done
   - (Only needed once!)
4. Scraping starts automatically

---

## What to Expect

### Real-time Progress
```bash
# In another terminal, watch logs
tail -f logs/scraper.log
```

You'll see:
```
[10:30:15] INFO Processing college 1: IIT Bombay
[10:30:20] DEBUG Stage 1: Getting basic info for IIT Bombay
[10:31:45] DEBUG Stage 2: Getting principal info for IIT Bombay
[10:33:10] DEBUG Stage 3: Getting placement info for IIT Bombay
[10:34:35] DEBUG Stage 4: Getting admission info for IIT Bombay
[10:34:45] INFO Completed: IIT Bombay | confidence: 88
```

### Timeline Per College
- 60-90 seconds per college typically
- Stage 1 (basic): 20-25 seconds
- Stage 2 (principal): 20-25 seconds  
- Stage 3 (placement): 25-35 seconds (hardest)
- Stage 4 (admission): 15-20 seconds

### Output Files Created

After each college:
- ✅ **output/final_colleges.csv** - gets new row
- ✅ **progress/checkpoint.json** - updated
- ✅ **MongoDB** - if configured

Check progress anytime:
```bash
# How many saved?
wc -l output/final_colleges.csv

# Latest entries
tail -5 output/final_colleges.csv

# Checkpoint (last completed)
cat progress/checkpoint.json
```

---

## Leaving Laptop Running Overnight

### Before you leave:
1. ✅ Ensure laptop **won't sleep**
   - macOS: System Preferences → Energy Saver → Set to Never
   - Or: Keep plugged in
2. ✅ Ensure **WiFi won't disconnect**
   - Disable WiFi sleep if possible
3. ✅ Monitor script started properly
   - Check first 5 colleges completed in logs

### It will handle itself:
- ✅ Internet drops → Pause & resume
- ✅ Browser gets slow → Auto-restart every 100
- ✅ AI gives bad answer → Auto-retry
- ✅ CAPTCHA appears → Pause until you solve
- ✅ Crash at college #4321 → Resume from #4322 (not #1)

### Come back:
```bash
# Check results
tail -20 logs/scraper.log

# Count completed
wc -l output/final_colleges.csv

# View sample results
head -3 output/final_colleges.csv

# If MongoDB: Check averageconfidence
# (in MongoDB compass or CLI)
```

---

## Handling Interruptions

### If you need to stop:
```
Ctrl+C
```

System will:
- Close browser cleanly
- Finalize last college
- Update checkpoint

### Resume next time:
```bash
npm start
```

System will:
- Check checkpoint
- Skip already-done colleges
- **Start from next one** (not beginning!)

---

## Troubleshooting

### "No input field found in Google AI Mode"
**Problem:** Selectors need tuning
**Fix:**
1. Open browser manually: `HEADLESS=false` in `.env`
2. Note what the input field looks like
3. Update selectors in `src/ai/aiModeController.js`

### "Chrome crashed"
**Normal!** Auto-restarted. Check logs for details.

### "Response timeout"
**Normal!** College marked as "needs_retry". Check logs.

### "All responses are garbage"
**Prompt issue.** Update in `src/prompts/promptManager.js` and restart.

### "I forgot to login!"
**No problem.** At startup, browser will wait for your login. Press ENTER when done.

### "MongoDB connection failed"
**OK if optional.** Just remove `MONGODB_URI` from `.env` or leave blank.

---

## Checking Results

### Quick Stats
```bash
# Total scraped
grep "^[^,]*,[^,]*," output/final_colleges.csv | wc -l

# Failed
wc -l output/failed_colleges.csv

# Incomplete
wc -l output/missing_data_colleges.csv
```

### Sample Data
```bash
# First 3 rows
head -3 output/final_colleges.csv

# Last 10 rows (most recent)
tail -10 output/final_colleges.csv

# Colleges with high confidence (>90%)
awk -F, '$16 > 90 {print $1, $16}' output/final_colleges.csv | head
```

### Analyze Failures
```bash
# Why did they fail?
cat output/failed_colleges.csv | head -5
```

---

## Next Steps After Scraping

### Import to MongoDB
If you set `MONGODB_URI` in `.env`:
```javascript
// Already saved! Query in MongoDB compass or:
db.colleges.find({ state: "Maharashtra" })
db.colleges.find({ confidence_score: { $gt: 80 } })
```

### Use with Your Job Portal
```javascript
// Filter high-confidence only
const colleges = db.colleges.find({ 
  confidence_score: { $gte: 75 } 
});

// Build email list
colleges.map(c => c.principal_email)
```

### Re-scrape for Updates
```bash
# Delete old checkpoint
rm progress/checkpoint.json

# Run again - will process all colleges fresh
npm start
```

---

## Configuration Reference

### Essential Settings
| Setting | Default | What it does |
|---------|---------|-------------|
| INPUT_CSV_PATH | `./college name - Sheet1.csv` | Your input file |
| OUTPUT_CSV_PATH | `./output/final_colleges.csv` | Where results go |
| HEADLESS | false | Show browser? |
| LOGIN_PAUSE_ON_START | true | Wait for login? |

### AI Timing Settings
| Setting | Default | What it does |
|---------|---------|-------------|
| REQUEST_DELAY_MS | 2500 | Wait between prompts (2.5 sec looks human) |
| RESPONSE_TIMEOUT_MS | 90000 | Give up after 90 seconds |
| RESPONSE_STABLE_MS | 6000 | Consider done if no change for 6 sec |
| RETRY_COUNT | 3 | Retry failed college 3 times |

### Lower the delays for speed (risky):
```env
REQUEST_DELAY_MS=1000        # 1 sec instead of 2.5 - may trigger CAPTCHA
RESPONSE_STABLE_MS=3000      # 3 sec instead of 6 - may grab incomplete
```

### Increase for stability:
```env
REQUEST_DELAY_MS=5000        # 5 sec - very human-like
RESPONSE_TIMEOUT_MS=120000   # 2 minutes - very patient
```

---

## Common Mistakes to Avoid

❌ **Don't:**
- Run with `HEADLESS=true` first time (can't see login prompt)
- Change CSV while scraping (confuses queue)
- Set browser restart threshold too high (RAM issues)
- Leave laptop to sleep mid-run (pauses scraping)

✅ **Do:**
- Start with `HEADLESS=false` to verify
- Keep consistent college names
- Check logs regularly for errors
- Monitor first 10 colleges to verify data quality

---

## Getting Help

### Check logs first:
```bash
tail -100 logs/scraper.log | grep -i error
```

### Test specific college:
1. Edit `src/scraper/scraper.js` 
2. Add: `if (college.name !== "VJTI Mumbai") return;`
3. Run `npm start`

### Monitor browser:
```env
HEADLESS=false
```
Lets you watch scraping happen in real-time.

---

## Performance Optimization

### To run faster (less human-like = more CAPTCHA risk):
```env
REQUEST_DELAY_MS=1000
RESPONSE_STABLE_MS=3000
```

### To run safer (more human-like = slower):
```env
REQUEST_DELAY_MS=4000
RESPONSE_STABLE_MS=8000
```

### Mixed approach (recommended):
```env
REQUEST_DELAY_MS=2500      # Balanced
RESPONSE_STABLE_MS=5000    # Give AI time
RESPONSE_TIMEOUT_MS=100000 # Patient
```

---

## Example Overnight Run

**Start at 10:00 PM:**
```bash
npm start
# Logs in (you press Enter)
# Processing starts
# [10:05] College 1 done
# [10:07] College 2 done
# ...
```

**Wake up at 8:00 AM:**
```bash
# ~300-500 colleges completed
tail -5 logs/scraper.log  # See what was done last

# Check results
wc -l output/final_colleges.csv  # Count

# View sample
head -3 output/final_colleges.csv
```

**If you want to continue:**
```bash
npm start
# Starts from where it left off!
```

---

That's it! You're ready. Run `npm start` and let it work! 🚀
