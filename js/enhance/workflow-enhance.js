const WorkflowEnhance = (() => {
  let watermarkConfig = null;

  function init() {
    if (typeof WatermarkTool === 'undefined' || typeof ClientGallery === 'undefined') {
      console.warn('WorkflowEnhance: 依赖模块未加载');
    }
    injectWatermarkSection();
    injectClientGallerySection();
    initShortcuts();
  }

  function injectWatermarkSection() {
    const workflowMain = document.querySelector('.workflow-stages, .workflow-main, main');
    if (!workflowMain) return;

    const section = document.createElement('div');
    section.className = 'workflow-watermark-section detail-card';
    section.style.cssText = `
      margin: 16px 0;
      padding: 16px;
      background: var(--bg-secondary);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
    `;

    section.innerHTML = `
      <div class="section-title" style="margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
        <svg class="w-4 h-4 text-brand-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
        水印设置
      </div>
      <div style="display: flex; gap: 12px; align-items: flex-start;">
        <div style="flex: 1;">
          <div style="display: flex; gap: 8px; margin-bottom: 10px;">
            <button id="wmTypeText" class="wm-type-btn active" style="flex: 1; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--brand-accent); background: rgba(212, 212, 216, 0.1); color: var(--brand-accent); font-size: 12px; cursor: pointer;">文字水印</button>
            <button id="wmTypeImage" class="wm-type-btn" style="flex: 1; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--border-subtle); background: transparent; color: var(--text-secondary); font-size: 12px; cursor: pointer;">图片 Logo</button>
          </div>
          <div id="wmTextSection">
            <input type="text" id="wmText" value="© 摄影师工作室" placeholder="水印文字" style="width: 100%; padding: 6px 10px; border-radius: 6px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
              <div style="flex: 0 0 90px;">
                <label class="text-xs" style="color: var(--text-tertiary);">字号</label>
                <input type="range" id="wmSize" min="12" max="72" value="24" style="width: 100%; accent-color: var(--brand-accent);">
              </div>
              <div style="flex: 0 0 90px;">
                <label class="text-xs" style="color: var(--text-tertiary);">不透明度</label>
                <input type="range" id="wmOpacity" min="10" max="100" value="60" style="width: 100%; accent-color: var(--brand-accent);">
              </div>
              <div style="flex: 1; min-width: 0;">
                <label class="text-xs" style="color: var(--text-tertiary); display: block; margin-bottom: 4px;">位置</label>
                <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px;" id="wmPositionGrid">
                  <button data-pos="top-left" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">上左</button>
                  <button data-pos="top-center" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">上中</button>
                  <button data-pos="top-right" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">上右</button>
                  <button data-pos="middle-left" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">左中</button>
                  <button data-pos="center" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">居中</button>
                  <button data-pos="middle-right" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">右中</button>
                  <button data-pos="bottom-left" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">下左</button>
                  <button data-pos="bottom-center" class="wm-pos-btn" style="height: 26px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);">下中</button>
                  <button data-pos="bottom-right" class="wm-pos-btn active" style="height: 26px; border-radius: 4px; border: 1px solid var(--brand-accent); background: rgba(212, 212, 216, 0.1); cursor: pointer; font-size: 10px; color: var(--brand-accent);">下右</button>
                  <div style="height: 26px;"></div>
                </div>
              </div>
            </div>
          </div>
          <div id="wmImageSection" style="display: none;">
            <div style="border: 2px dashed var(--border-subtle); border-radius: 8px; padding: 16px; text-align: center; cursor: pointer;" id="wmImageUpload">
              <svg class="w-8 h-8 mx-auto mb-2" style="color: var(--text-tertiary);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <p class="text-xs" style="color: var(--text-tertiary);">点击上传 Logo</p>
              <p class="text-xs" style="color: var(--text-tertiary); opacity: 0.7;">支持 PNG (透明背景)</p>
            </div>
            <input type="file" id="wmImageInput" accept="image/png,image/jpeg" style="display: none;">
            <div style="margin-top: 8px;">
              <label class="text-xs" style="color: var(--text-tertiary);">缩放比例</label>
              <input type="range" id="wmImageScale" min="5" max="50" value="15" style="width: 100%; accent-color: var(--brand-accent);">
            </div>
          </div>
        </div>
        <div style="width: 140px;">
          <div class="text-xs" style="color: var(--text-tertiary); margin-bottom: 6px;">预览</div>
          <div id="wmPreview" style="aspect-ratio: 3/2; border-radius: 6px; background: linear-gradient(135deg, #3a3530, #2a2520); position: relative; overflow: hidden;">
            <div id="wmPreviewText" style="position: absolute; right: 8px; bottom: 6px; font-size: 10px; color: rgba(255,255,255,0.6); font-weight: 500;">© 摄影师工作室</div>
          </div>
        </div>
      </div>
      <div style="margin-top: 12px; display: flex; align-items: center; gap: 8px;">
        <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; color: var(--text-secondary);">
          <input type="checkbox" id="wmEnabled" checked style="accent-color: var(--brand-accent);">
          导出时添加水印
        </label>
        <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; color: var(--text-secondary); margin-left: 16px;">
          <input type="checkbox" id="wmTile" style="accent-color: var(--brand-accent);">
          平铺模式
        </label>
      </div>
    `;

    const target = document.querySelector('.workflow-stages') || document.querySelector('main .mx-auto');
    if (target) {
      target.appendChild(section);
    } else {
      document.querySelector('main').appendChild(section);
    }

    setupWatermarkInteractions(section);
  }

  function setupWatermarkInteractions(section) {
    const textBtn = section.querySelector('#wmTypeText');
    const imageBtn = section.querySelector('#wmTypeImage');
    const textSection = section.querySelector('#wmTextSection');
    const imageSection = section.querySelector('#wmImageSection');
    const previewText = section.querySelector('#wmPreviewText');

    textBtn.addEventListener('click', () => {
      textBtn.classList.add('active');
      textBtn.style.borderColor = 'var(--brand-accent)';
      textBtn.style.background = 'rgba(212, 212, 216, 0.1)';
      textBtn.style.color = 'var(--brand-accent)';
      imageBtn.classList.remove('active');
      imageBtn.style.borderColor = 'var(--border-subtle)';
      imageBtn.style.background = 'transparent';
      imageBtn.style.color = 'var(--text-secondary)';
      textSection.style.display = 'block';
      imageSection.style.display = 'none';
      previewText.style.display = 'block';
    });

    imageBtn.addEventListener('click', () => {
      imageBtn.classList.add('active');
      imageBtn.style.borderColor = 'var(--brand-accent)';
      imageBtn.style.background = 'rgba(212, 212, 216, 0.1)';
      imageBtn.style.color = 'var(--brand-accent)';
      textBtn.classList.remove('active');
      textBtn.style.borderColor = 'var(--border-subtle)';
      textBtn.style.background = 'transparent';
      textBtn.style.color = 'var(--text-secondary)';
      imageSection.style.display = 'block';
      textSection.style.display = 'none';
      previewText.style.display = 'none';
    });

    const wmText = section.querySelector('#wmText');
    const wmSize = section.querySelector('#wmSize');
    const wmOpacity = section.querySelector('#wmOpacity');

    function updatePreview() {
      const text = wmText.value;
      const size = parseInt(wmSize.value);
      const opacity = parseInt(wmOpacity.value) / 100;
      previewText.textContent = text;
      previewText.style.fontSize = (size * 0.3) + 'px';
      previewText.style.opacity = opacity;
    }

    wmText.addEventListener('input', updatePreview);
    wmSize.addEventListener('input', updatePreview);
    wmOpacity.addEventListener('input', updatePreview);

    const posBtns = section.querySelectorAll('.wm-pos-btn');
    posBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        posBtns.forEach(b => {
          b.classList.remove('active');
          b.style.borderColor = 'var(--border-subtle)';
          b.style.background = 'var(--bg-tertiary)';
          b.style.color = 'var(--text-tertiary)';
        });
        btn.classList.add('active');
        btn.style.borderColor = 'var(--brand-accent)';
        btn.style.background = 'rgba(212, 212, 216, 0.1)';
        btn.style.color = 'var(--brand-accent)';

        const pos = btn.dataset.pos;
        const posMap = {
          'top-left': { top: '6px', left: '8px', right: 'auto', bottom: 'auto' },
          'top-center': { top: '6px', left: '50%', right: 'auto', bottom: 'auto', transform: 'translateX(-50%)' },
          'top-right': { top: '6px', right: '8px', left: 'auto', bottom: 'auto' },
          'middle-left': { top: '50%', left: '8px', right: 'auto', bottom: 'auto', transform: 'translateY(-50%)' },
          'center': { top: '50%', left: '50%', right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)' },
          'middle-right': { top: '50%', right: '8px', left: 'auto', bottom: 'auto', transform: 'translateY(-50%)' },
          'bottom-left': { bottom: '6px', left: '8px', right: 'auto', top: 'auto' },
          'bottom-center': { bottom: '6px', left: '50%', right: 'auto', top: 'auto', transform: 'translateX(-50%)' },
          'bottom-right': { bottom: '6px', right: '8px', left: 'auto', top: 'auto' }
        };
        const styles = posMap[pos] || {};
        Object.assign(previewText.style, styles);
      });
    });

    const uploadArea = section.querySelector('#wmImageUpload');
    const fileInput = section.querySelector('#wmImageInput');
    if (uploadArea && fileInput) {
      uploadArea.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          showToast('Logo 已上传');
        }
      });
    }
  }

  function injectClientGallerySection() {
    const workflowMain = document.querySelector('.workflow-stages') || document.querySelector('main .mx-auto');
    if (!workflowMain) return;

    const section = document.createElement('div');
    section.className = 'client-gallery-section detail-card';
    section.style.cssText = `
      margin: 16px 0;
      padding: 16px;
      background: var(--bg-secondary);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
    `;

    section.innerHTML = `
      <div class="section-title" style="margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
        <svg class="w-4 h-4 text-brand-green" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        客户选片导出
      </div>
      <p class="text-xs" style="color: var(--text-tertiary); margin-bottom: 12px;">
        生成可分享给客户的选片页面，支持客户在线选片、标记喜欢、添加评论
      </p>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div>
          <label class="text-xs" style="color: var(--text-tertiary); display: block; margin-bottom: 4px;">项目名称</label>
          <input type="text" id="cgProjectName" value="张晨 & 李薇 婚礼" placeholder="项目名称" style="width: 100%; padding: 6px 10px; border-radius: 6px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px;">
        </div>
        <div>
          <label class="text-xs" style="color: var(--text-tertiary); display: block; margin-bottom: 4px;">客户名称</label>
          <input type="text" id="cgClientName" value="李薇女士" placeholder="客户名称" style="width: 100%; padding: 6px 10px; border-radius: 6px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px;">
        </div>
      </div>
      <div style="display: flex; gap: 12px; margin-bottom: 12px;">
        <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; color: var(--text-secondary);">
          <input type="checkbox" id="cgPassword" style="accent-color: var(--brand-accent);">
          密码保护
        </label>
        <input type="text" id="cgPasswordValue" placeholder="设置密码" disabled style="flex: 1; padding: 4px 8px; border-radius: 4px; background: var(--bg-tertiary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 12px; opacity: 0.5;">
        <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; color: var(--text-secondary);">
          <input type="checkbox" id="cgWatermark" checked style="accent-color: var(--brand-accent);">
          显示水印
        </label>
      </div>
      <div style="display: flex; gap: 8px;">
        <button id="cgExportBtn" style="flex: 1; padding: 8px 16px; border-radius: 8px; background: var(--brand-accent); color: var(--brand-dark); border: none; font-size: 13px; font-weight: 500; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          导出客户选片页面
        </button>
        <button id="cgImportBtn" style="padding: 8px 16px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-secondary); border: 1px solid var(--border-subtle); font-size: 13px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          导入选片结果
        </button>
        <input type="file" id="cgImportInput" accept=".json" style="display: none;">
      </div>
    `;

    workflowMain.appendChild(section);

    const exportBtn = section.querySelector('#cgExportBtn');
    const importBtn = section.querySelector('#cgImportBtn');
    const importInput = section.querySelector('#cgImportInput');
    const passwordCb = section.querySelector('#cgPassword');
    const passwordInput = section.querySelector('#cgPasswordValue');

    passwordCb.addEventListener('change', () => {
      passwordInput.disabled = !passwordCb.checked;
      passwordInput.style.opacity = passwordCb.checked ? '1' : '0.5';
    });

    function updateClientGalleryFromProject(project) {
      if (!project) return;
      
      const projectNameInput = section.querySelector('#cgProjectName');
      const clientNameInput = section.querySelector('#cgClientName');
      
      if (projectNameInput) projectNameInput.value = project.name || '';
      if (clientNameInput) clientNameInput.value = project.client || '';
      
      if (passwordCb) passwordCb.checked = false;
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.disabled = true;
        passwordInput.style.opacity = '0.5';
      }
    }

    if (window.ProjectManager) {
      const project = ProjectManager.getCurrentProject();
      updateClientGalleryFromProject(project);
    }

    document.addEventListener('projectchanged', (e) => {
      updateClientGalleryFromProject(e.detail.project);
    });

    exportBtn.addEventListener('click', () => {
      if (typeof ClientGallery === 'undefined') {
        showToast('客户画廊模块未加载');
        return;
      }

      const projectName = section.querySelector('#cgProjectName').value;
      const clientName = section.querySelector('#cgClientName').value;
      const usePassword = passwordCb.checked;
      const password = passwordInput.value;
      const showWatermark = section.querySelector('#cgWatermark').checked;

      let photos = [];
      
      if (window.selectedFiles && selectedFiles.length > 0) {
        photos = selectedFiles.slice(0, 20).map((f, i) => ({
          id: 'photo-' + (i + 1),
          src: f.previewUrl || (f.url ? f.url : URL.createObjectURL(f)),
          filename: f.name || f.filename || 'photo-' + String(i + 1).padStart(2, '0') + '.jpg',
          thumbnail: f.previewUrl || (f.url ? f.url : URL.createObjectURL(f))
        }));
      } else if (window.ProjectImages && window.ProjectManager) {
        const project = ProjectManager.getCurrentProject();
        if (project && project.imageLibrary && project.imageLibrary.length > 0) {
          photos = project.imageLibrary.slice(0, 20).map((src, i) => ({
            id: 'photo-' + (i + 1),
            src: src,
            filename: 'photo-' + String(i + 1).padStart(2, '0') + '.jpg',
            thumbnail: src
          }));
        }
      }

      if (photos.length === 0) {
        photos = Array.from({ length: 12 }, (_, i) => ({
          id: 'photo-' + (i + 1),
          src: '../assets/samples/photo-' + String(i + 1).padStart(2, '0') + '.png',
          filename: 'DSC_' + String(4521 + i).padStart(4, '0') + '.RAW',
          thumbnail: '../assets/samples/photo-' + String(i + 1).padStart(2, '0') + '.png'
        }));
      }

      ClientGallery.downloadGallery(photos, {
        projectName,
        clientName,
        password: usePassword ? password : '',
        showWatermark,
        watermarkText: '© 摄影师工作室'
      }, projectName + '-客户选片.html');

      showToast('客户选片页面已生成下载');
    });

    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const result = ClientGallery.importResults(ev.target.result);
          const count = Object.keys(result.selections || {}).length;
          showToast(`已导入 ${count} 张选片结果`);
        } catch (err) {
          showToast('导入失败：文件格式错误');
        }
      };
      reader.readAsText(file);
    });
  }

  function initShortcuts() {
    if (typeof ShortcutManager === 'undefined') return;
    ShortcutManager.setScope('workflow');
  }

  function showToast(message) {
    let toast = document.getElementById('enhanceToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'enhanceToast';
      toast.style.cssText = `
        position: fixed; top: 80px; left: 50%; transform: translateX(-50%);
        background: var(--bg-elevated); color: var(--text-primary);
        padding: 8px 16px; border-radius: 8px;
        border: 1px solid var(--border-subtle);
        font-size: 13px; z-index: 1000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        opacity: 0; transition: opacity 0.2s ease;
        pointer-events: none;
      `;
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = '0';
    }, 2000);
  }

  return {
    init
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  if (window.location.pathname.includes('workflow')) {
    setTimeout(() => WorkflowEnhance.init(), 100);
  }
});
