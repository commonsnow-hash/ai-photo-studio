/**
 * AI Photo Studio - Reference Presets Module
 * 参考图预设库模块：内置风格预设、用户自定义预设、事件系统
 */

const ReferencePresets = (() => {

  const BUILTIN_PRESETS = [
    {
      id: 'cinematic',
      name: '电影感',
      description: '暗调、高对比、青橙色调',
      thumbnail: 'linear-gradient(135deg, #0a1628 0%, #1a3a52 40%, #d4761e 100%)',
      colorParams: {
        temperature: -8,
        tint: 5,
        contrast: 25,
        saturation: 15,
        highlights: -20,
        shadows: 15,
        whites: -10,
        blacks: -15,
        vibrance: 10,
        hueShift: -10
      }
    },
    {
      id: 'japanese',
      name: '日系小清新',
      description: '明亮、低对比、偏青',
      thumbnail: 'linear-gradient(135deg, #e8f4f0 0%, #d4e8e0 50%, #a8c5b5 100%)',
      colorParams: {
        temperature: -5,
        tint: -3,
        contrast: -15,
        saturation: -10,
        highlights: 10,
        shadows: 20,
        whites: 5,
        blacks: 10,
        vibrance: 5,
        hueShift: -5
      }
    },
    {
      id: 'film',
      name: '复古胶片',
      description: '颗粒感、暖调、柔化',
      thumbnail: 'linear-gradient(135deg, #f5e6d3 0%, #e8d4b8 50%, #c9a67a 100%)',
      colorParams: {
        temperature: 12,
        tint: 3,
        contrast: -5,
        saturation: -8,
        highlights: -10,
        shadows: 10,
        whites: -5,
        blacks: 5,
        vibrance: 3,
        hueShift: 5,
        grain: 15,
        softness: 10
      }
    },
    {
      id: 'wedding',
      name: '婚礼暖调',
      description: '温暖、柔和、肤色粉嫩',
      thumbnail: 'linear-gradient(135deg, #fff5f0 0%, #ffe4d6 50%, #ffc9b8 100%)',
      colorParams: {
        temperature: 10,
        tint: 5,
        contrast: 5,
        saturation: 8,
        highlights: 5,
        shadows: 15,
        whites: 3,
        blacks: 5,
        vibrance: 10,
        hueShift: 3,
        skinTone: 8
      }
    },
    {
      id: 'bw',
      name: '黑白胶片',
      description: '高对比黑白、颗粒感',
      thumbnail: 'linear-gradient(135deg, #1a1a1a 0%, #4a4a4a 50%, #d0d0d0 100%)',
      colorParams: {
        temperature: 0,
        tint: 0,
        contrast: 30,
        saturation: -100,
        highlights: -15,
        shadows: 10,
        whites: -10,
        blacks: -20,
        vibrance: -100,
        hueShift: 0,
        grain: 20,
        bwRed: 10,
        bwGreen: -5,
        bwBlue: -10
      }
    },
    {
      id: 'fresh',
      name: '清新通透',
      description: '明亮、高饱和、清新',
      thumbnail: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #4dd0e1 100%)',
      colorParams: {
        temperature: -3,
        tint: -2,
        contrast: 10,
        saturation: 20,
        highlights: 10,
        shadows: 5,
        whites: 8,
        blacks: -5,
        vibrance: 15,
        hueShift: -3,
        clarity: 10
      }
    },
    {
      id: 'hk',
      name: '港风复古',
      description: '暖红调、低饱和、复古',
      thumbnail: 'linear-gradient(135deg, #3d1c1c 0%, #7a3030 40%, #c47e4a 100%)',
      colorParams: {
        temperature: 15,
        tint: 8,
        contrast: 5,
        saturation: -12,
        highlights: -15,
        shadows: 5,
        whites: -10,
        blacks: -5,
        vibrance: -5,
        hueShift: 8,
        grain: 12,
        redShift: 10,
        greenShift: -5,
        blueShift: -8
      }
    },
    {
      id: 'commercial',
      name: '商业冷调',
      description: '冷调、锐利、高对比',
      thumbnail: 'linear-gradient(135deg, #0d1b2a 0%, #1b3a5c 50%, #4a90b8 100%)',
      colorParams: {
        temperature: -12,
        tint: -5,
        contrast: 35,
        saturation: 10,
        highlights: -10,
        shadows: -10,
        whites: -5,
        blacks: -20,
        vibrance: 8,
        hueShift: -8,
        clarity: 15,
        sharpening: 10
      }
    }
  ];

  const STORAGE_KEY = 'ai_studio_user_presets';
  const EVENT_TYPES = {
    APPLY: 'apply'
  };

  let userPresets = [];
  const eventListeners = {};

  function init() {
    loadUserPresets();
  }

  function loadUserPresets() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        userPresets = JSON.parse(stored);
      }
    } catch (e) {
      userPresets = [];
    }
  }

  function saveUserPresets() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userPresets));
    } catch (e) {
      console.warn('Failed to save user presets to localStorage');
    }
  }

  function generateId() {
    return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  function getBuiltin() {
    return BUILTIN_PRESETS.map(p => ({ ...p, colorParams: { ...p.colorParams } }));
  }

  function getUserPresets() {
    return userPresets.map(p => ({ ...p, colorParams: { ...p.colorParams } }));
  }

  function getAllPresets() {
    return [...getBuiltin(), ...getUserPresets()];
  }

  function getPreset(presetId) {
    const builtin = BUILTIN_PRESETS.find(p => p.id === presetId);
    if (builtin) {
      return { ...builtin, colorParams: { ...builtin.colorParams } };
    }
    const user = userPresets.find(p => p.id === presetId);
    if (user) {
      return { ...user, colorParams: { ...user.colorParams } };
    }
    return null;
  }

  function addUserPreset(name, imageData, params = {}) {
    const preset = {
      id: generateId(),
      name: name || '未命名预设',
      description: '自定义预设',
      thumbnail: imageData || null,
      imageData: imageData || null,
      colorParams: { ...params },
      isUserPreset: true,
      createdAt: Date.now()
    };
    userPresets.unshift(preset);
    saveUserPresets();
    return { ...preset, colorParams: { ...preset.colorParams } };
  }

  function deleteUserPreset(id) {
    const index = userPresets.findIndex(p => p.id === id);
    if (index > -1) {
      userPresets.splice(index, 1);
      saveUserPresets();
      return true;
    }
    return false;
  }

  function renameUserPreset(id, newName) {
    const preset = userPresets.find(p => p.id === id);
    if (preset) {
      preset.name = newName || preset.name;
      saveUserPresets();
      return { ...preset, colorParams: { ...preset.colorParams } };
    }
    return null;
  }

  function updateUserPresetParams(id, params) {
    const preset = userPresets.find(p => p.id === id);
    if (preset) {
      preset.colorParams = { ...preset.colorParams, ...params };
      saveUserPresets();
      return { ...preset, colorParams: { ...preset.colorParams } };
    }
    return null;
  }

  function applyPreset(presetId) {
    const preset = getPreset(presetId);
    if (preset) {
      emit(EVENT_TYPES.APPLY, preset);
      return preset;
    }
    return null;
  }

  function on(event, callback) {
    if (!eventListeners[event]) {
      eventListeners[event] = [];
    }
    eventListeners[event].push(callback);
    return () => off(event, callback);
  }

  function off(event, callback) {
    if (eventListeners[event]) {
      const index = eventListeners[event].indexOf(callback);
      if (index > -1) {
        eventListeners[event].splice(index, 1);
      }
    }
  }

  function emit(event, data) {
    if (eventListeners[event]) {
      eventListeners[event].forEach(callback => {
        try {
          callback(data);
        } catch (e) {
          console.error('Error in event listener:', e);
        }
      });
    }
  }

  function clearUserPresets() {
    userPresets = [];
    saveUserPresets();
  }

  init();

  return {
    BUILTIN_PRESETS,
    EVENT_TYPES,
    getBuiltin,
    getUserPresets,
    getAllPresets,
    getPreset,
    addUserPreset,
    deleteUserPreset,
    renameUserPreset,
    updateUserPresetParams,
    applyPreset,
    on,
    off,
    clearUserPresets
  };
})();

window.ReferencePresets = ReferencePresets;
