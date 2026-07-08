// tests/e2e/helpers/setup.js
// 通用测试辅助：清空存储、加载页面、等待就绪
const { expect } = require('@playwright/test');

async function clearStorage(page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function waitForAppReady(page, url) {
  await page.goto(url);
  await page.waitForLoadState('domcontentloaded');
  // 等待 StateManager 初始化
  await page.waitForFunction(() => window.StateManager && window.StateManager.state, { timeout: 5000 });
}

async function seedSampleData(page) {
  await page.evaluate(() => {
    if (window.ProjectManager && typeof window.ProjectManager.init === 'function') {
      window.ProjectManager.init();
    }
  });
}

async function createProject(page, name = '测试项目-自动化', client = '自动化客户') {
  await page.click('#createProjectBtn');
  await page.waitForSelector('#projectModal.modal-visible');
  await page.fill('#projectName', name);
  await page.fill('#clientName', client);
  await page.selectOption('#projectType', 'wedding');
  await page.click('#submitProjectBtn');
  await page.waitForSelector('#projectModal:not(.modal-visible)', { timeout: 3000 });
}

async function openFirstProject(page) {
  await page.click('.project-card');
  await page.waitForURL(/culling\.html/, { timeout: 5000 });
}

module.exports = {
  clearStorage,
  waitForAppReady,
  seedSampleData,
  createProject,
  openFirstProject,
};