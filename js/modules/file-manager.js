/**
 * AI Photo Studio - File Manager Module
 * 文件管理模块：文件夹选择、拖拽上传、预览生成、内存管理
 */

const FileManager = (() => {

  const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|bmp|webp|raw|nef|cr2|cr3|arw|dng|rw2|orf)$/i;
  const previewUrls = new Set();

  // =====================
  // 配置与常量
  // =====================
  const DEFAULT_MIN_FILE_SIZE = 1024; // 1KB minimum
  const DEFAULT_MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB maximum
  const MAX_PREVIEW_COUNT = 100; // 最多预览100张

  // =====================
  // 文件夹选择（使用File System Access API）
  // =====================
  function pickFolder(options = {}) {
    const { onProgress } = options;
    // 优先使用 File System Access API (Chrome/Edge)
    if ('showDirectoryPicker' in window) {
      return pickFolderWithFSAPI({ onProgress });
    }
    // 降级方案：使用 webkitdirectory input
    return pickFolderWithInput();
  }

  async function pickFolderWithFSAPI(options = {}) {
    const { onProgress } = options;
    try {
      const dirHandle = await window.showDirectoryPicker();
      const files = [];
      const seenKeys = new Set(); // 用于重复检测
      const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'raw', 'nef', 'cr2', 'cr3', 'arw', 'dng', 'rw2', 'orf']);

      // 先计算总文件数以提供进度
      let totalFiles = 0;
      let processedFiles = 0;

      async function countFiles(dirHandle, path = '') {
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file') {
            const ext = entry.name.split('.').pop().toLowerCase();
            if (imageExtensions.has(ext)) {
              totalFiles++;
            }
          } else if (entry.kind === 'directory') {
            const subDir = await dirHandle.getDirectoryHandle(entry.name);
            await countFiles(subDir, path + entry.name + '/');
          }
        }
      }

      async function* getFilesRecursively(dirHandle, path = '') {
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file') {
            const ext = entry.name.split('.').pop().toLowerCase();
            if (imageExtensions.has(ext)) {
              const file = await entry.getFile();
              file.path = path + entry.name;
              file.directoryHandle = dirHandle;

              // 重复检测
              const key = `${file.size}-${file.name}`;
              if (seenKeys.has(key)) {
                processedFiles++;
                if (onProgress && totalFiles > 0) {
                  onProgress({ current: processedFiles, total: totalFiles, file: file.name });
                }
                continue;
              }
              seenKeys.add(key);

              files.push(file);
              processedFiles++;
              if (onProgress && totalFiles > 0) {
                onProgress({ current: processedFiles, total: totalFiles, file: file.name });
              }
              yield file;
            }
          } else if (entry.kind === 'directory') {
            const subDir = await dirHandle.getDirectoryHandle(entry.name);
            yield* getFilesRecursively(subDir, path + entry.name + '/');
          }
        }
      }

      // 先计算总数
      await countFiles(dirHandle);

      // 遍历获取所有图片文件
      for await (const _ of getFilesRecursively(dirHandle)) {
        // 文件已添加到 files 数组
      }

      // 按文件名排序保证稳定性
      files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

      return files;
    } catch (err) {
      if (err.name === 'AbortError') {
        return []; // 用户取消
      }
      throw err;
    }
  }

  function pickFolderWithInput() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.webkitdirectory = true;
      input.multiple = true;
      input.directory = true;

      input.onchange = (e) => {
        const files = Array.from(e.target.files || []);
        // 按文件名排序
        files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        resolve(files);
      };

      input.onerror = () => {
        reject(new Error('文件夹选择失败'));
      };

      input.click();
    });
  }

  // =====================
  // 拖拽处理
  // =====================
  function handleDrop(dataTransfer, options = {}) {
    const { onProgress } = options;
    return new Promise((resolve, reject) => {
      if (!dataTransfer) {
        reject(new Error('无效的拖拽数据'));
        return;
      }

      const files = [];
      const seenKeys = new Set(); // 用于重复检测
      const items = dataTransfer.items;

      if (items && items.length > 0) {
        const entries = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.kind === 'file') {
            // 优先使用webkitGetAsEntry（支持目录遍历），否则降级
            const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
            if (entry) {
              entries.push(entry);
            } else {
              // 降级：直接获取文件
              const file = item.getAsFile();
              if (file) {
                const key = `${file.size}-${file.name}`;
                if (!seenKeys.has(key)) {
                  seenKeys.add(key);
                  files.push(file);
                }
              }
            }
          }
        }

        if (entries.length > 0) {
          let totalEntries = 0;
          let processedEntries = 0;
          let done = false;
          const totalFiles = { count: 0 };
          const processedFiles = { count: 0 };

          function checkDone() {
            processedEntries++;
            if (processedEntries >= totalEntries && done) {
              // 按文件名排序
              files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
              resolve(files);
            }
          }

          function traverseDirectory(entry) {
            totalEntries++;
            if (entry.isFile) {
              entry.file((file) => {
                const key = `${file.size}-${file.name}`;
                if (!seenKeys.has(key)) {
                  seenKeys.add(key);
                  files.push(file);
                  processedFiles.count++;
                  if (onProgress && totalFiles.count > 0) {
                    onProgress({ current: processedFiles.count, total: totalFiles.count, file: file.name });
                  }
                }
                checkDone();
              }, () => checkDone());
            } else if (entry.isDirectory) {
              const reader = entry.createReader();
              const readEntries = () => {
                reader.readEntries((results) => {
                  if (results.length === 0) {
                    checkDone();
                  } else {
                    results.forEach((e) => {
                      totalFiles.count++; // 目录内文件计入总数
                      traverseDirectory(e);
                    });
                    readEntries();
                  }
                }, () => checkDone());
              };
              readEntries();
            }
          }

          // 先计算总数
          function countEntries(entry, callback) {
            if (entry.isFile) {
              callback(1);
            } else if (entry.isDirectory) {
              const reader = entry.createReader();
              reader.readEntries((results) => {
                if (results.length === 0) {
                  callback(0);
                } else {
                  let pending = results.length;
                  let total = 0;
                  results.forEach((e) => {
                    countEntries(e, (count) => {
                      total += count;
                      pending--;
                      if (pending === 0) {
                        callback(total);
                      }
                    });
                  });
                }
              }, () => callback(0));
            }
          }

          let pendingCount = entries.length;
          entries.forEach((entry) => {
            countEntries(entry, (count) => {
              totalFiles.count += count;
              pendingCount--;
              if (pendingCount === 0) {
                entries.forEach((entry) => traverseDirectory(entry));
                done = true;
                if (totalEntries === 0) {
                  files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
                  resolve(files);
                }
              }
            });
          });
        } else {
          files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
          resolve(files);
        }
      } else if (dataTransfer.files) {
        const fileList = Array.from(dataTransfer.files);
        fileList.forEach((file) => {
          const key = `${file.size}-${file.name}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            files.push(file);
          }
        });
        files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        resolve(files);
      } else {
        reject(new Error('无法获取拖拽文件'));
      }
    });
  }

  // =====================
  // 文件过滤（包含大小过滤）
  // =====================
  function filterImages(files, options = {}) {
    const {
      minSize = DEFAULT_MIN_FILE_SIZE,
      maxSize = DEFAULT_MAX_FILE_SIZE,
      skipDuplicates = true
    } = options;

    const seenKeys = new Set();
    const duplicates = [];

    return files.filter((file) => {
      // 检查文件大小
      if (file.size < minSize) {
        return false;
      }
      if (file.size > maxSize) {
        return false;
      }

      // MIME类型或扩展名检测
      if (!file.type && !IMAGE_EXTENSIONS.test(file.name)) {
        return false;
      }
      if (file.type && !file.type.startsWith('image/') && !IMAGE_EXTENSIONS.test(file.name)) {
        return false;
      }

      // 重复检测
      if (skipDuplicates) {
        const key = `${file.size}-${file.name}`;
        if (seenKeys.has(key)) {
          duplicates.push(file);
          return false;
        }
        seenKeys.add(key);
      }

      return true;
    });
  }

  // =====================
  // 预览生成
  // =====================
  function getFormatIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const rawFormats = ['raw', 'nef', 'cr2', 'cr3', 'arw', 'dng', 'rw2', 'orf'];
    if (rawFormats.includes(ext)) {
      return 'raw';
    }
    if (ext === 'jpg' || ext === 'jpeg') {
      return 'jpg';
    }
    if (ext === 'png') {
      return 'png';
    }
    if (ext === 'gif') {
      return 'gif';
    }
    if (ext === 'webp') {
      return 'webp';
    }
    if (ext === 'bmp') {
      return 'bmp';
    }
    return 'image';
  }

  function createPreview(file, index = 0) {
    const url = URL.createObjectURL(file);
    previewUrls.add(url);
    const ext = file.name.split('.').pop().toLowerCase();

    return {
      id: `img-${Date.now()}-${index}`,
      filename: file.name,
      file: file,
      previewUrl: url,
      size: file.size,
      type: file.type || getFileType(file.name),
      format: getFormatIcon(file.name),
      isRaw: isRawFile(file.name),
      width: null,
      height: null,
      path: file.webkitRelativePath || file.name,
      exif: null // EXIF数据占位
    };
  }

  function createPreviews(files) {
    return files.map((file, index) => createPreview(file, index));
  }

  // =====================
  // EXIF信息提取（异步，批量）
  // =====================
  async function loadExifData(preview, exifReader) {
    if (!exifReader || !preview.previewUrl) {
      return preview;
    }
    try {
      const exif = await exifReader.readFromFile(preview.file);
      preview.exif = exif;
    } catch (e) {
      // EXIF读取失败不影响主流程
      preview.exif = null;
    }
    return preview;
  }

  async function loadAllDimensionsAndExif(images, options = {}) {
    const { onProgress, exifReader } = options;
    const results = [];
    const batchSize = 10;

    for (let i = 0; i < images.length; i += batchSize) {
      const batch = images.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (img) => {
          let result = await getImageDimensions(img);
          if (exifReader) {
            result = await loadExifData(result, exifReader);
          }
          if (onProgress) {
            onProgress({ current: i + batch.indexOf(img) + 1, total: images.length });
          }
          return result;
        })
      );
      results.push(...batchResults);
    }

    return results;
  }

  // =====================
  // 获取图片尺寸
  // =====================
  function getImageDimensions(imageData) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        imageData.width = img.naturalWidth;
        imageData.height = img.naturalHeight;
        resolve(imageData);
      };
      img.onerror = () => {
        resolve(imageData);
      };
      img.src = imageData.previewUrl;
    });
  }

  async function loadAllDimensions(images) {
    const results = [];
    const batchSize = 10;

    for (let i = 0; i < images.length; i += batchSize) {
      const batch = images.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map((img) => getImageDimensions(img))
      );
      results.push(...batchResults);
    }

    return results;
  }

  // =====================
  // 内存管理
  // =====================
  function revokePreview(url) {
    if (url && previewUrls.has(url)) {
      URL.revokeObjectURL(url);
      previewUrls.delete(url);
    }
  }

  function clearAllPreviews() {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.clear();
  }

  // =====================
  // 工具函数
  // =====================
  function getFileType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const imageTypes = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      bmp: 'image/bmp',
      webp: 'image/webp',
      raw: 'image/raw',
      nef: 'image/raw',
      cr2: 'image/raw',
      cr3: 'image/raw',
      arw: 'image/raw',
      dng: 'image/raw',
      rw2: 'image/raw',
      orf: 'image/raw'
    };
    return imageTypes[ext] || 'application/octet-stream';
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function isRawFile(filename) {
    return /\.(raw|nef|cr2|cr3|arw|dng|rw2|orf)$/i.test(filename);
  }

  return {
    pickFolder,
    handleDrop,
    filterImages,
    createPreview,
    createPreviews,
    getImageDimensions,
    loadAllDimensionsAndExif,
    loadAllDimensions, // 保留兼容
    revokePreview,
    clearAllPreviews,
    formatFileSize,
    isRawFile,
    getFormatIcon,
    // 常量
    DEFAULT_MIN_FILE_SIZE,
    DEFAULT_MAX_FILE_SIZE,
    MAX_PREVIEW_COUNT
  };
})();

window.FileManager = FileManager;
