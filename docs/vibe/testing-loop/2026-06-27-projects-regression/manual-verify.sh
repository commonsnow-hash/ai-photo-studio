#!/bin/bash
# Manual Verification Test Script - 13 Test Cases
# run-id: 2026-06-27-projects-regression
# Updated: Using correct agent-browser commands

BASE_URL="http://localhost:5173"
SCREENSHOT_DIR="/Users/blacksheep/AI/AI-studio-demo/docs/vibe/testing-loop/2026-06-27-projects-regression/screenshots-manual"

mkdir -p "$SCREENSHOT_DIR"

log() { echo "[$(date '+%H:%M:%S')] $1"; }

log "=========================================="
log "Manual Verification - 13 Test Cases"
log "=========================================="

# Test 1: Create Project - Fill Form and Submit
log "[T1] Creating project..."
agent-browser open "${BASE_URL}/pages/projects.html"
sleep 3
agent-browser screenshot "${SCREENSHOT_DIR}/T01-page-loaded.png"
agent-browser click "#newProjectBtn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T01-modal-opened.png"
agent-browser fill "#projectName" "回归测试项目"
sleep 0.5
agent-browser fill "#clientName" "测试客户"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T01-form-filled.png"
log "[T1] Form filled, submitting..."
agent-browser click "#submitProjectBtn"
sleep 2
agent-browser screenshot "${SCREENSHOT_DIR}/T01-project-created.png"
log "[T1] Done"

# Test 2: Edit Project
log "[T2] Editing project..."
agent-browser hover ".project-card:first-child"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T02-card-hover.png"
agent-browser click ".project-card:first-child .action-edit"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T02-edit-modal.png"
agent-browser click "#cancelModalBtn"
sleep 1
log "[T2] Done"

# Test 3: Delete Project
log "[T3] Deleting project..."
agent-browser hover ".project-card:first-child"
sleep 0.5
agent-browser click ".project-card:first-child .action-delete"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T03-confirm-dialog.png"
agent-browser click "#cancelConfirmBtn"
sleep 1
log "[T3] Done"

# Test 4: Archive/Unarchive Project
log "[T4] Archiving project..."
agent-browser hover ".project-card:first-child"
sleep 0.5
agent-browser click ".project-card:first-child .action-archive"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T04-archived.png"
log "[T4] Done"

# Test 5: Filter Projects
log "[T5] Filtering projects..."
agent-browser click ".filter-tab[data-filter='all']"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T05-filter-all.png"
agent-browser click ".filter-tab[data-filter='active']"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T05-filter-active.png"
agent-browser click ".filter-tab[data-filter='completed']"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T05-filter-completed.png"
agent-browser click ".filter-tab[data-filter='archived']"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T05-filter-archived.png"
log "[T5] Done"

# Test 6: Search Projects
log "[T6] Searching projects..."
agent-browser click ".filter-tab[data-filter='all']"
sleep 0.5
agent-browser fill "#searchInput" "婚礼"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T06-search-results.png"
agent-browser press "#searchInput" "Control+a"
agent-browser press "#searchInput" "Backspace"
sleep 0.5
log "[T6] Done"

# Test 7: Open Project Detail Sidebar (via more menu)
log "[T7] Opening project detail sidebar..."
agent-browser click ".project-card:first-child .project-more-btn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T07-more-menu.png"
agent-browser click ".project-card:first-child .action-detail"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T07-sidebar-opened.png"
log "[T7] Done"

# Test 8: Edit Project Description
log "[T8] Editing project description..."
agent-browser click "#editDescBtn"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T08-desc-edit-mode.png"
agent-browser fill "#sidebarDescEdit" "这是测试描述内容"
sleep 0.5
agent-browser click "#saveDescBtn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T08-desc-saved.png"
agent-browser click "#closeSidebarBtn"
sleep 1
log "[T8] Done"

# Test 9: Quick Action Buttons
log "[T9] Testing quick action buttons..."
agent-browser hover ".project-card:first-child"
sleep 0.5
agent-browser click ".project-card:first-child .project-more-btn"
sleep 1
agent-browser click ".project-card:first-child .action-detail"
sleep 1
agent-browser click "#actionCulling"
sleep 2
agent-browser screenshot "${SCREENSHOT_DIR}/T09-jumped-culling.png"
agent-browser open "${BASE_URL}/pages/projects.html"
sleep 3
log "[T9] Done"

# Test 10: Batch Selection
log "[T10] Testing batch selection..."
agent-browser click "#batchModeBtn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T10-batch-mode.png"
agent-browser click ".project-card:nth-child(1) .batch-checkbox"
sleep 0.5
agent-browser click ".project-card:nth-child(2) .batch-checkbox"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T10-items-selected.png"
log "[T10] Done"

# Test 11: Batch Archive
log "[T11] Testing batch archive..."
agent-browser screenshot "${SCREENSHOT_DIR}/T11-batch-ready.png"
agent-browser click "#batchArchiveBtn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T11-batch-archived.png"
log "[T11] Done"

# Test 12: Project Switch and Refresh
log "[T12] Testing project switch and refresh..."
agent-browser click "#projectContextBtn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T12-context-dropdown.png"
agent-browser click ".recent-project-item:nth-child(2)"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T12-project-switched.png"
agent-browser click "body"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T12-before-refresh.png"
agent-browser reload
sleep 3
agent-browser screenshot "${SCREENSHOT_DIR}/T12-after-refresh.png"
log "[T12] Done"

# Test 13: More Button Visibility
log "[T13] Testing more button..."
agent-browser hover ".project-card:first-child"
sleep 0.5
agent-browser screenshot "${SCREENSHOT_DIR}/T13-card-hover.png"
agent-browser click ".project-card:first-child .project-more-btn"
sleep 1
agent-browser screenshot "${SCREENSHOT_DIR}/T13-popover-opened.png"
agent-browser click "body"
sleep 0.5
log "[T13] Done"

log "=========================================="
log "All 13 test cases completed!"
log "=========================================="

ls -la "$SCREENSHOT_DIR/"
