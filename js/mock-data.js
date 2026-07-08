/**
 * AI Photo Studio - Mock Data Layer
 * 模拟数据：152张图片、去重分组、预设配置
 * 注意: 此模块为数据层，不包含业务状态管理
 */

// =====================
// 真实图片资源
// =====================
const sampleImages = [
  { id: 'photo-01', src: '../assets/samples/photo-01.png', filename: 'IMG_0001.png' },
  { id: 'photo-02', src: '../assets/samples/photo-02.png', filename: 'IMG_0002.png' },
  { id: 'photo-03', src: '../assets/samples/photo-03.png', filename: 'IMG_0003.png' },
  { id: 'photo-04', src: '../assets/samples/photo-04.png', filename: 'IMG_0004.png' },
  { id: 'photo-05', src: '../assets/samples/photo-05.png', filename: 'IMG_0005.png' },
  { id: 'photo-06', src: '../assets/samples/photo-06.png', filename: 'IMG_0006.png' },
  { id: 'photo-07', src: '../assets/samples/photo-07.png', filename: 'IMG_0007.png' },
  { id: 'photo-08', src: '../assets/samples/photo-08.png', filename: 'IMG_0008.png' },
  { id: 'photo-09', src: '../assets/samples/photo-09.png', filename: 'IMG_0009.png' },
  { id: 'photo-10', src: '../assets/samples/photo-10.png', filename: 'IMG_0010.png' },
  { id: 'photo-11', src: '../assets/samples/photo-11.png', filename: 'IMG_0011.png' },
  { id: 'photo-12', src: '../assets/samples/photo-12.png', filename: 'IMG_0012.png' },
  { id: 'photo-13', src: '../assets/samples/photo-13.png', filename: 'IMG_0013.png' },
  { id: 'photo-14', src: '../assets/samples/photo-14.png', filename: 'IMG_0014.png' },
  { id: 'photo-15', src: '../assets/samples/photo-15.png', filename: 'IMG_0015.png' },
  { id: 'photo-16', src: '../assets/samples/photo-16.png', filename: 'IMG_0016.png' },
  { id: 'photo-17', src: '../assets/samples/photo-17.png', filename: 'IMG_0017.png' },
  { id: 'photo-18', src: '../assets/samples/photo-18.png', filename: 'IMG_0018.png' },
  { id: 'photo-19', src: '../assets/samples/photo-19.png', filename: 'IMG_0019.png' },
  { id: 'photo-20', src: '../assets/samples/photo-20.png', filename: 'IMG_0020.png' }
];

function getSampleImage(index) {
  return sampleImages[index % sampleImages.length];
}

// =====================
// 图片数据生成
// =====================
function generateMockImages(count = 20) {
  const images = [];
  const formats = ['NEF (RAW)', 'CR3', 'ARW', 'DNG'];
  const scores = [0.92, 0.88, 0.85, 0.91, 0.87, 0.94, 0.83, 0.79, 0.90, 0.86];
  const gradients = [
    'linear-gradient(135deg, #3a2a2a, #2a2020)',
    'linear-gradient(135deg, #2a2a3a, #202030)',
    'linear-gradient(135deg, #3a352a, #2a2520)',
    'linear-gradient(135deg, #2a3530, #202a25)',
    'linear-gradient(135deg, #352a35, #2a202a)',
    'linear-gradient(135deg, #2a2a2a, #222222)',
    'linear-gradient(135deg, #30353a, #252a30)',
    'linear-gradient(135deg, #35302a, #2a2520)',
    'linear-gradient(135deg, #2a3035, #202530)',
    'linear-gradient(135deg, #2a2a2a, #1e1e1e)',
    'linear-gradient(135deg, #352a2a, #2a2020)',
    'linear-gradient(135deg, #2a352a, #202a20)',
    'linear-gradient(135deg, #302a35, #25202a)',
    'linear-gradient(135deg, #2a2a2a, #202020)',
    'linear-gradient(135deg, #35352a, #2a2a20)',
    'linear-gradient(135deg, #2a3030, #202525)'
  ];

  const actualCount = count || 152;

  for (let i = 0; i < actualCount; i++) {
    const baseIndex = i % 10;
    const score = scores[baseIndex] - (Math.random() * 0.1);
    const isSelected = score > 0.7;
    const isStarred = score > 0.9 && Math.random() > 0.5;

    images.push({
      id: `DSC_${4501 + i}`,
      filename: `DSC_${4501 + i}.RAW`,
      path: '/婚礼/2024-06/RAW/',
      width: 4000,
      height: 6000,
      size: `${(14 + Math.random() * 3).toFixed(1)} MB`,
      format: formats[Math.floor(Math.random() * formats.length)],
      score: parseFloat(score.toFixed(2)),
      qualityScore: parseFloat((score - 0.1 + Math.random() * 0.2).toFixed(2)),
      faceScore: parseFloat((score + Math.random() * 0.1).toFixed(2)),
      uniqueness: parseFloat((score - 0.15 + Math.random() * 0.3).toFixed(2)),
      aestheticScore: parseFloat((score - 0.2 + Math.random() * 0.4).toFixed(2)),
      selected: isSelected,
      starred: isStarred,
      gradient: gradients[i % gradients.length],
      sampleIndex: i % 20,
      sampleSrc: getSampleImage(i).src,
      sampleFilename: getSampleImage(i).filename,
      phaseResults: {
        decode: { pass: true, detail: 'NEF 14bit' },
        prescreen: { pass: score > 0.5, detail: score > 0.5 ? '曝光正常' : '曝光异常' },
        face: { pass: true, detail: `${Math.floor(Math.random() * 3 + 1)}人检测` },
        depthQuality: { pass: score > 0.6, detail: `锐度 ${(0.7 + Math.random() * 0.3).toFixed(2)}` },
        dedup: { pass: true, detail: '唯一' },
        aesthetic: { pass: score > 0.65, detail: score > 0.65 ? '构图良好' : '构图一般' },
        rank: { pass: true, detail: `#${i + 1}` }
      }
    });
  }
  return images;
}

// =====================
// 去重分组数据
// =====================
function generateArenaGroups(images) {
  const groups = [];
  const imagesPerGroup = 4;

  for (let i = 0; i < 12; i++) {
    const groupImages = images.slice(i * imagesPerGroup, (i + 1) * imagesPerGroup);
    groups.push({
      id: i + 1,
      images: groupImages,
      status: i < 2 ? 'completed' : (i === 2 ? 'active' : 'pending'),
      winner: i < 2 ? groupImages[0] : null
    });
  }
  return groups;
}

// =====================
// 预设配置
// =====================
const presets = [
  {
    id: 'wedding',
    name: '婚礼跟拍',
    description: '保留仪式、情感、细节',
    icon: 'heart',
    color: 'rgba(212, 212, 216, 0.15)',
    accentColor: 'var(--brand-accent)'
  },
  {
    id: 'portrait',
    name: '人像写真',
    description: '优选表情、构图、光线',
    icon: 'user',
    color: 'rgba(106, 155, 204, 0.15)',
    accentColor: 'var(--brand-blue)'
  },
  {
    id: 'event',
    name: '活动记录',
    description: '覆盖场景、人物、关键时刻',
    icon: 'calendar',
    color: 'rgba(120, 140, 93, 0.15)',
    accentColor: 'var(--brand-green)'
  }
];

// =====================
// 导出 (供 StateManager 使用)
// =====================
window.presets = presets;
window.sampleImages = sampleImages;
window.getSampleImage = getSampleImage;
window.generateMockImages = generateMockImages;
window.generateArenaGroups = generateArenaGroups;
