# Detailed Implementation Checklist

## ✅ Pre-Deployment Verification

### 1. Dependencies Installed
```bash
npm install
# Should complete without errors
```
- [x] csv-parser
- [x] dotenv
- [x] mongodb (optional)
- [x] playwright

### 2. Environment Configured
```bash
cp .env.example .env
# Verify all paths are correct
```
- [x] INPUT_CSV_PATH points to your CSV
- [x] OUTPUT paths writable
- [x] CHECKPOINT_PATH writable
- [x] LOG_PATH writable

### 3. Directory Structure
```bash
ls -la
```
Should have:
- [x] `src/` folder with all modules
- [x] `input/` or CSV in root
- [x] `output/`, `logs/`, `progress/` (will be created)
- [x] `.env` file
- [x] `package.json`

### 4. Input CSV Valid
```bash
head -5 "college name - Sheet1.csv"
```
Should show:
- [x] First column header is `college_name` (or variant)
- [x] Colleges in subsequent rows
- [x] No empty rows at start

### 5. Test Run (Single College)
```bash
npm run preview-prompts
```
Shows 4 stages of prompting. Verify:
- [x] Prompts are clear and specific
- [x] No typos
- [x] Rules about "null" are present

---

## ✅ First Full Run Checklist

### Before You Start
- [x] Laptop plugged in (won't sleep)
- [x] WiFi connected and stable
- [x] Internet working (`ping google.com`)
- [x] Chrome not running
- [x] No other scrapers running

### Run Command
```bash
npm start
```

### Monitor Startup (First 2 minutes)
```
[LOG] ====== College AI Mode Scraper Starting ======
[LOG] Configuration loaded
[LOG] Initializing browser...
[LOG] Browser initialized
[LOG] Pausing for Google login...
```

### Your Action Required
- [x] Browser opens
- [x] Click Google account or log in
- [x] Verify you're in Google AI Mode
- [x] **Press ENTER in terminal**

### Verify First College (Look for)
```
[LOG] Processing college 1: IIT Bombay
[DEBUG] Stage 1: Getting basic info for IIT Bombay
[DEBUG] Stage 2: Getting principal info for IIT Bombay
[DEBUG] Stage 3: Getting placement info for IIT Bombay
[DEBUG] Stage 4: Getting admission info for IIT Bombay
[INFO] Completed: IIT Bombay | confidence: XX%
```

If you see errors, check logs: `tail logs/scraper.log`

---

## ✅ Module Implementation Verification

### 1. Queue Manager
- [x] Loads CSV without errors
- [x] Counts total colleges
- [x] Skips already-completed (from checkpoint)
- [x] Returns next college on demand

**Test:**
```bash
grep "Queue loaded" logs/scraper.log
grep "remaining:" logs/scraper.log
```

### 2. Browser Manager
- [x] Launches Chrome
- [x] Creates persistent profile
- [x] Maintains login session
- [x] Doesn't crash on startup

**Test:**
```bash
grep "Browser initialized" logs/scraper.log
```

### 3. AI Mode Controller
- [x] Finds input field
- [x] Types prompts
- [x] Detects response completion
- [x] Doesn't scrape partial responses

**Test:**
```bash
grep "Prompt sent" logs/scraper.log
grep "Response stable" logs/scraper.log
```

### 4. Response Extractor
- [x] Removes markdown
- [x] Extracts fields correctly
- [x] Converts "null" properly
- [x] Handles messy responses

**Test:**
```bash
# Check first college's extracted data
grep -A 20 "Completed: IIT Bombay" logs/scraper.log | grep -E "website|principal"
```

### 5. Validator
- [x] Assigns confidence scores (0-100)
- [x] Identifies missing fields
- [x] Flags suspicious data
- [x] Triggers retries when needed

**Test:**
```bash
grep "confidence:" logs/scraper.log | head -3
```

### 6. Storage
- [x] CSV file created and growing
- [x] Rows added after each college
- [x] MongoDB connected (if configured)
- [x] Data persisted

**Test:**
```bash
# Should increase line count
wc -l output/final_colleges.csv

# Should have valid data
head -2 output/final_colleges.csv
```

### 7. Progress Tracker
- [x] Checkpoint file created
- [x] Completed count increasing
- [x] Can resume from checkpoint
- [x] Survives crashes

**Test:**
```bash
# Should show increasing count
cat progress/checkpoint.json | jq '.completed'
```

---

## ✅ Data Quality Checks

### After 5-10 Colleges
Check the CSV:
```bash
tail -5 output/final_colleges.csv
```

Verify for each:
- [x] College name present
- [x] Website starts with http
- [x] Email has @
- [x] Phone is digits
- [x] Confidence score 0-100
- [x] Last_updated is ISO date

### Confidence Score Distribution
```bash
# Show all confidence scores
awk -F, '{print $16}' output/final_colleges.csv | tail -10
```

- [x] Most scores 60-95 (reasonable)
- [x] Not all 0 (would indicate failure)
- [x] Not all 100 (would indicate not validating)

### Missing Fields
```bash
# Check which colleges have null values
grep ",null," output/final_colleges.csv | head -3
```

- [x] Some nulls OK (missing optional fields)
- [x] Not all fields null (would indicate extraction issue)

---

## ✅ Error Recovery Tests

### Test 1: CAPTCHA Handling
Expected: System should pause and wait for you.

If CAPTCHA appears:
- [x] Logs show: `CAPTCHA detected` (or similar)
- [x] Browser waits for you
- [x] You solve it manually
- [x] System continues automatically

### Test 2: Browser Restart
Expected: Every 100 colleges.

Check logs:
```bash
grep "restarting browser\|Browser restarted" logs/scraper.log
```

Should show restart after ~100 colleges.

### Test 3: Crash Recovery
Expected: Can restart and continue.

Simulate:
1. Let it run 3-5 colleges
2. Press Ctrl+C
3. Check checkpoint:
```bash
cat progress/checkpoint.json | jq '.completed'
```
Should show count of completed.

4. Run again:
```bash
npm start
```

Should:
- [x] Start from next college (not college 1)
- [x] Show "Checkpoint loaded"

### Test 4: Bad Response Retry
Expected: Auto-retries when data incomplete.

Check logs:
```bash
grep -i "retrying\|retry" logs/scraper.log
```

Should show some colleges retried.

---

## ✅ Performance Baseline

### First Run Baseline (Should Match)

| Metric | Expected |
|--------|----------|
| Startup time | 30-60 seconds |
| Time per college | 60-120 seconds |
| Colleges per hour | 30-60 |
| Memory usage | 300-500 MB |
| Network usage | ~1-2 MB per college |

### Check Actual Performance
```bash
# Log timestamps to calculate
grep "Processing college" logs/scraper.log | head -20
# Calculate time difference between entries

# Memory (macOS)
ps aux | grep "node\|chrome" | grep -v grep
```

If different from baseline:
- [x] Adjust delays in `.env`
- [x] Check internet speed
- [x] Monitor for background processes

---

## ✅ Overnight Run Pre-Check

### 1 Hour Before You Leave
```bash
npm start
# Let it run for 1 hour (50-100 colleges)
# Watch logs for errors
# Check CSV for data quality
```

### Verify No Errors
```bash
tail -50 logs/scraper.log | grep -i error
# Should show 0 errors
```

### Verify Data Quality
```bash
# Check last 10 rows
tail -11 output/final_colleges.csv | head -10
# All should have data in key fields
```

### Verify Auto-Restart Works
```bash
# Check if browser has restarted
grep "Browser restarted" logs/scraper.log
# If run >100 minutes, should see at least one
```

### Check Progress Recovery
```bash
# If intentionally stopped (Ctrl+C), can it resume?
npm start
# Should show "Checkpoint loaded"
# Should start from correct college number
```

### Before Sleep
```bash
# Ensure no CAPTCHA visible
# Verify laptop won't sleep
# Check WiFi is stable
# Monitor first few lines of logs
tail -f logs/scraper.log
# Wait 5 minutes, should see progress
# Kill tail (Ctrl+C)
```

---

## ✅ Post-Run Analysis

### After Overnight Run
```bash
# Count results
wc -l output/final_colleges.csv
wc -l output/failed_colleges.csv
wc -l output/missing_data_colleges.csv

# Success rate
echo "Success: $(( $(wc -l < output/final_colleges.csv) - 1 )) / 5000"
```

### Quality Analysis
```bash
# Average confidence
awk -F, '{sum+=$16; count++} END {print "Avg confidence: " sum/count "%"}' output/final_colleges.csv

# Completeness
# How many have all key fields?
awk -F, '$7 != "" && $9 != "" {count++} END {print "Has principal: " count}' output/final_colleges.csv

awk -F, '$11 != "" && $12 != "" {count++} END {print "Has placement: " count}' output/final_colleges.csv
```

### Problem Areas
```bash
# Which fields are most often missing?
awk -F, '{for (i=1; i<=NF; i++) if ($i=="") print i}' output/final_colleges.csv | sort | uniq -c
```

---

## ✅ Optimization Steps

### If Accuracy <70%
- [ ] Review prompts (are they clear?)
- [ ] Check response extraction (is parsing correct?)
- [ ] Increase RESPONSE_TIMEOUT_MS to 120000
- [ ] Add more specific field parsing

### If Speed <30 colleges/hour
- [ ] Decrease REQUEST_DELAY_MS to 1500
- [ ] Decrease RESPONSE_STABLE_MS to 3000
- [ ] Check internet speed
- [ ] Monitor CPU/RAM usage

### If Getting CAPTCHA Every Hour
- [ ] Increase delays (add human-like behavior)
- [ ] Use proxy/VPN
- [ ] Spread scraping across days
- [ ] Contact Google for rate limit increase

### If Browser Getting Slow
- [ ] Decrease session limit (restart more often)
- [ ] Close other programs
- [ ] Increase RAM available

---

## ✅ Production Readiness Checklist

Before going "live" with thousands:

- [ ] ✅ 50+ colleges tested and validated
- [ ] ✅ <5% error rate
- [ ] ✅ Checkpoint recovery tested
- [ ] ✅ Overnight run completed successfully
- [ ] ✅ CAPTCHA handling tested
- [ ] ✅ Browser restart tested
- [ ] ✅ CSV data quality verified
- [ ] ✅ MongoDB (if used) verified
- [ ] ✅ Logs are readable
- [ ] ✅ Performance baseline established

Once all ✅:

```bash
npm start
# Leave running for full dataset
# Monitor daily
# Resume from checkpoint each day
```

---

## Deployment Patterns

### Pattern 1: Overnight Runs (Recommended)
```
Mon 10 PM: npm start
Tue 8 AM: Stop (Ctrl+C)
Tue 10 PM: npm start (resumes from checkpoint)
Wed 8 AM: Stop
...continue...
```

**Advantage:** Less chance of captcha, spreads load
**Expected:** ~250-500 colleges per night

### Pattern 2: Continuous (Aggressive)
```
Mon 10 AM: npm start
Never stop until done
```

**Advantage:** Fastest
**Risk:** Higher captcha probability
**Expected:** 5000 colleges in 5-10 days

### Pattern 3: Distributed (If you have multiple machines)
```
Machine 1: colleges 1-1000
Machine 2: colleges 1001-2000
Machine 3: colleges 2001-3000
```

**Advantage:** Parallel scraping
**Requires:** Separate CSVs or queue management

---

## Monitoring Scripts

### Real-time Progress Monitor
```bash
#!/bin/bash
while true; do
  clear
  COMPLETED=$(( $(wc -l < output/final_colleges.csv) - 1 ))
  FAILED=$(( $(wc -l < output/failed_colleges.csv) - 1 ))
  echo "Completed: $COMPLETED"
  echo "Failed: $FAILED"
  echo "Total: $((COMPLETED + FAILED))"
  echo ""
  echo "Last 3 entries:"
  tail -3 output/final_colleges.csv | cut -d, -f1,16
  sleep 60
done
```

### Alert on Error
```bash
#!/bin/bash
# Run this in another terminal
while true; do
  if tail -20 logs/scraper.log | grep -i "error\|failed"; then
    echo "ALERT: Error detected!" | mail -s "Scraper Error" your@email.com
  fi
  sleep 300
done
```

---

## Summary

This checklist ensures:
- ✅ All modules working
- ✅ Data quality verified
- ✅ Error recovery tested
- ✅ Performance baseline established
- ✅ Ready for production

**Final Check:**
```bash
npm start
# Should start without errors
# Should process first college
# Should update CSV
# Should update checkpoint
```

If all ✅, you're ready to scale! 🚀
