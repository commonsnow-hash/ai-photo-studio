#!/bin/bash
# AI Photo Studio - Projects Module Regression Test Script
# run-id: 2026-06-27-projects-regression

BASE_URL="http://localhost:5173"
SCREENSHOT_DIR="/Users/blacksheep/AI/AI-studio-demo/docs/vibe/testing-loop/2026-06-27-projects-regression/screenshots"
LOG_FILE="/Users/blacksheep/AI/AI-studio-demo/docs/vibe/testing-loop/2026-06-27-projects-regression/test-execution.log"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1" >> "$LOG_FILE"
}

warn() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARN:${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] WARN: $1" >> "$LOG_FILE"
}

take_screenshot() {
    local name="$1"
    local output="${SCREENSHOT_DIR}/${name}.png"
    agent-browser screenshot "$output" 2>/dev/null
    if [ $? -eq 0 ]; then
        log "Screenshot saved: ${name}.png"
    else
        error "Failed to take screenshot: ${name}"
    fi
}

# Initialize
log "=========================================="
log "AI Photo Studio - Projects Module Test"
log "=========================================="
log "Starting test execution..."

# Clear previous log
> "$LOG_FILE"

# Test A01: Projects page - Project Context Dropdown
log "---"
log "TEST A01: Projects page - Project Context Dropdown"
agent-browser navigate "${BASE_URL}/pages/projects.html"
sleep 2
take_screenshot "A01-01-projects-page-loaded"
log "Test A01 step 1: Page loaded"

# Check for project context dropdown
RESULT=$(agent-browser evaluate "document.getElementById('projectContext') !== null")
if [ "$RESULT" = "true" ]; then
    log "✓ PASS: Project context dropdown found"
    take_screenshot "A01-02-project-context-visible"
else
    error "✗ FAIL: Project context dropdown not found"
fi

# Click the dropdown
agent-browser click "#projectContextBtn"
sleep 1
take_screenshot "A01-03-dropdown-opened"
RESULT=$(agent-browser evaluate "document.querySelector('.project-context-menu.open') !== null")
if [ "$RESULT" = "true" ]; then
    log "✓ PASS: Dropdown opened successfully"
else
    warn "⚠ WARN: Dropdown may not have opened properly"
fi

log "---"
log "TEST A01 COMPLETE"
