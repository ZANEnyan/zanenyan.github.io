// 数组顺序就是翻盘顺序，第一项默认居中。新增一张盘时，在目标位置添加一项。
// id 是作品的唯一标识，改显示名称时保留原 id。title 是网站展示的英文名称。
// 盘下资料依次显示 year、role、genre；未填写的行会自动略过。
const portfolioGames = [
  { id: 'lab', featured: true, discPrint: 'lab-print.webp', title: 'L.A.B.', year: '2026', role: 'Solo design & development', genre: 'Single-player puzzle' },
  { id: 'border', featured: true, discPrint: 'border-print.webp', title: 'BORDER', year: '2026', role: 'Solo design & development', genre: 'Border inspection simulator' },
  { id: 'the-hours-before', discPrint: 'the-hours-before-print.webp', discNavSurface: 'light', title: 'The Hours Before', year: '2025', role: 'Solo design & development', genre: 'Survival' },
  { id: 'northcut', discPrint: 'northcut-print.webp', title: 'NORTHCUT', year: '2025', role: 'Solo design & development', genre: 'First-person exploration & puzzles' },
];
