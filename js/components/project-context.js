/**
 * AI Photo Studio - Project Context Component
 * 项目上下文下拉组件：在所有业务页面顶部显示当前项目，支持快速切换
 */

const ProjectContext = (() => {
  const STATUS_LABELS = {
    active: '进行中',
    completed: '已完成',
    archived: '已归档'
  };

  function init() {
    if (!window.ProjectManager) {
      console.warn('ProjectManager not loaded, skipping ProjectContext init');
      return;
    }

    ProjectManager.init();
    render();
    bindEvents();

    window.addEventListener('storage', (e) => {
      if (e.key === 'ai-studio-current-project-v1' || e.key === 'ai-studio-projects-v1') {
        updateDisplay();
      }
    });

    if (ProjectManager.subscribe) {
      ProjectManager.subscribe(() => {
        updateDisplay();
      });
    }
  }

  function render() {
    const container = document.getElementById('projectContext');
    if (!container) return;

    container.classList.remove('hidden');
    updateDisplay();
  }

  function updateDisplay() {
    const ctxName = document.querySelector('#projectContext .project-context-name');
    const ctxStatus = document.getElementById('projectContextStatus');

    if (!ctxName || !ctxStatus || !window.ProjectManager) return;

    const current = ProjectManager.getCurrentProject();
    if (current) {
      ctxName.textContent = current.name;
      ctxStatus.textContent = STATUS_LABELS[current.status] || '未知';
      ctxStatus.className = 'project-context-status text-[10px] px-1.5 py-0.5 rounded-full font-medium badge badge-' + current.status;
    } else {
      ctxName.textContent = '未选择项目';
      ctxStatus.textContent = '请选择';
      ctxStatus.className = 'project-context-status text-[10px] px-1.5 py-0.5 rounded-full font-medium badge badge-archived';
    }
  }

  function bindEvents() {
    const ctxBtn = document.getElementById('projectContextBtn');
    const ctxMenu = document.getElementById('projectContextMenu');
    const manageBtn = document.getElementById('manageAllProjectsBtn');

    if (ctxBtn && ctxMenu) {
      ctxBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = ctxMenu.classList.contains('open');
        closeAllDropdowns();
        if (!isOpen) {
          renderRecentProjects();
          ctxMenu.classList.add('open');
        }
      });

      // 修复：使用 mousedown 而不是 click，避免事件顺序问题
      // mousedown 先于 click 触发，确保按钮点击后菜单先打开
      document.addEventListener('mousedown', (e) => {
        if (!ctxMenu.contains(e.target)) {
          ctxMenu.classList.remove('open');
        }
      });

      ctxMenu.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }

    if (manageBtn) {
      manageBtn.addEventListener('click', () => {
        ctxMenu.classList.remove('open');
        window.location.href = 'projects.html';
      });
    }
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.project-context-menu.open').forEach(m => {
      m.classList.remove('open');
    });
  }

  function switchProject(projectId) {
    if (!window.ProjectManager) return;

    const oldProject = ProjectManager.getCurrentProject();
    const oldProjectId = oldProject ? oldProject.id : null;
    
    ProjectManager.setCurrentProject(projectId);
    updateDisplay();
    document.getElementById('projectContextMenu')?.classList.remove('open');

    const project = ProjectManager.getProject(projectId);
    if (project && window.StateManager) {
      StateManager.init();
      StateManager.applyProjectSettings(project);
    }

    if (oldProjectId !== projectId) {
      const event = new CustomEvent('projectchanged', {
        detail: { project, previousProject: oldProject }
      });
      document.dispatchEvent(event);
    }

    if (window.UI && UI.showToast && project) {
      UI.showToast(`已切换到项目: ${project.name}`, 'success');
    }
  }

  function renderRecentProjects() {
    const list = document.getElementById('recentProjectsList');
    if (!list || !window.ProjectManager) return;

    const projects = ProjectManager.getAllProjects('all')
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 5);

    const current = ProjectManager.getCurrentProject();

    list.innerHTML = projects.map(p => `
      <div class="recent-project-item ${current && current.id === p.id ? 'active' : ''}" data-project-id="${p.id}">
        <div class="recent-project-cover"${p.coverImage ? ` style="background-image: url('${p.coverImage}')"` : ` style="background-image: var(--cover-gradient-${p.type || 'other'})"`}></div>
        <div class="recent-project-info">
          <div class="recent-project-name">${p.name}</div>
          <div class="recent-project-client">${p.client || '未设置客户'} · ${p.photoCount || 0} 张照片</div>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('.recent-project-item').forEach(item => {
      item.addEventListener('click', () => {
        const projectId = item.dataset.projectId;
        switchProject(projectId);
      });
    });
  }

  return {
    init,
    updateDisplay,
    switchProject
  };
})();

window.ProjectContext = ProjectContext;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => ProjectContext.init());
} else {
  ProjectContext.init();
}
