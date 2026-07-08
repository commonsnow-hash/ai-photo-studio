/**
 * AI Photo Studio - EXIF Reader Module
 * EXIF 元数据读取模块：轻量级 JPEG EXIF 解析、LRU 缓存、格式化显示
 */

const ExifReader = (() => {

  const MAX_CACHE_SIZE = 200;

  const cache = new Map();

  // =====================
  // EXIF Tag 定义
  // =====================
  const TAGS = {
    0x010F: 'Make',
    0x0110: 'Model',
    0x829D: 'FNumber',
    0x829A: 'ExposureTime',
    0x8827: 'ISOSpeedRatings',
    0x920A: 'FocalLength',
    0x9003: 'DateTimeOriginal',
    0xA434: 'LensModel',
    0x9207: 'MeteringMode',
    0x9209: 'Flash',
    0x8769: 'ExifIFDPointer'
  };

  const TYPES = {
    1: { name: 'BYTE', size: 1 },
    2: { name: 'ASCII', size: 1 },
    3: { name: 'SHORT', size: 2 },
    4: { name: 'LONG', size: 4 },
    5: { name: 'RATIONAL', size: 8 },
    7: { name: 'UNDEFINED', size: 1 },
    10: { name: 'SRATIONAL', size: 8 }
  };

  const METERING_MODES = {
    0: '未知',
    1: '平均测光',
    2: '中央重点平均测光',
    3: '点测光',
    4: '多点测光',
    5: '模式分割',
    6: '局部测光',
    255: '其他'
  };

  const FLASH_MODES = {
    0x0000: '闪光灯未触发',
    0x0001: '闪光灯触发',
    0x0005: '闪光灯触发（红眼消除）',
    0x0007: '闪光灯触发（红眼消除）',
    0x0009: '闪光灯触发（返回光检测）',
    0x000D: '闪光灯触发（返回光检测，红眼消除）',
    0x000F: '闪光灯触发（返回光检测，红眼消除）',
    0x0010: '闪光灯未触发（返回光检测）',
    0x0018: '闪光灯关闭，自动模式',
    0x0019: '闪光灯开启，自动模式',
    0x001D: '闪光灯开启，自动模式，红眼消除',
    0x001F: '闪光灯开启，自动模式，红眼消除',
    0x0020: '无闪光灯',
    0x0041: '闪光灯触发，防红眼',
    0x0047: '闪光灯触发，防红眼',
    0x0049: '闪光灯触发，返回光检测',
    0x004D: '闪光灯触发，返回光检测，防红眼',
    0x004F: '闪光灯触发，返回光检测，防红眼',
    0x0059: '闪光灯触发，自动',
    0x005D: '闪光灯触发，自动，防红眼',
    0x005F: '闪光灯触发，自动，防红眼',
    0x006D: '闪光灯触发，自动，返回光检测，防红眼',
    0x006F: '闪光灯触发，自动，返回光检测，防红眼',
    0x0070: '闪光灯禁止',
    0x0079: '闪光灯触发，强制闪光',
    0x007D: '闪光灯触发，强制闪光，防红眼',
    0x007F: '闪光灯触发，强制闪光，防红眼',
    0x0099: '闪光灯触发，自动，返回光检测',
    0x009D: '闪光灯触发，自动，返回光检测，防红眼',
    0x009F: '闪光灯触发，自动，返回光检测，防红眼',
    0x00E0: '无闪光灯功能'
  };

  // =====================
  // LRU 缓存操作
  // =====================
  function getCache(key) {
    if (!cache.has(key)) return null;
    const value = cache.get(key);
    cache.delete(key);
    cache.set(key, value);
    return value;
  }

  function setCache(key, value) {
    if (cache.has(key)) {
      cache.delete(key);
    }
    cache.set(key, value);
    if (cache.size > MAX_CACHE_SIZE) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
  }

  // =====================
  // 字节读取工具
  // =====================
  function readUint16(dataView, offset, littleEndian) {
    return dataView.getUint16(offset, littleEndian);
  }

  function readUint32(dataView, offset, littleEndian) {
    return dataView.getUint32(offset, littleEndian);
  }

  function readRational(dataView, offset, littleEndian) {
    const numerator = dataView.getUint32(offset, littleEndian);
    const denominator = dataView.getUint32(offset + 4, littleEndian);
    if (denominator === 0) return 0;
    return numerator / denominator;
  }

  function readString(dataView, offset, length) {
    let str = '';
    for (let i = 0; i < length; i++) {
      const char = dataView.getUint8(offset + i);
      if (char === 0) break;
      str += String.fromCharCode(char);
    }
    return str;
  }

  // =====================
  // JPEG EXIF 解析
  // =====================
  function findApp1Marker(dataView) {
    let offset = 2;
    const length = dataView.byteLength;

    while (offset < length - 4) {
      const marker = readUint16(dataView, offset, false);
      if (marker === 0xFFD9) break;

      if ((marker & 0xFF00) !== 0xFF00) {
        offset++;
        continue;
      }

      const segmentLength = readUint16(dataView, offset + 2, false);

      if (marker === 0xFFE1) {
        if (offset + 8 < length) {
          const signature = readString(dataView, offset + 4, 6);
          if (signature === 'Exif\0\0') {
            return offset + 10;
          }
        }
      }

      offset += 2 + segmentLength;
    }

    return -1;
  }

  function parseIFD(dataView, tiffOffset, ifdOffset, littleEndian, result, isExifIFD) {
    const numEntries = readUint16(dataView, tiffOffset + ifdOffset, littleEndian);
    const entries = [];

    for (let i = 0; i < numEntries; i++) {
      const entryOffset = tiffOffset + ifdOffset + 2 + i * 12;
      const tag = readUint16(dataView, entryOffset, littleEndian);
      const type = readUint16(dataView, entryOffset + 2, littleEndian);
      const count = readUint32(dataView, entryOffset + 4, littleEndian);
      const valueOffset = entryOffset + 8;

      entries.push({ tag, type, count, valueOffset });
    }

    for (const entry of entries) {
      const tagName = TAGS[entry.tag];
      if (!tagName) continue;

      if (entry.tag === 0x8769) {
        const exifOffset = readUint32(dataView, entry.valueOffset, littleEndian);
        parseIFD(dataView, tiffOffset, exifOffset, littleEndian, result, true);
        continue;
      }

      if (isExifIFD || tagName === 'Make' || tagName === 'Model') {
        const value = readTagValue(dataView, entry, tiffOffset, littleEndian);
        if (value !== null && value !== undefined) {
          result[tagName] = value;
        }
      }
    }

    return result;
  }

  function readTagValue(dataView, entry, tiffOffset, littleEndian) {
    const { tag, type, count, valueOffset } = entry;
    const typeInfo = TYPES[type];
    if (!typeInfo) return null;

    const totalSize = typeInfo.size * count;
    let dataOffset = valueOffset;

    if (totalSize > 4) {
      dataOffset = tiffOffset + readUint32(dataView, valueOffset, littleEndian);
    }

    switch (tag) {
      case 0x010F:
      case 0x0110:
      case 0x9003:
      case 0xA434:
        return readString(dataView, dataOffset, count).trim();

      case 0x829D:
        return readRational(dataView, dataOffset, littleEndian);

      case 0x829A:
        const expTime = readRational(dataView, dataOffset, littleEndian);
        return expTime;

      case 0x8827:
        return readUint16(dataView, dataOffset, littleEndian);

      case 0x920A:
        return readRational(dataView, dataOffset, littleEndian);

      case 0x9207:
        return readUint16(dataView, dataOffset, littleEndian);

      case 0x9209:
        return readUint16(dataView, dataOffset, littleEndian);

      default:
        return null;
    }
  }

  function parseExif(arrayBuffer) {
    const dataView = new DataView(arrayBuffer);

    if (readUint16(dataView, 0, false) !== 0xFFD8) {
      return null;
    }

    const tiffOffset = findApp1Marker(dataView);
    if (tiffOffset < 0) return null;

    const byteOrder = readUint16(dataView, tiffOffset, false);
    let littleEndian;
    if (byteOrder === 0x4949) {
      littleEndian = true;
    } else if (byteOrder === 0x4D4D) {
      littleEndian = false;
    } else {
      return null;
    }

    const magicNumber = readUint16(dataView, tiffOffset + 2, littleEndian);
    if (magicNumber !== 42) return null;

    const ifd0Offset = readUint32(dataView, tiffOffset + 4, littleEndian);
    const result = {};

    parseIFD(dataView, tiffOffset, ifd0Offset, littleEndian, result, false);

    return result;
  }

  // =====================
  // Mock 数据生成
  // =====================
  const mockCameras = [
    { make: 'Nikon', model: 'Z 7II', lens: 'Nikkor Z 50mm f/1.2 S' },
    { make: 'Canon', model: 'EOS R5', lens: 'RF 50mm F1.2 L USM' },
    { make: 'Sony', model: 'α7 IV', lens: 'FE 50mm F1.2 GM' },
    { make: 'Fujifilm', model: 'X-T5', lens: 'XF 50mm F1.0 R WR' },
    { make: 'Nikon', model: 'Z 6III', lens: 'Nikkor Z 85mm f/1.8 S' },
    { make: 'Canon', model: 'EOS R6 Mark II', lens: 'RF 85mm F1.2 L USM' },
    { make: 'Sony', model: 'α7R V', lens: 'FE 85mm F1.4 GM' },
    { make: 'Leica', model: 'M11', lens: 'Summilux-M 50 f/1.4 ASPH.' }
  ];

  function generateMockExif(seed) {
    const camIndex = Math.floor(seed % mockCameras.length);
    const cam = mockCameras[camIndex];

    const apertures = [1.2, 1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0];
    const shutters = [1/1000, 1/500, 1/250, 1/125, 1/60, 1/30, 1/15, 1/8];
    const isos = [100, 200, 400, 800, 1600, 3200, 6400];
    const focalLengths = [24, 35, 50, 85, 135, 200];

    const now = Date.now();
    const randomDays = Math.floor((seed * 7) % 30);
    const randomHours = Math.floor((seed * 3) % 12) + 8;
    const shootDate = new Date(now - randomDays * 86400000);
    shootDate.setHours(randomHours, Math.floor(seed * 17) % 60, Math.floor(seed * 23) % 60);

    const year = shootDate.getFullYear();
    const month = String(shootDate.getMonth() + 1).padStart(2, '0');
    const day = String(shootDate.getDate()).padStart(2, '0');
    const hours = String(shootDate.getHours()).padStart(2, '0');
    const minutes = String(shootDate.getMinutes()).padStart(2, '0');
    const seconds = String(shootDate.getSeconds()).padStart(2, '0');
    const dateTimeOriginal = `${year}:${month}:${day} ${hours}:${minutes}:${seconds}`;

    return {
      Make: cam.make,
      Model: cam.model,
      FNumber: apertures[Math.floor(seed * 5) % apertures.length],
      ExposureTime: shutters[Math.floor(seed * 11) % shutters.length],
      ISOSpeedRatings: isos[Math.floor(seed * 7) % isos.length],
      FocalLength: focalLengths[Math.floor(seed * 3) % focalLengths.length],
      DateTimeOriginal: dateTimeOriginal,
      LensModel: cam.lens,
      MeteringMode: (Math.floor(seed * 13) % 4) + 1,
      Flash: (seed % 5 === 0) ? 0x0001 : 0x0000,
      _mock: true
    };
  }

  // =====================
  // 公共 API
  // =====================
  function generateImageId(fileOrUrl) {
    if (typeof fileOrUrl === 'string') {
      return `url:${fileOrUrl}`;
    }
    if (fileOrUrl instanceof File) {
      return `file:${fileOrUrl.name}-${fileOrUrl.size}-${fileOrUrl.lastModified}`;
    }
    return `id:${Date.now()}-${Math.random()}`;
  }

  async function readFromFile(file) {
    const imageId = generateImageId(file);
    const cached = getCache(imageId);
    if (cached) return cached;

    try {
      const arrayBuffer = await file.arrayBuffer();
      let exif = parseExif(arrayBuffer);

      if (!exif || Object.keys(exif).length === 0) {
        const seed = file.name.length + file.size;
        exif = generateMockExif(seed);
      } else {
        exif._mock = false;
      }

      exif._imageId = imageId;
      setCache(imageId, exif);
      return exif;
    } catch (err) {
      const seed = file.name ? file.name.length + file.size : Math.floor(Math.random() * 1000);
      const exif = generateMockExif(seed);
      exif._imageId = imageId;
      exif._mock = true;
      setCache(imageId, exif);
      return exif;
    }
  }

  async function readFromUrl(url) {
    const imageId = generateImageId(url);
    const cached = getCache(imageId);
    if (cached) return cached;

    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const arrayBuffer = await blob.arrayBuffer();
      let exif = parseExif(arrayBuffer);

      if (!exif || Object.keys(exif).length === 0) {
        const seed = url.length;
        exif = generateMockExif(seed);
      } else {
        exif._mock = false;
      }

      exif._imageId = imageId;
      setCache(imageId, exif);
      return exif;
    } catch (err) {
      const seed = url.length;
      const exif = generateMockExif(seed);
      exif._imageId = imageId;
      exif._mock = true;
      setCache(imageId, exif);
      return exif;
    }
  }

  function getCached(imageId) {
    return getCache(imageId);
  }

  function formatExif(exif) {
    if (!exif) return '';

    const lines = [];

    if (exif.Make || exif.Model) {
      const camera = [exif.Make, exif.Model].filter(Boolean).join(' ');
      lines.push(`📷 ${camera}`);
    }

    if (exif.LensModel) {
      lines.push(`🔭 ${exif.LensModel}`);
    }

    const params = [];
    if (exif.FNumber !== undefined) {
      params.push(`f/${exif.FNumber.toFixed(1)}`);
    }
    if (exif.ExposureTime !== undefined) {
      const exp = exif.ExposureTime;
      if (exp >= 1) {
        params.push(`${exp.toFixed(1)}s`);
      } else {
        params.push(`1/${Math.round(1 / exp)}s`);
      }
    }
    if (exif.ISOSpeedRatings !== undefined) {
      params.push(`ISO ${exif.ISOSpeedRatings}`);
    }
    if (exif.FocalLength !== undefined) {
      params.push(`${exif.FocalLength}mm`);
    }
    if (params.length > 0) {
      lines.push(`⚙️ ${params.join(' · ')}`);
    }

    if (exif.MeteringMode !== undefined) {
      const mode = METERING_MODES[exif.MeteringMode] || '未知';
      lines.push(`📊 测光：${mode}`);
    }

    if (exif.Flash !== undefined) {
      const flash = FLASH_MODES[exif.Flash] || '未知';
      lines.push(`💡 闪光灯：${flash}`);
    }

    if (exif.DateTimeOriginal) {
      lines.push(`🕐 ${exif.DateTimeOriginal.replace(':', '年').replace(':', '月').replace(' ', '日 ')}`);
    }

    return lines.join('\n');
  }

  function getCacheStats() {
    return {
      size: cache.size,
      max: MAX_CACHE_SIZE
    };
  }

  function clearCache() {
    cache.clear();
  }

  return {
    readFromFile,
    readFromUrl,
    getCached,
    formatExif,
    getCacheStats,
    clearCache
  };
})();

window.ExifReader = ExifReader;
