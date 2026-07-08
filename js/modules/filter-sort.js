/**
 * AI Photo Studio - Filter & Sort Module
 * 筛选排序模块：多维度筛选、灵活排序、预设管理
 */

const FilterSort = (() => {

  const STORAGE_KEY = 'aiPhotoStudio.filterPresets';

  const DEFAULT_FILTER = {
    scoreMin: 0,
    scoreMax: 100,
    stars: [],
    formats: [],
    hasFace: 'all',
    tags: []
  };

  const SORT_KEYS = [
    { id: 'filename', name: '文件名' },
    { id: 'captureTime', name: '拍摄时间' },
    { id: 'score', name: '综合评分' },
    { id: 'size', name: '文件大小' },
    { id: 'random', name: '随机排序' }
  ];

  let presets = {};

  function loadPresets() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        presets = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Failed to load filter presets');
      presets = {};
    }
  }

  function savePresetsToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    } catch (e) {
      console.warn('Failed to save filter presets');
    }
  }

  function getDefaultFilter() {
    return { ...DEFAULT_FILTER, stars: [], formats: [], tags: [] };
  }

  function getSortKeys() {
    return SORT_KEYS.map(k => ({ ...k }));
  }

  function parseSizeToMB(sizeStr) {
    if (!sizeStr) return 0;
    const match = sizeStr.match(/([\d.]+)\s*(MB|KB|GB|Bytes?)/i);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    switch (unit) {
      case 'GB': return value * 1024;
      case 'MB': return value;
      case 'KB': return value / 1024;
      default: return value / (1024 * 1024);
    }
  }

  function getPhotoScore(photo) {
    const score = photo.score !== undefined ? photo.score : 0;
    return Math.round(score * 100);
  }

  function getPhotoStar(photo) {
    return photo.starred ? 5 : 0;
  }

  function getPhotoFormatCategory(photo) {
    const format = (photo.format || '').toUpperCase();
    if (format.includes('RAW') || ['NEF', 'CR3', 'ARW', 'DNG', 'RAF', 'ORF'].some(f => format.includes(f))) {
      return 'RAW';
    }
    if (format.includes('JPG') || format.includes('JPEG')) {
      return 'JPG';
    }
    if (format.includes('PNG')) {
      return 'PNG';
    }
    return format;
  }

  function hasFace(photo) {
    if (photo.hasFace !== undefined) return photo.hasFace;
    if (photo.phaseResults?.face?.detail) {
      const match = photo.phaseResults.face.detail.match(/(\d+)\s*人/);
      return match && parseInt(match[1]) > 0;
    }
    return (photo.faceScore || 0) > 0.3;
  }

  function applyFilter(photos, filter) {
    const f = { ...DEFAULT_FILTER, ...filter };
    const starsSet = new Set(f.stars || []);
    const formatsSet = new Set((f.formats || []).map(f => f.toUpperCase()));
    const tagsSet = new Set(f.tags || []);

    return photos.filter(photo => {
      const score = getPhotoScore(photo);
      if (score < f.scoreMin || score > f.scoreMax) return false;

      if (starsSet.size > 0) {
        const star = getPhotoStar(photo);
        if (!starsSet.has(star)) return false;
      }

      if (formatsSet.size > 0) {
        const formatCat = getPhotoFormatCategory(photo);
        if (!formatsSet.has(formatCat)) return false;
      }

      if (f.hasFace === 'yes' && !hasFace(photo)) return false;
      if (f.hasFace === 'no' && hasFace(photo)) return false;

      if (tagsSet.size > 0) {
        const photoTags = photo.tags || [];
        const hasMatchingTag = photoTags.some(t => tagsSet.has(t));
        if (!hasMatchingTag) return false;
      }

      return true;
    });
  }

  function applySort(photos, sortKey, ascending = true) {
    const sorted = [...photos];

    switch (sortKey) {
      case 'filename':
        sorted.sort((a, b) => {
          const nameA = a.filename || '';
          const nameB = b.filename || '';
          return ascending ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
        });
        break;

      case 'captureTime':
        sorted.sort((a, b) => {
          const timeA = a.captureTime ? new Date(a.captureTime).getTime() : 0;
          const timeB = b.captureTime ? new Date(b.captureTime).getTime() : 0;
          return ascending ? timeA - timeB : timeB - timeA;
        });
        break;

      case 'score':
        sorted.sort((a, b) => {
          const scoreA = a.score !== undefined ? a.score : 0;
          const scoreB = b.score !== undefined ? b.score : 0;
          return ascending ? scoreA - scoreB : scoreB - scoreA;
        });
        break;

      case 'size':
        sorted.sort((a, b) => {
          const sizeA = parseSizeToMB(a.size);
          const sizeB = parseSizeToMB(b.size);
          return ascending ? sizeA - sizeB : sizeB - sizeA;
        });
        break;

      case 'random':
        for (let i = sorted.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
        }
        break;

      default:
        break;
    }

    return sorted;
  }

  function apply(photos, { filter, sortKey, ascending = true } = {}) {
    let result = photos;
    if (filter) {
      result = applyFilter(result, filter);
    }
    if (sortKey) {
      result = applySort(result, sortKey, ascending);
    }
    return result;
  }

  function savePreset(name, filterState) {
    if (!name || !name.trim()) return false;
    presets[name.trim()] = {
      name: name.trim(),
      filter: { ...filterState },
      createdAt: Date.now()
    };
    savePresetsToStorage();
    return true;
  }

  function getPresets() {
    return Object.values(presets).map(p => ({
      name: p.name,
      filter: { ...p.filter },
      createdAt: p.createdAt
    }));
  }

  function getPreset(name) {
    const preset = presets[name];
    if (!preset) return null;
    return {
      name: preset.name,
      filter: { ...preset.filter },
      createdAt: preset.createdAt
    };
  }

  function deletePreset(name) {
    if (presets[name]) {
      delete presets[name];
      savePresetsToStorage();
      return true;
    }
    return false;
  }

  loadPresets();

  return {
    DEFAULT_FILTER,
    SORT_KEYS,
    getDefaultFilter,
    getSortKeys,
    applyFilter,
    applySort,
    apply,
    savePreset,
    getPresets,
    getPreset,
    deletePreset
  };
})();

window.FilterSort = FilterSort;
