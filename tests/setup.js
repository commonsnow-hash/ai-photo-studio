/**
 * Test harness for AI Photo Studio
 * Loads project-manager.js in an isolated Node sandbox with mocked browser APIs.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const PROJECT_MANAGER_PATH = path.join(
  __dirname,
  '..',
  'js',
  'modules',
  'project-manager.js'
);

let mockLocalStorage = createMockLocalStorage();

function createMockLocalStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] || null,
    _store: store
  };
}

function loadProjectManager({ seed = [], preserve = false } = {}) {
  if (!preserve) {
    mockLocalStorage.clear();
  }
  if (seed.length > 0) {
    mockLocalStorage.setItem('ai-studio-projects-v1', JSON.stringify(seed));
  }
  global.window = {};
  global.localStorage = mockLocalStorage;
  global.console = console;
  delete require.cache[PROJECT_MANAGER_PATH];
  const src = fs.readFileSync(PROJECT_MANAGER_PATH, 'utf8');
  const m = new Module(PROJECT_MANAGER_PATH);
  m.filename = PROJECT_MANAGER_PATH;
  m.paths = Module._nodeModulePaths(path.dirname(PROJECT_MANAGER_PATH));
  m._compile(src, PROJECT_MANAGER_PATH);
  return global.window.ProjectManager;
}

module.exports = {
  loadProjectManager,
  test,
  assert
};
