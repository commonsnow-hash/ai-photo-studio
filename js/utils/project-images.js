/**
 * AI Photo Studio - Project Image Library
 * 根据当前项目返回对应的图片库 src 列表
 */

const ProjectImages = (() => {

  const FALLBACK_LIBRARY = Array.from({ length: 20 }, (_, i) =>
    `../assets/samples/photo-${String(i + 1).padStart(2, '0')}.png`
  );

  function getProjectLibrary(project) {
    if (!project) return FALLBACK_LIBRARY;
    if (Array.isArray(project.imageLibrary) && project.imageLibrary.length > 0) {
      return project.imageLibrary;
    }
    return FALLBACK_LIBRARY;
  }

  function getProjectCover(project) {
    if (project && project.coverImage) return project.coverImage;
    return FALLBACK_LIBRARY[0];
  }

  function getCurrentLibrary() {
    if (window.ProjectManager) {
      const project = ProjectManager.getCurrentProject();
      return getProjectLibrary(project);
    }
    return FALLBACK_LIBRARY;
  }

  function getCurrentCover() {
    if (window.ProjectManager) {
      const project = ProjectManager.getCurrentProject();
      return getProjectCover(project);
    }
    return FALLBACK_LIBRARY[0];
  }

  /**
   * 异步加载图片库中每张图片为图片对象
   * @param {string[]} library - 图片 src 列表
   * @param {object} options - { idPrefix, filenamePattern, count }
   */
  async function loadImagesFromLibrary(library, options = {}) {
    const {
      idPrefix = 'img',
      filenamePattern = (i) => `photo-${String(i + 1).padStart(2, '0')}.png`,
      count = library.length,
      includeScore = false
    } = options;

    const defaultImages = [];
    const max = Math.min(count, library.length);

    for (let i = 0; i < max; i++) {
      const src = library[i];
      try {
        const response = await fetch(src);
        if (!response.ok) continue;
        const blob = await response.blob();
        const ext = (src.match(/\.([a-z0-9]+)(?:\?.*)?$/i) || [])[1] || 'png';
        const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
        const file = new File([blob], filenamePattern(i), { type: mimeType });
        const previewUrl = URL.createObjectURL(file);

        const imgData = {
          id: `${idPrefix}-${Date.now()}-${i}`,
          filename: filenamePattern(i),
          file: file,
          previewUrl: previewUrl,
          imagePath: src,
          src: src,
          size: file.size,
          width: null,
          height: null,
          selected: false,
          starred: false,
          status: 'pending'
        };

        if (includeScore) {
          imgData.score = 0;
          imgData.qualityScore = 0;
          imgData.faceScore = 0;
          imgData.aestheticScore = 0;
        }

        try {
          const dims = await loadImageDimensions(previewUrl);
          imgData.width = dims.width;
          imgData.height = dims.height;
        } catch (e) {}

        defaultImages.push(imgData);
      } catch (e) {
        console.warn('Failed to load project image', src, e);
      }
    }
    return defaultImages;
  }

  function loadImageDimensions(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = reject;
      img.src = url;
    });
  }

  return {
    getProjectLibrary,
    getProjectCover,
    getCurrentLibrary,
    getCurrentCover,
    loadImagesFromLibrary,
    loadImageDimensions,
    FALLBACK_LIBRARY
  };
})();

if (typeof window !== 'undefined') {
  window.ProjectImages = ProjectImages;
}