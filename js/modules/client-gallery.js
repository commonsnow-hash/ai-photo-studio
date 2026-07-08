/**
 * AI Photo Studio - Client Gallery Module
 * 客户选片导出模块：生成单文件HTML选片页面、选片结果导入导出
 */

const ClientGallery = (() => {

  const DEFAULT_OPTIONS = {
    projectName: '未命名项目',
    clientName: '客户',
    password: '',
    showWatermark: false,
    allowDownload: false,
    watermarkText: ''
  };

  // =====================
  // 图片转 Base64
  // =====================
  async function imageToBase64(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        try {
          const dataUrl = canvas.toDataURL('image/png');
          resolve(dataUrl);
        } catch (e) {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    });
  }

  async function thumbnailToBase64(src, maxSize = 800) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > h && w > maxSize) {
          h = (h / w) * maxSize;
          w = maxSize;
        } else if (h > maxSize) {
          w = (w / h) * maxSize;
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        } catch (e) {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    });
  }

  // =====================
  // 生成内嵌 CSS
  // =====================
  function generateGalleryCSS(options) {
    return `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    background: #0d0d0d;
    color: #f5f5f5;
    min-height: 100vh;
  }

  /* 密码屏 */
  .password-screen {
    position: fixed;
    inset: 0;
    background: #0d0d0d;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  }
  .password-box {
    text-align: center;
    padding: 40px;
    background: #1a1a1a;
    border-radius: 12px;
    border: 1px solid #2a2a2a;
    max-width: 400px;
    width: 90%;
  }
  .password-box h2 {
    font-size: 18px;
    margin-bottom: 8px;
    font-weight: 500;
  }
  .password-box p {
    font-size: 13px;
    color: #888;
    margin-bottom: 24px;
  }
  .password-box input {
    width: 100%;
    padding: 12px 16px;
    background: #0d0d0d;
    border: 1px solid #333;
    border-radius: 8px;
    color: #f5f5f5;
    font-size: 14px;
    outline: none;
    margin-bottom: 16px;
  }
  .password-box input:focus {
    border-color: #d4a574;
  }
  .password-box button {
    width: 100%;
    padding: 12px;
    background: #d4a574;
    border: none;
    border-radius: 8px;
    color: #fff;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .password-box button:hover {
    opacity: 0.9;
  }
  .password-error {
    color: #dc2626;
    font-size: 12px;
    margin-top: 8px;
    display: none;
  }

  /* 顶部工具栏 */
  .gallery-header {
    position: sticky;
    top: 0;
    z-index: 100;
    background: rgba(13, 13, 13, 0.95);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid #1f1f1f;
    padding: 16px 24px;
  }
  .gallery-header-inner {
    max-width: 1600px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    flex-wrap: wrap;
  }
  .gallery-title {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .gallery-title h1 {
    font-size: 16px;
    font-weight: 600;
  }
  .gallery-title .subtitle {
    font-size: 12px;
    color: #888;
  }
  .gallery-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .gallery-stats {
    display: flex;
    align-items: center;
    gap: 16px;
    font-size: 13px;
    color: #aaa;
  }
  .gallery-stats .liked-count {
    color: #dc2626;
    font-weight: 500;
  }
  .progress-bar {
    width: 120px;
    height: 4px;
    background: #2a2a2a;
    border-radius: 2px;
    overflow: hidden;
  }
  .progress-bar-fill {
    height: 100%;
    background: #d4a574;
    transition: width 0.3s ease;
    border-radius: 2px;
  }
  .btn {
    padding: 8px 16px;
    border: 1px solid #333;
    background: #1a1a1a;
    color: #f5f5f5;
    border-radius: 6px;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .btn:hover {
    border-color: #555;
    background: #222;
  }
  .btn-primary {
    background: #d4a574;
    border-color: #d4a574;
    color: #fff;
  }
  .btn-primary:hover {
    background: #c49464;
    border-color: #c49464;
  }

  /* Masonry 网格 */
  .gallery-grid {
    max-width: 1600px;
    margin: 24px auto;
    padding: 0 24px;
    column-count: 4;
    column-gap: 12px;
  }
  @media (max-width: 1200px) {
    .gallery-grid { column-count: 3; }
  }
  @media (max-width: 768px) {
    .gallery-grid { column-count: 2; }
  }
  @media (max-width: 480px) {
    .gallery-grid { column-count: 1; }
  }
  .gallery-item {
    break-inside: avoid;
    margin-bottom: 12px;
    position: relative;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    background: #1a1a1a;
    transition: transform 0.2s;
  }
  .gallery-item:hover {
    transform: translateY(-2px);
  }
  .gallery-item img {
    width: 100%;
    display: block;
    -webkit-user-drag: none;
    user-select: none;
  }
  .gallery-item-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 50%);
    opacity: 0;
    transition: opacity 0.2s;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px;
  }
  .gallery-item:hover .gallery-item-overlay {
    opacity: 1;
  }
  .photo-number {
    align-self: flex-end;
    background: rgba(0,0,0,0.6);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 500;
  }
  .item-actions {
    display: flex;
    gap: 8px;
  }
  .item-action-btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: none;
    background: rgba(255,255,255,0.9);
    color: #333;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    transition: transform 0.2s;
  }
  .item-action-btn:hover {
    transform: scale(1.1);
  }
  .item-action-btn.active {
    background: #dc2626;
    color: #fff;
  }
  .item-status-badge {
    position: absolute;
    top: 8px;
    left: 8px;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
  }
  .status-liked {
    background: #dc2626;
    color: #fff;
  }
  .status-review {
    background: #ffb74d;
    color: #333;
  }

  /* 水印 */
  .watermark-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255,255,255,0.15);
    font-size: 24px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 4px;
    transform: rotate(-30deg);
    white-space: nowrap;
  }

  /* Lightbox */
  .lightbox {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.95);
    z-index: 1000;
    display: none;
    align-items: center;
    justify-content: center;
  }
  .lightbox.active {
    display: flex;
  }
  .lightbox-close {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 40px;
    height: 40px;
    border: none;
    background: rgba(255,255,255,0.1);
    color: #fff;
    border-radius: 50%;
    cursor: pointer;
    font-size: 20px;
    z-index: 10;
  }
  .lightbox-close:hover {
    background: rgba(255,255,255,0.2);
  }
  .lightbox-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 50px;
    height: 50px;
    border: none;
    background: rgba(255,255,255,0.1);
    color: #fff;
    border-radius: 50%;
    cursor: pointer;
    font-size: 24px;
    z-index: 10;
  }
  .lightbox-nav:hover {
    background: rgba(255,255,255,0.2);
  }
  .lightbox-prev { left: 20px; }
  .lightbox-next { right: 20px; }
  .lightbox-content {
    max-width: 90vw;
    max-height: 80vh;
    position: relative;
  }
  .lightbox-content img {
    max-width: 100%;
    max-height: 80vh;
    display: block;
    -webkit-user-drag: none;
    user-select: none;
  }
  .lightbox-info {
    position: absolute;
    bottom: -60px;
    left: 0;
    right: 0;
    text-align: center;
    color: #aaa;
    font-size: 14px;
  }
  .lightbox-actions {
    position: absolute;
    bottom: -120px;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    gap: 12px;
  }
  .lightbox-action-btn {
    padding: 10px 20px;
    border: 1px solid #444;
    background: #1a1a1a;
    color: #f5f5f5;
    border-radius: 8px;
    font-size: 13px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all 0.2s;
  }
  .lightbox-action-btn:hover {
    border-color: #666;
    background: #222;
  }
  .lightbox-action-btn.active {
    background: #dc2626;
    border-color: #dc2626;
    color: #fff;
  }

  /* 评论弹窗 */
  .comment-modal {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.8);
    z-index: 2000;
    display: none;
    align-items: center;
    justify-content: center;
  }
  .comment-modal.active {
    display: flex;
  }
  .comment-box {
    background: #1a1a1a;
    border-radius: 12px;
    padding: 24px;
    max-width: 500px;
    width: 90%;
    border: 1px solid #2a2a2a;
  }
  .comment-box h3 {
    font-size: 16px;
    margin-bottom: 16px;
  }
  .comment-box textarea {
    width: 100%;
    min-height: 120px;
    padding: 12px;
    background: #0d0d0d;
    border: 1px solid #333;
    border-radius: 8px;
    color: #f5f5f5;
    font-size: 14px;
    resize: vertical;
    outline: none;
    margin-bottom: 16px;
    font-family: inherit;
  }
  .comment-box textarea:focus {
    border-color: #d4a574;
  }
  .comment-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  /* 底部导出栏 */
  .export-bar {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: rgba(13, 13, 13, 0.95);
    backdrop-filter: blur(10px);
    border-top: 1px solid #1f1f1f;
    padding: 12px 24px;
    z-index: 100;
  }
  .export-bar-inner {
    max-width: 1600px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .export-summary {
    font-size: 13px;
    color: #aaa;
  }
  .export-summary strong {
    color: #d4a574;
  }
  .export-actions {
    display: flex;
    gap: 12px;
  }

  body {
    padding-bottom: 80px;
  }
`;
  }

  // =====================
  // 生成内嵌 JS
  // =====================
  function generateGalleryJS(photos, options) {
    const photosJson = JSON.stringify(photos);
    const optionsJson = JSON.stringify(options);

    return `
(function() {
  var photos = ${photosJson};
  var options = ${optionsJson};
  var selections = {};

  // 初始化选片状态
  photos.forEach(function(p) {
    selections[p.id] = { status: 'disliked', comment: '' };
  });

  // DOM 元素
  var grid, lightbox, lightboxImg, currentIndex, commentModal, commentTextarea, currentCommentPhotoId;

  // 密码验证
  function initPassword() {
    if (!options.password) {
      document.querySelector('.password-screen').style.display = 'none';
      initGallery();
      return;
    }
    var input = document.getElementById('passwordInput');
    var btn = document.getElementById('passwordBtn');
    var error = document.getElementById('passwordError');

    function verify() {
      if (input.value === options.password) {
        document.querySelector('.password-screen').style.display = 'none';
        initGallery();
      } else {
        error.style.display = 'block';
        input.value = '';
      }
    }
    btn.addEventListener('click', verify);
    input.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') verify();
    });
  }

  // 初始化画廊
  function initGallery() {
    grid = document.getElementById('galleryGrid');
    lightbox = document.getElementById('lightbox');
    lightboxImg = document.getElementById('lightboxImg');
    commentModal = document.getElementById('commentModal');
    commentTextarea = document.getElementById('commentTextarea');

    renderGrid();
    updateStats();
    bindEvents();
  }

  // 渲染网格
  function renderGrid() {
    grid.innerHTML = '';
    photos.forEach(function(photo, index) {
      var item = document.createElement('div');
      item.className = 'gallery-item';
      item.dataset.id = photo.id;
      item.dataset.index = index;

      var img = document.createElement('img');
      img.src = photo.thumbnail || photo.src;
      img.alt = photo.filename || '照片 ' + (index + 1);
      img.draggable = false;

      var overlay = document.createElement('div');
      overlay.className = 'gallery-item-overlay';

      var photoNum = document.createElement('div');
      photoNum.className = 'photo-number';
      photoNum.textContent = '#' + (index + 1);

      var actions = document.createElement('div');
      actions.className = 'item-actions';

      var likeBtn = document.createElement('button');
      likeBtn.className = 'item-action-btn like-btn';
      likeBtn.innerHTML = '❤️';
      likeBtn.title = '喜欢';
      likeBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleLike(photo.id);
      });

      var reviewBtn = document.createElement('button');
      reviewBtn.className = 'item-action-btn review-btn';
      reviewBtn.innerHTML = '✏️';
      reviewBtn.title = '需修改';
      reviewBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleReview(photo.id);
      });

      var commentBtn = document.createElement('button');
      commentBtn.className = 'item-action-btn comment-btn';
      commentBtn.innerHTML = '💬';
      commentBtn.title = '评论';
      commentBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        openComment(photo.id);
      });

      actions.appendChild(likeBtn);
      actions.appendChild(reviewBtn);
      actions.appendChild(commentBtn);

      overlay.appendChild(photoNum);
      overlay.appendChild(actions);

      var statusBadge = document.createElement('div');
      statusBadge.className = 'item-status-badge';
      statusBadge.style.display = 'none';

      if (options.showWatermark && options.watermarkText) {
        var watermark = document.createElement('div');
        watermark.className = 'watermark-overlay';
        watermark.textContent = options.watermarkText;
        item.appendChild(watermark);
      }

      item.appendChild(img);
      item.appendChild(overlay);
      item.appendChild(statusBadge);

      item.addEventListener('click', function() {
        openLightbox(index);
      });

      grid.appendChild(item);
    });

    updateItemStatuses();
  }

  // 更新所有项目状态
  function updateItemStatuses() {
    var items = grid.querySelectorAll('.gallery-item');
    items.forEach(function(item) {
      var id = item.dataset.id;
      var sel = selections[id];
      var likeBtn = item.querySelector('.like-btn');
      var reviewBtn = item.querySelector('.review-btn');
      var badge = item.querySelector('.item-status-badge');

      likeBtn.classList.toggle('active', sel.status === 'liked');
      reviewBtn.classList.toggle('active', sel.status === 'review');

      if (sel.status === 'liked') {
        badge.textContent = '已选';
        badge.className = 'item-status-badge status-liked';
        badge.style.display = 'block';
      } else if (sel.status === 'review') {
        badge.textContent = '修改';
        badge.className = 'item-status-badge status-review';
        badge.style.display = 'block';
      } else {
        badge.style.display = 'none';
      }
    });
  }

  // 切换喜欢
  function toggleLike(photoId) {
    var sel = selections[photoId];
    sel.status = sel.status === 'liked' ? 'disliked' : 'liked';
    updateItemStatuses();
    updateStats();
    updateLightboxActions();
  }

  // 切换修改
  function toggleReview(photoId) {
    var sel = selections[photoId];
    sel.status = sel.status === 'review' ? 'disliked' : 'review';
    updateItemStatuses();
    updateStats();
    updateLightboxActions();
  }

  // 打开评论
  function openComment(photoId) {
    currentCommentPhotoId = photoId;
    commentTextarea.value = selections[photoId].comment || '';
    commentModal.classList.add('active');
    setTimeout(function() { commentTextarea.focus(); }, 100);
  }

  // 保存评论
  function saveComment() {
    if (currentCommentPhotoId) {
      selections[currentCommentPhotoId].comment = commentTextarea.value;
    }
    commentModal.classList.remove('active');
    currentCommentPhotoId = null;
  }

  // 关闭评论
  function closeComment() {
    commentModal.classList.remove('active');
    currentCommentPhotoId = null;
  }

  // 更新统计
  function updateStats() {
    var liked = 0;
    var review = 0;
    photos.forEach(function(p) {
      if (selections[p.id].status === 'liked') liked++;
      if (selections[p.id].status === 'review') review++;
    });

    var likedEl = document.getElementById('likedCount');
    var reviewEl = document.getElementById('reviewCount');
    var totalEl = document.getElementById('totalCount');
    var progressEl = document.getElementById('progressFill');

    if (likedEl) likedEl.textContent = liked;
    if (reviewEl) reviewEl.textContent = review;
    if (totalEl) totalEl.textContent = photos.length;
    if (progressEl) {
      var percent = (liked / photos.length) * 100;
      progressEl.style.width = percent + '%';
    }

    var summaryLiked = document.getElementById('summaryLiked');
    var summaryReview = document.getElementById('summaryReview');
    var summaryTotal = document.getElementById('summaryTotal');
    if (summaryLiked) summaryLiked.textContent = liked;
    if (summaryReview) summaryReview.textContent = review;
    if (summaryTotal) summaryTotal.textContent = photos.length;
  }

  // 全部喜欢
  function likeAll() {
    photos.forEach(function(p) {
      selections[p.id].status = 'liked';
    });
    updateItemStatuses();
    updateStats();
    updateLightboxActions();
  }

  // 全部取消
  function clearAll() {
    photos.forEach(function(p) {
      selections[p.id].status = 'disliked';
    });
    updateItemStatuses();
    updateStats();
    updateLightboxActions();
  }

  // Lightbox
  function openLightbox(index) {
    currentIndex = index;
    var photo = photos[index];
    lightboxImg.src = photo.src;
    lightboxImg.alt = photo.filename || '照片 ' + (index + 1);
    document.getElementById('lightboxInfo').textContent = '#' + (index + 1) + ' / ' + photos.length;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
    updateLightboxActions();
  }

  function closeLightbox() {
    lightbox.classList.remove('active');
    document.body.style.overflow = '';
  }

  function prevPhoto() {
    if (currentIndex > 0) {
      openLightbox(currentIndex - 1);
    }
  }

  function nextPhoto() {
    if (currentIndex < photos.length - 1) {
      openLightbox(currentIndex + 1);
    }
  }

  function updateLightboxActions() {
    if (!lightbox.classList.contains('active')) return;
    var photo = photos[currentIndex];
    var sel = selections[photo.id];

    var likeBtn = document.getElementById('lightboxLikeBtn');
    var reviewBtn = document.getElementById('lightboxReviewBtn');

    if (likeBtn) likeBtn.classList.toggle('active', sel.status === 'liked');
    if (reviewBtn) reviewBtn.classList.toggle('active', sel.status === 'review');
  }

  // 导出结果
  function exportResults() {
    var result = {
      projectName: options.projectName,
      clientName: options.clientName,
      exportedAt: Date.now(),
      selections: selections
    };
    var json = JSON.stringify(result, null, 2);
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (options.projectName || 'gallery') + '-selections.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  // 绑定事件
  function bindEvents() {
    document.getElementById('likeAllBtn').addEventListener('click', likeAll);
    document.getElementById('clearAllBtn').addEventListener('click', clearAll);
    document.getElementById('exportBtn').addEventListener('click', exportResults);
    document.getElementById('exportBtnBottom').addEventListener('click', exportResults);

    document.getElementById('lightboxCloseBtn').addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrevBtn').addEventListener('click', prevPhoto);
    document.getElementById('lightboxNextBtn').addEventListener('click', nextPhoto);

    document.getElementById('lightboxLikeBtn').addEventListener('click', function() {
      toggleLike(photos[currentIndex].id);
    });
    document.getElementById('lightboxReviewBtn').addEventListener('click', function() {
      toggleReview(photos[currentIndex].id);
    });
    document.getElementById('lightboxCommentBtn').addEventListener('click', function() {
      openComment(photos[currentIndex].id);
    });

    lightbox.addEventListener('click', function(e) {
      if (e.target === lightbox) closeLightbox();
    });

    document.getElementById('commentCancelBtn').addEventListener('click', closeComment);
    document.getElementById('commentSaveBtn').addEventListener('click', saveComment);
    commentModal.addEventListener('click', function(e) {
      if (e.target === commentModal) closeComment();
    });

    document.addEventListener('keydown', function(e) {
      if (!lightbox.classList.contains('active')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') prevPhoto();
      if (e.key === 'ArrowRight') nextPhoto();
    });

    // 禁止右键保存
    ${options.password || options.showWatermark ? `
    document.addEventListener('contextmenu', function(e) {
      e.preventDefault();
    });
    document.addEventListener('dragstart', function(e) {
      if (e.target.tagName === 'IMG') e.preventDefault();
    });
    ` : ''}
  }

  // 启动
  document.addEventListener('DOMContentLoaded', initPassword);
})();
`;
  }

  // =====================
  // 生成 HTML 模板
  // =====================
  function generateGalleryHTML(photos, options) {
    const css = generateGalleryCSS(options);
    const js = generateGalleryJS(photos, options);

    const watermarkStyle = options.showWatermark && options.watermarkText
      ? `<style>.lightbox-content::after { content: '${options.watermarkText.replace(/'/g, "\\'")}'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.1); font-size: 48px; font-weight: 700; text-transform: uppercase; letter-spacing: 8px; transform: rotate(-30deg); pointer-events: none; white-space: nowrap; }</style>`
      : '';

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${options.projectName} - 客户选片</title>
  <style>${css}</style>
  ${watermarkStyle}
</head>
<body>

  <div class="password-screen">
    <div class="password-box">
      <h2>🔒 访问受保护</h2>
      <p>请输入访问密码以查看照片</p>
      <input type="password" id="passwordInput" placeholder="请输入密码">
      <button id="passwordBtn">进入画廊</button>
      <div class="password-error" id="passwordError">密码错误，请重试</div>
    </div>
  </div>

  <header class="gallery-header">
    <div class="gallery-header-inner">
      <div class="gallery-title">
        <h1>${options.projectName}</h1>
        <div class="subtitle">${options.clientName} · 共 ${photos.length} 张照片</div>
      </div>
      <div class="gallery-actions">
        <div class="gallery-stats">
          <span>❤️ <span class="liked-count" id="likedCount">0</span></span>
          <span>✏️ <span id="reviewCount">0</span></span>
          <span>/ <span id="totalCount">${photos.length}</span></span>
          <div class="progress-bar">
            <div class="progress-bar-fill" id="progressFill" style="width: 0%"></div>
          </div>
        </div>
        <button class="btn" id="likeAllBtn">❤️ 全部喜欢</button>
        <button class="btn" id="clearAllBtn">取消全部</button>
        <button class="btn btn-primary" id="exportBtn">📤 导出选片</button>
      </div>
    </div>
  </header>

  <main class="gallery-grid" id="galleryGrid"></main>

  <div class="lightbox" id="lightbox">
    <button class="lightbox-close" id="lightboxCloseBtn">✕</button>
    <button class="lightbox-nav lightbox-prev" id="lightboxPrevBtn">‹</button>
    <button class="lightbox-nav lightbox-next" id="lightboxNextBtn">›</button>
    <div class="lightbox-content">
      <img id="lightboxImg" src="" alt="">
      <div class="lightbox-info" id="lightboxInfo"></div>
      <div class="lightbox-actions">
        <button class="lightbox-action-btn" id="lightboxLikeBtn">❤️ 喜欢</button>
        <button class="lightbox-action-btn" id="lightboxReviewBtn">✏️ 需修改</button>
        <button class="lightbox-action-btn" id="lightboxCommentBtn">💬 评论</button>
        ${options.allowDownload ? '<button class="lightbox-action-btn" id="lightboxDownloadBtn">⬇️ 下载原图</button>' : ''}
      </div>
    </div>
  </div>

  <div class="comment-modal" id="commentModal">
    <div class="comment-box">
      <h3>💬 添加评论</h3>
      <textarea id="commentTextarea" placeholder="请输入您的评论或修改意见..."></textarea>
      <div class="comment-actions">
        <button class="btn" id="commentCancelBtn">取消</button>
        <button class="btn btn-primary" id="commentSaveBtn">保存</button>
      </div>
    </div>
  </div>

  <div class="export-bar">
    <div class="export-bar-inner">
      <div class="export-summary">
        已选 <strong id="summaryLiked">0</strong> 张 ·
        待修改 <strong id="summaryReview">0</strong> 张 ·
        共 <strong id="summaryTotal">${photos.length}</strong> 张
      </div>
      <div class="export-actions">
        <button class="btn btn-primary" id="exportBtnBottom">📤 导出选片结果</button>
      </div>
    </div>
  </div>

  <script>${js}</script>
</body>
</html>`;
  }

  // =====================
  // 处理照片数据
  // =====================
  async function processPhotos(photos) {
    const processed = [];
    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const src = photo.src || photo.previewUrl || photo.sampleSrc || photo;
      const id = photo.id || `photo-${i}`;
      const filename = photo.filename || `photo-${i + 1}`;

      let thumbnail = src;
      try {
        thumbnail = await thumbnailToBase64(src, 800);
      } catch (e) {
        thumbnail = src;
      }

      let fullSrc = src;
      try {
        fullSrc = await imageToBase64(src);
      } catch (e) {
        fullSrc = src;
      }

      processed.push({
        id,
        filename,
        src: fullSrc,
        thumbnail
      });
    }
    return processed;
  }

  // =====================
  // 公共 API
  // =====================

  function generateGallery(photos, options = {}) {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    return processPhotos(photos).then((processedPhotos) => {
      return generateGalleryHTML(processedPhotos, opts);
    });
  }

  function downloadGallery(photos, options = {}, filename = 'client-gallery.html') {
    generateGallery(photos, options).then((html) => {
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function importResults(jsonData) {
    try {
      const data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
      if (!data || !data.selections) {
        throw new Error('无效的选片结果格式');
      }
      return data;
    } catch (e) {
      throw new Error('选片结果解析失败: ' + e.message);
    }
  }

  function exportResults(selections, options = {}) {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const result = {
      projectName: opts.projectName,
      clientName: opts.clientName,
      exportedAt: Date.now(),
      selections: selections || {}
    };
    return JSON.stringify(result, null, 2);
  }

  return {
    generateGallery,
    downloadGallery,
    importResults,
    exportResults
  };

})();

window.ClientGallery = ClientGallery;
