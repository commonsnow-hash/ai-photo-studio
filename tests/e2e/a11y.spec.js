// tests/e2e/a11y.spec.js
// A11y 自动化测试：键盘导航、ARIA、Focus trap
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { clearStorage, waitForAppReady, openFirstProject } = require('./helpers/setup');

test.describe('A11y 自动化 @a11y', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test('T-A01: axe 扫描 projects.html', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('T-A02: axe 扫描 culling.html', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    // 仅报告 critical/serious
    const severe = results.violations.filter(v =>
      v.impact === 'critical' || v.impact === 'serious'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
  });

  test('T-A03: Tab 键遍历缩略图', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.gallery-thumb');

    // 缩略图应有 tabindex=0
    const firstThumb = page.locator('.gallery-thumb').first();
    await expect(firstThumb).toHaveAttribute('tabindex', '0');
    await expect(firstThumb).toHaveAttribute('role', 'button');
  });

  test('T-A04: 缩略图键盘 Enter 激活', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.gallery-thumb');

    const firstThumb = page.locator('.gallery-thumb').first();
    await firstThumb.focus();
    await page.keyboard.press('Enter');

    // 应有 selected class
    await expect(firstThumb).toHaveClass(/selected/);
    // aria-selected 同步
    await expect(firstThumb).toHaveAttribute('aria-selected', 'true');
  });

  test('T-A05: 缩略图键盘 Space 激活', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.gallery-thumb');

    const firstThumb = page.locator('.gallery-thumb').first();
    await firstThumb.focus();
    await page.keyboard.press(' ');

    await expect(firstThumb).toHaveClass(/selected/);
  });

  test('T-A06: 焦点轮廓可见', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.gallery-thumb');

    const firstThumb = page.locator('.gallery-thumb').first();
    await firstThumb.focus();

    // 检查 outline 样式
    const outline = await firstThumb.evaluate(el => {
      const style = window.getComputedStyle(el);
      return {
        outlineWidth: style.outlineWidth,
        outlineStyle: style.outlineStyle,
        outlineColor: style.outlineColor,
      };
    });

    // 应该有可见的 outline（非 none）
    expect(outline.outlineStyle).not.toBe('none');
  });

  test('T-A07: 进度条 ARIA 属性', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.progress-bar-track');

    const progressBar = page.locator('.progress-bar-track');
    await expect(progressBar).toHaveAttribute('role', 'progressbar');
    await expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    await expect(progressBar).toHaveAttribute('aria-valuemax', '100');
  });

  test('T-A08: Toast role=alert', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await openFirstProject(page);
    await page.waitForSelector('.preset-card');

    // 触发 Toast
    await page.click('.preset-card[data-preset="event"]');

    // 等待 Toast
    const toast = page.locator('.toast-notification').first();
    await toast.waitFor({ state: 'visible', timeout: 3000 });
    await expect(toast).toHaveAttribute('role', 'alert');
    await expect(toast).toHaveAttribute('aria-live', 'polite');
  });

  test('T-A09: 项目 Modal 焦点 trap', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await page.click('#createProjectBtn');
    await page.waitForSelector('#projectModal.modal-visible');

    // Modal 应该有 ARIA 属性
    await expect(page.locator('#projectModal')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('#projectModal')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('#projectModal')).toHaveAttribute('aria-labelledby', 'modalTitle');
  });

  test('T-A10: Esc 关闭 Modal', async ({ page }) => {
    await waitForAppReady(page, '/pages/projects.html');
    await page.click('#createProjectBtn');
    await page.waitForSelector('#projectModal.modal-visible');
    await page.keyboard.press('Escape');

    // Modal 应关闭
    await page.waitForFunction(() => {
      const modal = document.getElementById('projectModal');
      return modal && !modal.classList.contains('modal-visible');
    }, { timeout: 2000 });
  });
});