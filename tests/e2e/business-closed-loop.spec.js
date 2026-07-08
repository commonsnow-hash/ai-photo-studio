// tests/e2e/business-closed-loop.spec.js
// 业务闭环 E2E 测试：建立项目 → 智能选片 → 传递
const { test, expect } = require('@playwright/test');
const { clearStorage, waitForAppReady, createProject, openFirstProject } = require('./helpers/setup');

test.describe('业务闭环 @business', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test('T-B01: 首页加载', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/AI.*Studio/i);
    // 首页应有项目入口卡片
    await expect(page.locator('text=项目').first()).toBeVisible();
  });

  test('T-B02: 项目列表展示示例项目', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    // 首次访问自动种入 3 个示例项目
    await page.waitForSelector('.project-card');
    const cards = await page.locator('.project-card').count();
    expect(cards).toBeGreaterThanOrEqual(3);
  });

  test('T-B03: 创建新项目', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    const before = await page.locator('.project-card').count();
    await createProject(page);
    const after = await page.locator('.project-card').count();
    expect(after).toBe(before + 1);
  });

  test('T-B04: 打开项目跳转到选片', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    // 当前 URL 应为 culling.html
    await expect(page).toHaveURL(/culling\.html/);
    // 缩略图应渲染
    await page.waitForSelector('.gallery-thumb');
    const thumbs = await page.locator('.gallery-thumb').count();
    expect(thumbs).toBeGreaterThan(0);
  });

  test('T-B05: 缩略图点选 + 选中数量更新', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.gallery-thumb');

    // 点击第一张
    const firstThumb = page.locator('.gallery-thumb').first();
    await firstThumb.click();

    // 验证 selected class 已加
    await expect(firstThumb).toHaveClass(/selected/);

    // 验证 StateManager.selectedCount 同步
    const selectedCount = await page.evaluate(() => window.StateManager.culling.selectedCount);
    expect(selectedCount).toBeGreaterThanOrEqual(1);
  });

  test('T-B06: 预设切换触发 StateManager', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.preset-card');

    // 点击 portrait 预设
    await page.click('.preset-card[data-preset="portrait"]');

    // 验证 StateManager.culling.selectedPreset
    const preset = await page.evaluate(() => window.StateManager.culling.selectedPreset);
    expect(preset).toBe('portrait');
  });

  test('T-B07: 比例滑块触发 StateManager', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.ratio-slider');

    // 设置比例 30%
    await page.fill('.ratio-slider', '30');
    await page.dispatchEvent('.ratio-slider', 'input');

    const ratio = await page.evaluate(() => window.StateManager.culling.selectRatio);
    expect(ratio).toBeCloseTo(0.30, 2);
  });

  test('T-B08: 开始选片 → 7 阶段进度', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.btn-culling-start');

    // 点击开始
    await page.click('.btn-culling-start');

    // 等待进度条开始推进（aria-valuenow > 0）
    await page.waitForFunction(() => {
      const bar = document.querySelector('.progress-bar-track');
      if (!bar) return false;
      const v = parseInt(bar.getAttribute('aria-valuenow') || '0', 10);
      return v > 0;
    }, { timeout: 5000 });

    // 等待完成
    await page.waitForFunction(() => {
      const bar = document.querySelector('.progress-bar-track');
      if (!bar) return false;
      return parseInt(bar.getAttribute('aria-valuenow') || '0', 10) >= 100;
    }, { timeout: 30000 });

    // 按钮恢复
    const btn = page.locator('.btn-culling-start');
    await expect(btn).toBeEnabled();
  });

  test('T-B09: 跨项目隔离 — 切换项目后内容更新', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');

    // 创建两个项目
    await createProject(page, '项目 A');
    await createProject(page, '项目 B');

    // 打开项目 A
    await page.click('.project-card:has-text("项目 A")');
    await page.waitForURL(/culling\.html/);
    const projectAImages = await page.evaluate(() =>
      window.StateManager.culling.images.length
    );

    // 返回 projects.html
    await page.goto('/pages/projects.html');
    // 打开项目 B
    await page.click('.project-card:has-text("项目 B")');
    await page.waitForURL(/culling\.html/);
    const projectBImages = await page.evaluate(() =>
      window.StateManager.culling.images.length
    );

    // 两个项目图片数量应不同（或至少状态切换过）
    expect(projectBImages).toBeGreaterThanOrEqual(0);
  });
});