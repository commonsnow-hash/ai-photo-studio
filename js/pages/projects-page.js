(function() {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const PROJECT_TYPES = {
    wedding: { label: '婚礼跟拍', icon: 'heart' },
    portrait: { label: '人像写真', icon: 'user' },
    event: { label: '活动记录', icon: 'calendar' },
    commercial: { label: '商业', icon: 'briefcase' },
    other: { label: '其他', icon: 'folder' }
  };

  const STATUS_LABELS = {
    active: '进行中',
    completed: '已完成',
    archived: '已归档'
  };

  let currentFilter = 'all';
  let searchQuery = '';
  let editingProjectId = null;
  let confirmCallback = null;
  let modalPreviouslyFocused = null;

  function init() {
    if (!window.ProjectManager) {
      console.warn('ProjectManager not loaded');
      return;
    }

    ProjectManager.init();
    initSampleProjects();
    bindEvents();
    renderProjects();
    updateStats();
  }

  function initSampleProjects() {
    const projects = ProjectManager.getAllProjects('all');
    if (projects.length > 0) {
      upgradeExistingProjects(projects);
      return;
    }

    const sampleProjects = [
      {
        name: '张晨 & 李薇 婚礼跟拍',
        client: '张晨先生',
        type: 'wedding',
        status: 'active',
        photoCount: 586,
        keepers: 128,
        tags: ['婚纱', '户外', '森系'],
        coverImage: '../assets/samples/photo-01.png',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/samples/photo-${String(i + 1).padStart(2, '0')}.png`)
      },
      {
        name: '王小姐 个人写真',
        client: '王雨桐',
        type: 'portrait',
        status: 'completed',
        photoCount: 245,
        keepers: 45,
        tags: ['人像', '室内', '复古'],
        coverImage: '../assets/projects/portrait-wang/portrait-01.jpg',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/portrait-wang/portrait-${String(i + 1).padStart(2, '0')}.jpg`)
      },
      {
        name: '2026 春季新品发布会',
        client: '风尚服饰有限公司',
        type: 'commercial',
        status: 'active',
        photoCount: 892,
        keepers: 210,
        tags: ['商业', '活动', '时装'],
        coverImage: '../assets/projects/event-2026-spring/event-01.jpg',
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/event-2026-spring/event-${String(i + 1).padStart(2, '0')}.jpg`)
      }
    ];

    sampleProjects.forEach(p => {
      const project = ProjectManager.createProject({
        name: p.name,
        client: p.client,
        type: p.type,
        tags: p.tags,
        coverImage: p.coverImage
      });
      ProjectManager.updateStats(project.id, { photoCount: p.photoCount, keepers: p.keepers });
      ProjectManager.updateProject(project.id, {
        imageLibrary: p.imageLibrary,
        coverImage: p.coverImage
      });
      if (p.status !== 'active') {
        ProjectManager.updateProject(project.id, { status: p.status });
      }
    });
  }

  function upgradeExistingProjects(projects) {
    const projectLibraryMap = {
      '2026 春季新品发布会': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/event-2026-spring/event-${String(i + 1).padStart(2, '0')}.jpg`),
        coverImage: '../assets/projects/event-2026-spring/event-01.jpg'
      },
      '王小姐 个人写真': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/projects/portrait-wang/portrait-${String(i + 1).padStart(2, '0')}.jpg`),
        coverImage: '../assets/projects/portrait-wang/portrait-01.jpg'
      },
      '张晨 & 李薇 婚礼跟拍': {
        imageLibrary: Array.from({ length: 20 }, (_, i) => `../assets/samples/photo-${String(i + 1).padStart(2, '0')}.png`),
        coverImage: '../assets/samples/photo-01.png'
      }
    };

    projects.forEach(p => {
      const upgrade = projectLibraryMap[p.name];
      if (!upgrade) return;

      // 强制覆盖 imageLibrary 和 coverImage（确保一致性）
      const hasWrongCover = !!(p.coverImage && (
        (p.name === '2026 春季新品发布会' && !p.coverImage.includes('event-2026-spring')) ||
        (p.name === '王小姐 个人写真' && !p.coverImage.includes('portrait-wang')) ||
        (p.name === '张晨 & 李薇 婚礼跟拍' && !p.coverImage.includes('samples'))
      ));

      const hasWrongLibrary = !!(p.imageLibrary && p.imageLibrary.length > 0 && (
        (p.name === '2026 春季新品发布会' && !p.imageLibrary[0].includes('event-2026-spring')) ||
        (p.name === '王小姐 个人写真' && !p.imageLibrary[0].includes('portrait-wang')) ||
        (p.name === '张晨 & 李薇 婚礼跟拍' && !p.imageLibrary[0].includes('samples'))
      ));

      const needsUpgrade = !p.imageLibrary || !p.coverImage || hasWrongCover || hasWrongLibrary;
      if (needsUpgrade) {
        ProjectManager.updateProject(p.id, {
          imageLibrary: upgrade.imageLibrary,
          coverImage: upgrade.coverImage
        });
      }
    });
  }

  function bindEvents() {
    $('#newProjectBtn').addEventListener('click', () => openModal());
    $('#emptyNewProjectBtn').addEventListener('click', () => openModal());
    $('#closeModalBtn').addEventListener('click', closeModal);
    $('#cancelModalBtn').addEventListener('click', closeModal);
    $('#submitProjectBtn').addEventListener('click', handleSubmitProject);

    $('#cancelConfirmBtn').addEventListener('click', closeConfirmModal);

    $$('.filter-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        $$('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentFilter = tab.dataset.filter;
        renderProjects();
      });
    });

    $('#searchInput').addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderProjects();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        closeConfirmModal();
      }
    });

    $('#projectModal .absolute').addEventListener('click', closeModal);
    $('#confirmModal .absolute').addEventListener('click', closeConfirmModal);
  }

  function getFilteredProjects() {
    let projects;
    
    if (searchQuery) {
      projects = ProjectManager.searchProjects(searchQuery);
      if (currentFilter !== 'all') {
        projects = projects.filter(p => p.status === currentFilter);
      }
    } else {
      projects = ProjectManager.getAllProjects(currentFilter);
    }
    
    return projects.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function renderProjects() {
    const grid = $('#projectsGrid');
    const emptyState = $('#emptyState');
    const projects = getFilteredProjects();

    if (projects.length === 0) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
      emptyState.classList.remove('hidden');
      emptyState.classList.add('flex');
      return;
    }

    grid.classList.remove('hidden');
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');

    grid.innerHTML = projects.map((project, index) => renderProjectCard(project, index)).join('');

    $$('.project-card').forEach(card => {
      const projectId = card.dataset.projectId;
      
      card.querySelector('.project-action-btn.primary').addEventListener('click', (e) => {
        e.stopPropagation();
        openProject(projectId);
      });
      
      card.querySelector('.action-edit').addEventListener('click', (e) => {
        e.stopPropagation();
        openModal(projectId);
      });
      
      card.querySelector('.action-archive').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleArchive(projectId);
      });
      
      card.querySelector('.action-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDelete(projectId);
      });
      
      card.addEventListener('click', () => openProject(projectId));
    });
  }

  function renderProjectCard(project, index) {
    const typeInfo = PROJECT_TYPES[project.type] || PROJECT_TYPES.other;
    const typeIconSvg = getTypeIconSvg(project.type);
    const coverClass = project.coverImage ? '' : `cover-${project.type}`;
    const tagsHtml = (project.tags && project.tags.length > 0) 
      ? `<div class="project-tags">${project.tags.slice(0, 3).map(t => `<span class="project-tag">${t}</span>`).join('')}</div>`
      : '';

    return `
      <div class="project-card" data-project-id="${project.id}" style="animation-delay: ${index * 50}ms;">
        <div class="project-cover ${coverClass}">
          ${project.coverImage ? `<img src="${project.coverImage}" alt="${project.name}">` : ''}
          
          <div class="project-type-badge type-badge type-badge-${project.type}">
            ${typeIconSvg}
            <span>${typeInfo.label}</span>
          </div>
          
          <div class="project-status-badge badge badge-${project.status}">
            ${STATUS_LABELS[project.status] || '未知'}
          </div>
          
          <div class="project-actions-overlay">
            <button class="project-action-btn primary">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              打开
            </button>
            <button class="project-action-btn action-edit">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
              编辑
            </button>
            <button class="project-action-btn action-archive">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="21 8 21 21 3 21 3 8"/>
                <rect x="1" y="3" width="22" height="5"/>
                <line x1="10" y1="12" x2="14" y2="12"/>
              </svg>
              ${project.status === 'archived' ? '取消归档' : '归档'}
            </button>
            <button class="project-action-btn danger action-delete">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
              删除
            </button>
          </div>
        </div>
        
        <div class="project-info">
          <h3 class="project-title">${project.name}</h3>
          <div class="project-client">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>${project.client || '未设置客户'}</span>
          </div>
          ${tagsHtml}
          <div class="project-stats">
            <div class="project-stat">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
              <strong>${project.photoCount}</strong>
              <span>张照片</span>
            </div>
            <div class="project-stat">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              <strong>${project.keepers}</strong>
              <span>精修</span>
            </div>
          </div>
          <div class="project-updated">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            <span>${formatDate(project.updatedAt)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function getTypeIconSvg(type) {
    const icons = {
      wedding: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
      portrait: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      event: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
      commercial: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
      other: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`
    };
    return icons[type] || icons.other;
  }

  function formatDate(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function updateStats() {
    const all = ProjectManager.getAllProjects('all');
    const active = ProjectManager.getAllProjects('active');
    const completed = ProjectManager.getAllProjects('completed');
    
    $('#totalCount').textContent = all.length;
    $('#activeCount').textContent = active.length;
    $('#completedCount').textContent = completed.length;
  }

  function openModal(projectId = null) {
    editingProjectId = projectId;
    const modal = $('#projectModal');
    const title = $('#modalTitle');
    const submitBtn = $('#submitProjectBtn');
    const statusField = $('#statusField');

    $('#projectForm').reset();
    $('#projectId').value = '';

    if (projectId) {
      const project = ProjectManager.getProject(projectId);
      if (project) {
        title.textContent = '编辑项目';
        submitBtn.textContent = '保存修改';
        $('#projectName').value = project.name;
        $('#clientName').value = project.client || '';
        $('#projectType').value = project.type;
        $('#projectTags').value = (project.tags || []).join(', ');
        $('#projectId').value = project.id;
        $('#projectStatus').value = project.status;
        statusField.classList.remove('hidden');
      }
    } else {
      title.textContent = '新建项目';
      submitBtn.textContent = '创建项目';
      statusField.classList.add('hidden');
    }

    // A11y: 保存当前焦点以便关闭时归还
    modalPreviouslyFocused = document.activeElement;

    // A11y: 添加 ARIA 属性
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'modalTitle');

    modal.classList.add('modal-visible');
    setTimeout(() => $('#projectName').focus(), 100);

    // A11y: Focus trap
    trapFocusInModal(modal);
  }

  function closeModal() {
    $('#projectModal').classList.remove('modal-visible');
    editingProjectId = null;

    // A11y: 焦点归还
    if (modalPreviouslyFocused && modalPreviouslyFocused.focus) {
      modalPreviouslyFocused.focus();
    }
    modalPreviouslyFocused = null;
  }

  /**
   * A11y: 在 Modal 内捕获 Tab 键焦点
   */
  function trapFocusInModal(modal) {
    if (!modal) return;
    const handler = (e) => {
      if (!modal.classList.contains('modal-visible')) {
        modal.removeEventListener('keydown', handler);
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = modal.querySelectorAll(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    modal.addEventListener('keydown', handler);
  }

  function handleSubmitProject() {
    const name = $('#projectName').value.trim();
    const client = $('#clientName').value.trim();
    const type = $('#projectType').value;
    const tagsInput = $('#projectTags').value.trim();
    const tags = tagsInput ? tagsInput.split(/[,，]/).map(t => t.trim()).filter(t => t) : [];
    
    if (!name) {
      if (window.UI && UI.showToast) {
        UI.showToast('请输入项目名称', 'warning');
      }
      $('#projectName').focus();
      return;
    }
    
    if (editingProjectId) {
      const status = $('#projectStatus').value;
      ProjectManager.updateProject(editingProjectId, { name, client, type, tags, status });
      if (window.UI && UI.showToast) {
        UI.showToast('项目已更新', 'success');
      }
    } else {
      ProjectManager.createProject({ name, client, type, tags });
      if (window.UI && UI.showToast) {
        UI.showToast('项目创建成功', 'success');
      }
    }
    
    closeModal();
    renderProjects();
    updateStats();
  }

  function openProject(projectId) {
    ProjectManager.setCurrentProject(projectId);
    if (window.UI && UI.showToast) {
      UI.showToast('正在打开项目...', 'info');
    }
    setTimeout(() => {
      window.location.href = 'culling.html';
    }, 300);
  }

  function toggleArchive(projectId) {
    const project = ProjectManager.getProject(projectId);
    if (!project) return;
    
    if (project.status === 'archived') {
      ProjectManager.unarchiveProject(projectId);
      if (window.UI && UI.showToast) {
        UI.showToast('项目已取消归档', 'success');
      }
    } else {
      ProjectManager.archiveProject(projectId);
      if (window.UI && UI.showToast) {
        UI.showToast('项目已归档', 'info');
      }
    }
    
    renderProjects();
    updateStats();
  }

  function confirmDelete(projectId) {
    const project = ProjectManager.getProject(projectId);
    if (!project) return;
    
    $('#confirmTitle').textContent = '确认删除';
    $('#confirmMessage').textContent = `确定要删除项目"${project.name}"吗？此操作无法撤销。`;
    $('#confirmActionBtn').textContent = '确认删除';
    $('#confirmActionBtn').style.background = 'var(--color-danger)';
    
    confirmCallback = () => {
      ProjectManager.deleteProject(projectId);
      if (window.UI && UI.showToast) {
        UI.showToast('项目已删除', 'success');
      }
      renderProjects();
      updateStats();
    };
    
    $('#confirmModal').classList.add('modal-visible');
  }

  function closeConfirmModal() {
    $('#confirmModal').classList.remove('modal-visible');
    confirmCallback = null;
  }

  $('#confirmActionBtn').addEventListener('click', () => {
    if (confirmCallback) {
      confirmCallback();
    }
    closeConfirmModal();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.renderProjects = renderProjects;
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.toggleArchive = toggleArchive;
  window.confirmDelete = confirmDelete;
  window.updateStats = updateStats;
})();
