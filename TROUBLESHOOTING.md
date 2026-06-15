# Understanding Logs and Troubleshooting

## Log File Location
```bash
tail -f logs/scraper.log
```

This streams live logs as scraping happens.

---

## Understanding Log Messages

### Startup Phase

```
[2026-06-13T10:30:15.123Z] INFO ====== College AI Mode Scraper Starting ======
```
**What it means:** System initializing
**Action:** Expect next few lines to show configuration

```
[2026-06-13T10:30:16.456Z] INFO Configuration loaded | {
  "inputCsv": "./college name - Sheet1.csv",
  "outputCsv": "./output/final_colleges.csv",
  "mongoDb": "enabled"
}
```
**What it means:** Config loaded successfully
**Action:** Verify paths look correct

```
[2026-06-13T10:30:17.789Z] INFO Initializing browser...
```
**What it means:** Playwright starting Chrome
**Action:** Browser window should open

```
[2026-06-13T10:30:20.000Z] INFO Pausing for Google login - please log in to Google AI Mode in the browser
[2026-06-13T10:30:20.001Z] INFO Press ENTER in terminal when login is complete...
```
**What it means:** Waiting for you to log in
**Action:** 
1. Go to browser
2. Click Google account
3. Return to terminal
4. Press ENTER

```
[2026-06-13T10:30:45.123Z] INFO Browser initialized
[2026-06-13T10:30:46.456Z] INFO Navigated to Google AI Mode
```
**What it means:** Browser ready, in AI Mode
**Action:** Scraping about to start

```
[2026-06-13T10:30:50.789Z] INFO Queue loaded | {
  "total": 5000,
  "remaining": 5000,
  "alreadyProcessed": 0
}
```
**What it means:** CSV loaded, all 5000 colleges queued
**Action:** Scraping will now begin

```
[2026-06-13T10:30:51.123Z] INFO All components initialized
[2026-06-13T10:30:51.456Z] INFO Starting scraping loop
```
**What it means:** Ready to start processing
**Action:** First college about to be processed

---

### Processing Phase

```
[2026-06-13T10:30:52.789Z] INFO Processing college 1: IIT Bombay
```
**What it means:** Starting to scrape this college
**Action:** First of 4 stages about to start

```
[2026-06-13T10:30:52.890Z] DEBUG Stage 1: Getting basic info for IIT Bombay
```
**What it means:** Asking AI for: website, state, city, courses
**Action:** Check browser - should see text appearing

```
[2026-06-13T10:30:54.000Z] DEBUG Prompt sent to AI Mode
```
**What it means:** Text sent to Google AI Mode input
**Action:** AI should start generating response

```
[2026-06-13T10:30:56.123Z] DEBUG Response stable, extracting | {"length": 247}
```
**What it means:** AI finished (text not changing), response is 247 characters
**Action:** Response extraction happening now

```
[2026-06-13T10:30:57.456Z] DEBUG Stage 2: Getting principal info for IIT Bombay
```
**What it means:** Stage 1 done, now asking for principal
**Action:** Repeats: send prompt → wait → extract

```
[2026-06-13T10:31:20.789Z] INFO Completed: IIT Bombay | {
  "confidence": 88
}
```
**What it means:** All 4 stages done, saved with 88% confidence
**Action:** College 1 done, moving to college 2

```
[2026-06-13T10:31:20.890Z] INFO Progress checkpoint | {
  "percentComplete": 0.02,
  "completed": 1,
  "failed": 0,
  "remaining": 4999,
  "csvSaved": 1
}
```
**What it means:** Progress update (shows every 10 colleges)
**Action:** Verify counts are incrementing

---

### Error Phase

```
[2026-06-13T10:32:15.123Z] ERROR Failed to process college: VJTI Mumbai
```
**What it means:** This college failed
**Action:** Look at next lines for details

```
Error: No input field found in Google AI Mode
    at AIModeController.prompt (src/ai/aiModeController.js:25)
```
**What it means:** Couldn't find where to type
**Problem causes:**
- Selector changed (Google updated UI)
- Navigated away from AI Mode
- Page crashed

**Solution:**
```
1. Update selector in: src/ai/aiModeController.js
2. Restart with: npm start
   (will resume from checkpoint)
```

```
[2026-06-13T10:33:45.123Z] ERROR Response timeout reached but returning partial response
```
**What it means:** AI took >90 seconds
**Problem causes:**
- Slow internet
- Google throttling
- AI Mode freeze

**Solution:**
```
Increase in .env:
RESPONSE_TIMEOUT_MS=120000  # 2 minutes instead of 90 sec
```

```
[2026-06-13T10:34:00.123Z] WARN Failed to save to main CSV | {
  "college": "College XYZ",
  "error": "Permission denied"
}
```
**What it means:** Can't write to output folder
**Problem causes:**
- output/ folder doesn't exist
- No write permissions
- Disk full

**Solution:**
```bash
mkdir -p output
chmod 755 output
df -h  # check disk space
```

---

### Recovery Phase

```
[2026-06-13T10:35:00.123Z] WARN Page not responsive, restarting
[2026-06-13T10:35:01.456Z] INFO Restarting browser session...
[2026-06-13T10:35:05.789Z] INFO Browser restarted successfully
```
**What it means:** Browser crashed, auto-restarted
**Action:** Normal, will continue with next college

```
[2026-06-13T10:36:20.123Z] INFO Session restart threshold reached, restarting browser | {
  "sessionUsage": 100
}
[2026-06-13T10:36:25.456Z] INFO Browser restarted successfully
```
**What it means:** 100 colleges processed, preventive restart
**Action:** Normal, helps prevent RAM issues

---

### Retry Phase

```
[2026-06-13T10:37:15.123Z] INFO Retrying placement info for PCCOE Pune | {
  "attempt": 1
}
```
**What it means:** Placement info missing, retrying
**Action:** Will ask again with different wording

```
[2026-06-13T10:37:45.123Z] WARN Warnings for IIT Bombay | {
  "warnings": [
    "Placement information incomplete or invalid - may need retry"
  ]
}
```
**What it means:** Data quality concern
**Action:** Will mark as incomplete or save with lower confidence

---

### Completion Phase

```
[2026-06-13T18:30:00.123Z] INFO ====== Scraping Complete ======
[2026-06-13T18:30:01.456Z] INFO Final Statistics | {
  "totalColleges": 5000,
  "completed": 4523,
  "failed": 127,
  "incomplete": 350,
  "csvSaved": 4523,
  "mongoSaved": 4523,
  "avgConfidence": 82.3,
  "durationSeconds": 28809
}
```
**What it means:** Scraping finished
**Shows:**
- 4523 successfully scraped (90%)
- 127 complete failures (2.5%)
- 350 incomplete (7%)
- Average confidence: 82.3%
- Total time: 8 hours

---

## Troubleshooting by Error Message

### "No input field found in Google AI Mode"

**Root cause:** Selector changed (Google updated UI)

**Solution:**
1. Check: Set `HEADLESS=false` in `.env`
2. Run: `npm start`
3. Watch: Where is the input field?
4. Update: `src/ai/aiModeController.js` line with input selector
5. Test: `npm run preview-prompts` to verify typing works

**Example fix:**
```javascript
// In src/ai/aiModeController.js
// OLD
const inputSelector = 'textarea, input[type="text"]';

// NEW (if Google changed it)
const inputSelector = '[role="textbox"], textarea, input[type="text"]';
```

### "Response timeout reached"

**Root causes:**
1. Slow internet
2. Google throttling you
3. AI Mode frozen
4. Response selector wrong

**Solutions:**
```env
# Increase timeout
RESPONSE_TIMEOUT_MS=120000  # Was 90000

# Add more wait
RESPONSE_POLL_MS=3000       # Was 2000

# Increase stability check
RESPONSE_STABLE_MS=8000     # Was 6000
```

Or: Check internet speed
```bash
curl -w "@-" -o /dev/null https://www.google.com << 'EOF'
time_namelookup:  %{time_namelookup}\n
time_connect:     %{time_connect}\n
time_total:       %{time_total}\n
EOF
```

### "Browser not responsive"

**Root cause:** Browser crashed or became unresponsive

**Solution:**
System will auto-restart. If keeps happening:

```env
# Restart browser more frequently
# Change in src/browser/browserManager.js:
this.sessionLimit = 50;  # Restart every 50 colleges instead of 100
```

Or check RAM:
```bash
# macOS
top -l 1 | grep PhysMem

# Linux
free -h
```

### "MongoDB connection failed"

**Root cause:** MongoDB URL wrong or service down

**Solution:**
```bash
# Test connection manually
mongo "mongodb+srv://user:pass@cluster.mongodb.net/college_ai_scraper"

# If fails: Check URL in .env
# If OK: Restart script
npm start

# Scraping continues even without MongoDB
# Data still saved to CSV
```

### "CSV file permission denied"

**Root cause:** Can't write to output folder

**Solution:**
```bash
# Create output folder
mkdir -p output

# Fix permissions
chmod 755 output
chmod 644 output/*

# Check disk space
df -h

# Remove old files if needed
rm -f output/final_colleges.csv  # Start fresh
```

### "Failed to extract college name from CSV"

**Root cause:** CSV format issue

**Solution:**
```bash
# Check CSV format
head -1 "college name - Sheet1.csv"
# Should show header with "college_name" or similar

# Check for encoding issues
file "college name - Sheet1.csv"
# Should be: ASCII text or UTF-8 Unicode

# Fix if needed:
iconv -f ISO-8859-1 -t UTF-8 "college name - Sheet1.csv" > temp.csv
mv temp.csv "college name - Sheet1.csv"
```

---

## Checking Output Files

### CSV Validation
```bash
# Check if CSV is growing
watch -n 5 'wc -l output/final_colleges.csv'
# Line count should increase every 5 seconds

# Check last entry
tail -1 output/final_colleges.csv

# Check for duplicates (shouldn't exist)
awk -F, '{print $1}' output/final_colleges.csv | sort | uniq -d
# Should be empty

# Check data quality
awk -F, '$16 < 50' output/final_colleges.csv
# Shows colleges with confidence < 50%
```

### Failed Colleges
```bash
# Why did they fail?
head -10 output/failed_colleges.csv

# Count by reason
cut -d, -f2 output/failed_colleges.csv | sort | uniq -c
```

### Incomplete Data
```bash
# What data is missing?
awk -F, '{
  for(i=1; i<=NF; i++) {
    if ($i == "" || $i == "null") print i
  }
}' output/missing_data_colleges.csv | sort | uniq -c
```

---

## Performance Analysis

### Speed Check
```bash
# Extract timestamps of processing
grep "Processing college" logs/scraper.log > times.txt

# Calculate average time per college
awk '{print $1}' times.txt | \
  xargs -I {} date -f '%Y-%m-%dT%H:%M:%S' {} +%s | \
  awk '{
    if (prev) print $1 - prev;
    prev=$1
  }' | \
  awk '{sum+=$1; count++} END {print "Avg: " sum/count " seconds"}'
```

### Success Rate
```bash
TOTAL=$(( $(wc -l < output/final_colleges.csv) - 1 ))
FAILED=$(( $(wc -l < output/failed_colleges.csv) - 1 ))
INCOMPLETE=$(( $(wc -l < output/missing_data_colleges.csv) - 1 ))

SUCCESS_RATE=$(echo "scale=2; $TOTAL / ($TOTAL + $FAILED + $INCOMPLETE)" | bc)
echo "Success Rate: $SUCCESS_RATE %"
```

### Confidence Distribution
```bash
# Show confidence scores
awk -F, '{print $16}' output/final_colleges.csv | \
  sort -n | \
  awk '{
    if ($1 < 50) low++
    else if ($1 < 70) mid++
    else if ($1 < 90) high++
    else excellent++
  }
  END {
    print "< 50%: " low
    print "50-70%: " mid
    print "70-90%: " high
    print "> 90%: " excellent
  }'
```

---

## Memory Monitoring

### Real-time Monitoring
```bash
# macOS
while true; do
  echo "=== Memory Usage ==="
  top -l 1 -s 0 | grep "chrome\|node" | head -5
  sleep 10
done

# Linux
watch -n 10 'ps aux | grep -E "node|chrome" | head -5'
```

### If Memory Grows Unbounded
```env
# Restart browser more frequently
# In src/browser/browserManager.js:
this.sessionLimit = 25;  # Restart every 25 colleges
```

---

## Recovery After Crashes

### Check Checkpoint
```bash
cat progress/checkpoint.json | jq '.'
# Shows: completed count, list of completed colleges
```

### Resume from Checkpoint
```bash
npm start
# Will automatically:
# - Load checkpoint
# - Skip completed colleges
# - Start from next one
```

### Force Restart (Clear Progress)
```bash
rm progress/checkpoint.json
npm start
# Will process all colleges from beginning
# (Warning: Will create duplicates in MongoDB if connected!)
```

### Manual Recovery
If checkpoint corrupted:

```bash
# Backup current output
cp output/final_colleges.csv output/final_colleges.backup.csv

# Count completed
COMPLETED=$(( $(wc -l < output/final_colleges.csv) - 1 ))

# Create new checkpoint
cat > progress/checkpoint.json << EOF
{
  "completed": $COMPLETED,
  "completedColleges": [],
  "failed": [],
  "incomplete": [],
  "lastUpdated": "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)",
  "sessionStarted": "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
}
EOF

npm start
```

---

## Summary of Common Issues

| Issue | Log Shows | Fix |
|-------|-----------|-----|
| No input field | "No input field found" | Update selector |
| Timeout | "Response timeout" | Increase timeout in .env |
| Slow | >120 sec/college | Check internet |
| Browser crash | "Page not responsive" | Auto-recovers |
| CSV error | "Permission denied" | Check folder permissions |
| MongoDB error | "Connection failed" | Check URI or skip MongoDB |
| Low accuracy | confidence < 50% | Review/adjust prompts |
| High failure rate | Many in failed.csv | Check AI Mode is loaded |

---

## Pro Tips

### Tail Logs with Filters
```bash
# Show only errors
tail -f logs/scraper.log | grep ERROR

# Show only completed colleges
tail -f logs/scraper.log | grep "Completed:"

# Show progress updates
tail -f logs/scraper.log | grep "Progress checkpoint"
```

### Monitor Multiple Metrics
```bash
# Terminal 1: Watch logs
tail -f logs/scraper.log

# Terminal 2: Count rows
watch -n 5 'wc -l output/final_colleges.csv'

# Terminal 3: Check checkpoint
watch -n 30 'cat progress/checkpoint.json | jq .completed'
```

### Debug Specific College
```bash
# Find college in logs
grep -A 20 "COLLEGE_NAME" logs/scraper.log

# Show what was extracted
grep -A 5 "COLLEGE_NAME.*Completed" logs/scraper.log

# Check CSV for final data
grep "COLLEGE_NAME" output/final_colleges.csv
```

---

This guide helps you understand what the system is doing and how to fix problems when they occur!
