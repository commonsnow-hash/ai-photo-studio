/**
 * Unit tests for js/modules/project-manager.js
 *
 * Focus: risk-bearing logic paths added in the recent project-management
 * integration. Tests cover:
 *   - Soft-delete / restore / purge with current-project pointer reassignment
 *   - Workflow progress clamping and lazy initialization
 *   - Batch operations on non-existent IDs and trashed items
 *   - Import / export semantics (overwrite, deep clone, ID regeneration)
 *   - Sorting with pinned items and updatedAt
 *   - Search across name/client/description/tags
 *   - Deep-clone isolation (mutating returned objects must not corrupt state)
 *   - Subscriber robustness (one failing subscriber must not break others)
 *   - Duplicate project resets sensitive fields
 */

const { loadProjectManager, test, assert } = require('./setup.js');

// Helper: build a fresh PM with a couple of seeded projects.
function freshPM() {
  const PM = loadProjectManager();
  const a = PM.createProject({ name: '项目 A', type: 'wedding', tags: ['户外'] });
  const b = PM.createProject({ name: '项目 B', type: 'portrait', tags: ['室内', '复古'] });
  return { PM, a, b };
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

test('exposes the expected project status constants', () => {
  const { PM } = freshPM();
  assert.equal(PM.PROJECT_STATUS.ACTIVE, 'active');
  assert.equal(PM.PROJECT_STATUS.COMPLETED, 'completed');
  assert.equal(PM.PROJECT_STATUS.ARCHIVED, 'archived');
  assert.equal(PM.PROJECT_STATUS.TRASHED, 'trashed');
});

test('exposes project type and workflow stage enums', () => {
  const { PM } = freshPM();
  assert.equal(PM.PROJECT_TYPES.WEDDING, 'wedding');
  assert.equal(PM.WORKFLOW_STAGES.IMPORT, 'import');
  assert.equal(PM.WORKFLOW_STAGES.DELIVERY, 'delivery');
});

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

test('createProject applies sensible defaults when fields are missing', () => {
  const { PM } = freshPM();
  const p = PM.createProject({});
  assert.equal(p.name, '未命名项目');
  assert.equal(p.client, '');
  assert.equal(p.type, 'other');
  assert.equal(p.status, 'active');
  assert.equal(p.pinned, false);
  assert.equal(p.photoCount, 0);
  assert.deepEqual(p.tags, []);
  assert.deepEqual(p.workflowProgress, {
    import: 0, culling: 0, arena: 0, retouch: 0, color: 0, delivery: 0
  });
});

test('createProject auto-selects the first project as current', () => {
  const PM = loadProjectManager();
  assert.equal(PM.getCurrentProject(), null);
  const p = PM.createProject({ name: '第一个' });
  assert.equal(PM.getCurrentProject().id, p.id);
});

test('createProject preserves provided tags, cover, and settings', () => {
  const { PM } = freshPM();
  const settings = { cullingPreset: 'event', retouchParams: { x: 1 }, colorPreset: 'warm' };
  const p = PM.createProject({
    name: 'X', type: 'event', tags: ['a', 'b'], coverImage: '/x.png', settings
  });
  assert.deepEqual(p.tags, ['a', 'b']);
  assert.equal(p.coverImage, '/x.png');
  assert.deepEqual(p.settings, settings);
});

test('updateProject returns null for unknown id', () => {
  const { PM } = freshPM();
  assert.equal(PM.updateProject('does-not-exist', { name: 'X' }), null);
});

test('updateProject returns a deep clone (mutations do not leak)', () => {
  const { PM, a } = freshPM();
  const updated = PM.updateProject(a.id, { name: '改名' });
  updated.name = '外部修改';
  updated.tags.push('外部标签');
  const fresh = PM.getProject(a.id);
  assert.equal(fresh.name, '改名');
  assert.equal(fresh.tags.includes('外部标签'), false);
});

test('updateProject bumps updatedAt timestamp', async () => {
  const { PM, a } = freshPM();
  const before = PM.getProject(a.id).updatedAt;
  await new Promise(r => setTimeout(r, 5));
  const updated = PM.updateProject(a.id, { name: '改名' });
  assert.ok(updated.updatedAt > before, 'updatedAt should advance');
});

// ---------------------------------------------------------------------------
// Soft delete, restore, purge and current-project pointer reassignment
// ---------------------------------------------------------------------------

test('deleteProject moves the project to trashed and reassigns current', () => {
  const { PM, a, b } = freshPM();
  // make `a` the current project
  PM.setCurrentProject(a.id);
  assert.equal(PM.getCurrentProject().id, a.id);
  const ok = PM.deleteProject(a.id);
  assert.equal(ok, true);
  assert.equal(PM.getProject(a.id).status, 'trashed');
  // current must now be the first non-trashed project
  const current = PM.getCurrentProject();
  assert.notEqual(current.id, a.id);
  assert.equal(current.status, 'active');
});

test('deleteProject returns false for unknown id', () => {
  const { PM } = freshPM();
  assert.equal(PM.deleteProject('missing'), false);
});

test('restoreProject flips status back to active', () => {
  const { PM, a } = freshPM();
  PM.deleteProject(a.id);
  const restored = PM.restoreProject(a.id);
  assert.equal(restored.status, 'active');
  assert.equal(PM.getProject(a.id).status, 'active');
});

test('purgeProject removes the entry permanently', () => {
  const { PM, a } = freshPM();
  PM.setCurrentProject(a.id);
  const ok = PM.purgeProject(a.id);
  assert.equal(ok, true);
  assert.equal(PM.getProject(a.id), null);
  // current pointer should advance to first remaining project
  const current = PM.getCurrentProject();
  assert.notEqual(current, null);
  assert.notEqual(current.id, a.id);
});

test('current pointer becomes null when the only active project is trashed', () => {
  const PM = loadProjectManager();
  const a = PM.createProject({ name: '孤本' });
  PM.setCurrentProject(a.id);
  PM.deleteProject(a.id);
  assert.equal(PM.getCurrentProject(), null);
});

// ---------------------------------------------------------------------------
// Querying and sorting
// ---------------------------------------------------------------------------

test('getAllProjects with filter="all" hides trashed but keeps archived/active/completed', () => {
  const { PM, a, b } = freshPM();
  PM.archiveProject(b.id);
  PM.deleteProject(a.id);
  const visible = PM.getAllProjects('all');
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, b.id);
});

test('getAllProjects respects specific status filters', () => {
  const { PM, a, b } = freshPM();
  PM.archiveProject(b.id);
  assert.equal(PM.getAllProjects('archived').length, 1);
  assert.equal(PM.getAllProjects('archived')[0].id, b.id);
  assert.equal(PM.getAllProjects('active').length, 1);
  assert.equal(PM.getAllProjects('active')[0].id, a.id);
});

test('pinned projects sort to the top within the same status', async () => {
  const { PM, a, b } = freshPM();
  await new Promise(r => setTimeout(r, 2));
  // bumping updatedAt on b so that without pinning, b is the most recent
  PM.updateProject(b.id, { name: 'B 改名' });
  PM.togglePinned(a.id); // a is pinned, even though b is more recent
  const list = PM.getAllProjects('all');
  assert.equal(list[0].id, a.id, 'pinned item should come first');
  assert.equal(list[1].id, b.id);
});

test('sortByPinned=false falls back to updatedAt desc', async () => {
  const { PM, a, b } = freshPM();
  await new Promise(r => setTimeout(r, 2));
  PM.togglePinned(a.id);                 // pin a, which also bumps a.updatedAt
  await new Promise(r => setTimeout(r, 2));
  PM.updateProject(b.id, { name: 'B 改名' }); // b is now strictly newer than a
  const list = PM.getAllProjects('all', { sortByPinned: false });
  // b is more recent, so it should be first when pinning is ignored
  assert.equal(list[0].id, b.id);
  assert.equal(list[1].id, a.id);
});

test('getTrashedProjects only returns trashed items', () => {
  const { PM, a, b } = freshPM();
  PM.deleteProject(a.id);
  const trashed = PM.getTrashedProjects();
  assert.equal(trashed.length, 1);
  assert.equal(trashed[0].id, a.id);
  assert.equal(PM.getCurrentProject().id, b.id);
});

// ---------------------------------------------------------------------------
// Pinned toggle and statistics
// ---------------------------------------------------------------------------

test('togglePinned flips the pinned flag and persists it', () => {
  const { PM, a } = freshPM();
  assert.equal(PM.togglePinned(a.id), true);
  assert.equal(PM.getProject(a.id).pinned, true);
  assert.equal(PM.togglePinned(a.id), false);
  assert.equal(PM.getProject(a.id).pinned, false);
});

test('togglePinned returns null for unknown id', () => {
  const { PM } = freshPM();
  assert.equal(PM.togglePinned('nope'), null);
});

test('updateStats only changes provided numeric fields', () => {
  const { PM, a } = freshPM();
  PM.updateStats(a.id, { photoCount: 120 });
  const p = PM.getProject(a.id);
  assert.equal(p.photoCount, 120);
  // keepers was not provided; default must remain
  assert.equal(p.keepers, 0);
});

// ---------------------------------------------------------------------------
// Workflow progress (clamping and lazy init)
// ---------------------------------------------------------------------------

test('updateWorkflowProgress clamps values to [0, 100]', () => {
  const { PM, a } = freshPM();
  PM.updateWorkflowProgress(a.id, 'culling', 250);
  assert.equal(PM.getWorkflowProgress(a.id).culling, 100);
  PM.updateWorkflowProgress(a.id, 'culling', -5);
  assert.equal(PM.getWorkflowProgress(a.id).culling, 0);
  PM.updateWorkflowProgress(a.id, 'culling', 42);
  assert.equal(PM.getWorkflowProgress(a.id).culling, 42);
});

test('updateWorkflowProgress initializes workflowProgress if missing', () => {
  // Seed a project that has no workflowProgress field (simulates imported data).
  // The module only reads from localStorage when init() is called.
  const legacy = { id: 'legacy-1', name: '旧数据', status: 'active', tags: [] };
  const PM = loadProjectManager({ seed: [legacy] });
  PM.init();
  const before = PM.getProject('legacy-1');
  assert.ok(before, 'legacy project should be loaded from localStorage');
  assert.equal(before.workflowProgress, undefined);
  const updated = PM.updateWorkflowProgress('legacy-1', 'import', 30);
  assert.equal(updated.import, 30);
  // Other stages should still be at zero defaults
  assert.equal(updated.culling, 0);
  // Persisted state must include the newly created workflowProgress
  const persisted = JSON.parse(global.localStorage.getItem('ai-studio-projects-v1'));
  assert.equal(persisted[0].workflowProgress.import, 30);
});

test('updateWorkflowProgress returns null for unknown id', () => {
  const { PM } = freshPM();
  assert.equal(PM.updateWorkflowProgress('missing', 'import', 50), null);
});

test('getWorkflowProgress returns null for unknown id', () => {
  const { PM } = freshPM();
  assert.equal(PM.getWorkflowProgress('missing'), null);
});

// ---------------------------------------------------------------------------
// Import / Export
// ---------------------------------------------------------------------------

test('exportProject returns a deep clone (mutations do not leak)', () => {
  const { PM, a } = freshPM();
  const exported = PM.exportProject(a.id);
  exported.name = '篡改';
  assert.equal(PM.getProject(a.id).name, '项目 A');
});

test('importProject with overwrite=false skips duplicates and assigns new id to others', () => {
  const { PM, a } = freshPM();
  const payload = [
    { id: a.id, name: '覆盖应该被忽略', tags: ['x'] },
    { id: 'imported-1', name: '全新', type: 'event' }
  ];
  const result = PM.importProject(payload);
  // The duplicate is skipped, only the new one is imported
  assert.equal(result.length, 1);
  assert.notEqual(result[0].id, 'imported-1'); // id is regenerated
  // The pre-existing project must not have been clobbered
  assert.equal(PM.getProject(a.id).name, '项目 A');
});

test('importProject with overwrite=true replaces existing entries by id', () => {
  const { PM, a } = freshPM();
  const payload = { id: a.id, name: '已覆盖', type: 'commercial' };
  const result = PM.importProject(payload, { overwrite: true });
  assert.equal(result.length, 1);
  assert.equal(PM.getProject(a.id).name, '已覆盖');
  assert.equal(PM.getProject(a.id).type, 'commercial');
});

test('importProject accepts a single object, not just an array', () => {
  const { PM } = freshPM();
  const result = PM.importProject({ id: 'single-1', name: '单体' });
  assert.equal(result.length, 1);
  assert.equal(result[0].name, '单体');
});

test('importProject silently ignores null / non-object entries', () => {
  const { PM } = freshPM();
  const result = PM.importProject([null, 'string', 123, { id: 'ok-1', name: 'OK' }]);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'OK');
});

test('exportAllProjects round-trips the dataset', () => {
  const { PM, a, b } = freshPM();
  const dump = PM.exportAllProjects();
  assert.equal(dump.length, 2);
  const ids = dump.map(p => p.id).sort();
  assert.deepEqual(ids, [a.id, b.id].sort());
});

// ---------------------------------------------------------------------------
// Duplicate
// ---------------------------------------------------------------------------

test('duplicateProject resets sensitive fields and appends " (副本)"', () => {
  const { PM, a } = freshPM();
  PM.updateStats(a.id, { photoCount: 100, keepers: 12 });
  PM.togglePinned(a.id);
  PM.updateWorkflowProgress(a.id, 'culling', 80);
  const copy = PM.duplicateProject(a.id);
  assert.notEqual(copy.id, a.id);
  assert.equal(copy.name, a.name + ' (副本)');
  assert.equal(copy.photoCount, 0);
  assert.equal(copy.keepers, 0);
  assert.equal(copy.pinned, false);
  assert.equal(copy.workflowProgress.culling, 0);
  // Tags should be cloned, not shared
  copy.tags.push('复制出来的');
  assert.equal(PM.getProject(a.id).tags.includes('复制出来的'), false);
});

test('duplicateProject returns null when source is missing', () => {
  const { PM } = freshPM();
  assert.equal(PM.duplicateProject('missing'), null);
});

// ---------------------------------------------------------------------------
// Batch operations
// ---------------------------------------------------------------------------

test('batchDelete counts only existing ids and reassigns current if it is among them', () => {
  const { PM, a, b } = freshPM();
  PM.setCurrentProject(a.id);
  const n = PM.batchDelete([a.id, 'ghost-id']);
  assert.equal(n, 1);
  assert.equal(PM.getProject(a.id).status, 'trashed');
  // current should now be b
  assert.equal(PM.getCurrentProject().id, b.id);
});

test('batchArchive skips already-trashed items', () => {
  const { PM, a, b } = freshPM();
  PM.deleteProject(a.id);
  const n = PM.batchArchive([a.id, b.id]);
  // only b should be archived
  assert.equal(n, 1);
  assert.equal(PM.getProject(b.id).status, 'archived');
  assert.equal(PM.getProject(a.id).status, 'trashed');
});

test('batchUpdateTags with mode=replace overwrites tags', () => {
  const { PM, a } = freshPM();
  const n = PM.batchUpdateTags([a.id], ['新1', '新2'], { mode: 'replace' });
  assert.equal(n, 1);
  assert.deepEqual(PM.getProject(a.id).tags, ['新1', '新2']);
});

test('batchUpdateTags with mode=add merges without duplication', () => {
  const { PM, a } = freshPM();
  PM.batchUpdateTags([a.id], ['户外', '复古', '新'], { mode: 'add' });
  // '户外' already exists, so it should not be added twice
  const tags = PM.getProject(a.id).tags;
  assert.equal(tags.filter(t => t === '户外').length, 1);
  assert.equal(tags.includes('复古'), true);
  assert.equal(tags.includes('新'), true);
});

test('batchUpdateTags with mode=remove only removes listed tags', () => {
  const { PM, a } = freshPM();
  // Seed a with two tags first
  PM.batchUpdateTags([a.id], ['保留', '移除', '额外'], { mode: 'replace' });
  PM.batchUpdateTags([a.id], ['移除', '不存在'], { mode: 'remove' });
  const tags = PM.getProject(a.id).tags;
  assert.equal(tags.includes('移除'), false);
  assert.equal(tags.includes('保留'), true);
  assert.equal(tags.includes('额外'), true);
});

test('batchUpdateTags ignores unknown ids without throwing', () => {
  const { PM } = freshPM();
  const n = PM.batchUpdateTags(['ghost'], ['x'], { mode: 'replace' });
  assert.equal(n, 0);
});

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

test('searchProjects with empty query returns all non-trashed', () => {
  const { PM, a } = freshPM();
  PM.deleteProject(a.id);
  const r = PM.searchProjects('');
  assert.equal(r.length, 1);
});

test('searchProjects is case-insensitive across name/client/tags/description', () => {
  const { PM } = freshPM();
  PM.updateProject(PM.getAllProjects('active')[0].id, {
    description: 'Outdoor shoot'
  });
  assert.ok(PM.searchProjects('outdoor').length >= 1);
  assert.ok(PM.searchProjects('OUTDOOR').length >= 1);
  assert.ok(PM.searchProjects('项目').length >= 2);
  assert.ok(PM.searchProjects('复古').length >= 1);
});

test('searchProjects never returns trashed items', () => {
  const { PM, a } = freshPM();
  PM.deleteProject(a.id);
  const r = PM.searchProjects('项目');
  assert.equal(r.length, 1);
  assert.equal(r[0].id, PM.getAllProjects('active')[0].id);
});

// ---------------------------------------------------------------------------
// Subscription system
// ---------------------------------------------------------------------------

test('subscribers are notified on createProject', () => {
  const PM = loadProjectManager();
  let calls = 0;
  let lastState = null;
  PM.subscribe((state) => { calls++; lastState = state; });
  PM.createProject({ name: 'X' });
  assert.equal(calls, 1);
  assert.ok(lastState.projects.length >= 1);
});

test('unsubscribe stops further notifications', () => {
  const PM = loadProjectManager();
  let calls = 0;
  const unsub = PM.subscribe(() => calls++);
  PM.createProject({ name: 'first' });
  unsub();
  PM.createProject({ name: 'second' });
  assert.equal(calls, 1);
});

test('a throwing subscriber does not break other subscribers', () => {
  const PM = loadProjectManager();
  let goodCalls = 0;
  PM.subscribe(() => { throw new Error('boom'); });
  PM.subscribe(() => goodCalls++);
  // suppress expected console.error noise from the IIFE
  const original = console.error;
  console.error = () => {};
  try {
    PM.createProject({ name: 'X' });
  } finally {
    console.error = original;
  }
  assert.equal(goodCalls, 1);
});

// ---------------------------------------------------------------------------
// Persistence across reloads
// ---------------------------------------------------------------------------

test('projects survive a module reload (persistence)', () => {
  // Step 1: create a project with the first PM instance; it writes to localStorage.
  const PM1 = loadProjectManager();
  const p = PM1.createProject({ name: '持久化测试' });
  // Step 2: simulate a fresh page load by re-loading the module WITHOUT clearing
  // localStorage (passing preserve: true). The project must survive.
  const PM2 = loadProjectManager({ preserve: true });
  PM2.init();
  const found = PM2.getProject(p.id);
  assert.ok(found, 'project should be reloaded from localStorage');
  assert.equal(found.name, '持久化测试');
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Note: tests access `global.localStorage` directly for the in-memory mock.

