export type WuXing = '木' | '火' | '土' | '金' | '水';

export interface JiaziRecord {
  index: number;
  code: string;
  ganzhi: string;
  stem: string;
  branch: string;
  pinyin: string;
  palace: string;
  yunuName: string;
  yunuZi: string;
  pdfPage: number;
  strokeTier: string;
  inkRatio: number;
  talismanPath: string;
  sealPath: string;
}

export interface BeidouStarInfo {
  starIndex: number; // 0=天枢(贪狼) .. 6=摇光(破军)
  orderName: string;
  starName: string;
  dipperName: string;
  branches: string[];
  element: WuXing;
  chapterTitle: string;
  mantra56: string; // Exact 56 Traditional Chinese chars from 《正统道藏·北斗七元金玄羽章》
  mantraFormatted: string[];
  virtue: string;
}

// 100% authentic 《正统道藏·北斗七元金玄羽章》 (daorenjia.com/daozang11-558)
export const BEIDOU_STARS: BeidouStarInfo[] = [
  {
    starIndex: 0,
    orderName: '第一',
    starName: '貪狼星君',
    dipperName: '天樞',
    branches: ['子'],
    element: '木',
    chapterTitle: '貪狼星君玄章第一',
    mantra56: '北斗延生回真四靈流輝下映朗達玄冥七元紀籍名列紫瓊保身續壽永亨利貞耳目開爽魂魄長寧攝養精炁與神同明延生自然上升玉清',
    mantraFormatted: [
      '北斗延生，回真四靈。流輝下映，朗達玄冥。',
      '七元紀籍，名列紫瓊。保身續壽，永亨利貞。',
      '耳目開爽，魂魄長寧。攝養精炁，與神同明。',
      '延生自然，上升玉清。',
    ],
    virtue: '主延生啟明、陽木生發、攝養精炁',
  },
  {
    starIndex: 1,
    orderName: '第二',
    starName: '巨門星君',
    dipperName: '天璇',
    branches: ['丑', '亥'],
    element: '土',
    chapterTitle: '巨門星君玄章第二',
    mantra56: '北斗保命玄靈散陳丹田通暢運合仙真七元定籍名列紫文護身注壽福慶維新辟除妖惡善瑞日臻去來無礙與神同輪保命自然上升玉宸',
    mantraFormatted: [
      '北斗保命，玄靈散陳。丹田通暢，運合仙真。',
      '七元定籍，名列紫文。護身注壽，福慶維新。',
      '辟除妖惡，善瑞日臻。去來無礙，與神同輪。',
      '保命自然，上升玉宸。',
    ],
    virtue: '主保命護身、丹田通暢、福慶維新',
  },
  {
    starIndex: 2,
    orderName: '第三',
    starName: '祿存星君',
    dipperName: '天璣',
    branches: ['寅', '戌'],
    element: '土',
    chapterTitle: '祿存星君玄章第三',
    mantra56: '北斗度厄高仙上靈流輝徧照內外肅清七元祿籍名列紫庭扶身延壽祿位長亨藏腑開朗動止咸寧光運合景與神同榮度厄自然上升玉京',
    mantraFormatted: [
      '北斗度厄，高仙上靈。流輝徧照，內外肅清。',
      '七元祿籍，名列紫庭。扶身延壽，祿位長亨。',
      '藏腑開朗，動止咸寧。光運合景，與神同榮。',
      '度厄自然，上升玉京。',
    ],
    virtue: '主度厄扶身、祿位長亨、動止咸寧',
  },
  {
    starIndex: 3,
    orderName: '第四',
    starName: '文曲星君',
    dipperName: '天權',
    branches: ['卯', '酉'],
    element: '水',
    chapterTitle: '文曲星君玄章第四',
    mantra56: '北斗消災玄黃開陽仙靈影現明徹十方七元掌籍名列紫房衛身益壽長啟福詳明真降祐滌蕩凶殃華精炁結與神同鄉消災自然上升玉堂',
    mantraFormatted: [
      '北斗消災，玄黃開陽。仙靈影現，明徹十方。',
      '七元掌籍，名列紫房。衛身益壽，長啟福詳。',
      '明真降祐，滌蕩凶殃。華精炁結，與神同鄉。',
      '消災自然，上升玉堂。',
    ],
    virtue: '主消災解厄、明徹十方、華精炁結',
  },
  {
    starIndex: 4,
    orderName: '第五',
    starName: '廉貞星君',
    dipperName: '玉衡',
    branches: ['辰', '申'],
    element: '火',
    chapterTitle: '廉貞星君玄章第五',
    mantra56: '北斗扶衰真宗降靈流霞散光仙仗交盈七元典籍名列紫營固身養壽慶合連並高玄接引優遊五明駕景飛翔與神同齡扶衰自然上升玉庭',
    mantraFormatted: [
      '北斗扶衰，真宗降靈。流霞散光，仙仗交盈。',
      '七元典籍，名列紫營。固身養壽，慶合連並。',
      '高玄接引，優遊五明。駕景飛翔，與神同齡。',
      '扶衰自然，上升玉庭。',
    ],
    virtue: '主扶衰固身、真宗降靈、慶合連並',
  },
  {
    starIndex: 5,
    orderName: '第六',
    starName: '武曲星君',
    dipperName: '開陽',
    branches: ['巳', '未'],
    element: '金',
    chapterTitle: '武曲星君玄章第六',
    mantra56: '北斗散禍玄映御空威靈備守妖邪絕蹤七元注籍名列紫彤榮身增壽享福無窮仙官扶衛步躡雲中正真降集與神同聰散禍自然上升玉宮',
    mantraFormatted: [
      '北斗散禍，玄映御空。威靈備守，妖邪絕蹤。',
      '七元注籍，名列紫彤。榮身增壽，享福無窮。',
      '仙官扶衛，步躡雲中。正真降集，與神同聰。',
      '散禍自然，上升玉宮。',
    ],
    virtue: '主散禍備守、威靈正真、榮身增壽',
  },
  {
    starIndex: 6,
    orderName: '第七',
    starName: '破軍星君',
    dipperName: '搖光',
    branches: ['午'],
    element: '金',
    chapterTitle: '破軍星君玄章第七',
    mantra56: '北斗益算明霞散敷流光普市真炁長扶七元度籍名列紫書治身添壽常處歡娛飛仙蹈舞遊宴玄都徹視表裏與神同居益算自然上升玉輿',
    mantraFormatted: [
      '北斗益算，明霞散敷。流光普市，真炁長扶。',
      '七元度籍，名列紫書。治身添壽，常處歡娛。',
      '飛仙蹈舞，遊宴玄都。徹視表裏，與神同居。',
      '益算自然，上升玉輿。',
    ],
    virtue: '主益算添壽、真炁長扶、常處歡娛',
  },
];

export function getBeidouByYearBranch(branch: string): BeidouStarInfo {
  return BEIDOU_STARS.find((s) => s.branches.includes(branch)) ?? BEIDOU_STARS[0];
}

// 100% authentic rigid astronomical Big Dipper raw star centers (verified from real sky photo)
export const RAW_ASTRONOMICAL_DIPPER: [number, number][] = [
  [675.0, 64.0],  // 0: 天枢
  [683.0, 194.0], // 1: 天璇
  [496.0, 247.0], // 2: 天玑
  [436.0, 148.0], // 3: 天权
  [296.0, 132.0], // 4: 玉衡
  [188.0, 109.0], // 5: 开阳
  [41.0, 189.0],  // 6: 摇光
];

export type HeadpieceId =
  | 'T01_cloud'
  | 'T02_taiji_cloud'
  | 'T03_chi_dragon'
  | 'T04_baoping'
  | 'T05_zigang';

export interface HeadpieceSpec {
  id: HeadpieceId;
  name: string;
  shortName: string;
  desc: string;
  assetPath: string;
  cordY: number;
  innerTop: number;
  beadY: number;
}

export const HEADPIECES: HeadpieceSpec[] = [
  {
    id: 'T01_cloud',
    name: '如意卷雲牌頭（棚拍實景）',
    shortName: '如意卷雲·實景',
    desc: '真實棚拍微距實物質感 · 道家經典對稱鏤空靈芝卷雲',
    assetPath: 'assets/headpieces/T01_cloud.png',
    cordY: 172,
    innerTop: 282,
    beadY: 96,
  },
  {
    id: 'T02_taiji_cloud',
    name: '太極玄珠雲牌頭',
    shortName: '太極玄珠',
    desc: '中抱圓璧玄珠承雙流雲，象水火既濟、陰陽沖和',
    assetPath: 'assets/headpieces/T02_taiji_cloud.png',
    cordY: 156,
    innerTop: 282,
    beadY: 82,
  },
  {
    id: 'T03_chi_dragon',
    name: '古玉雙螭捧珠牌頭',
    shortName: '古玉雙螭',
    desc: '漢代高古雙螭龍拱珠法度，剛健鎮護、氣勢端肅',
    assetPath: 'assets/headpieces/T03_chi_dragon.png',
    cordY: 162,
    innerTop: 282,
    beadY: 88,
  },
  {
    id: 'T04_baoping',
    name: '靈芝寶瓶牌頭',
    shortName: '靈芝寶瓶',
    desc: '仙家淨瓶蓮瓣對稱廓形，清秀溫婉、主延生養壽',
    assetPath: 'assets/headpieces/T04_baoping.png',
    cordY: 150,
    innerTop: 282,
    beadY: 76,
  },
  {
    id: 'T05_zigang',
    name: '明清子岡委角牌頭',
    shortName: '子岡委角',
    desc: '雙線素框海棠委角，頂部暗穿牛鼻孔，極簡文人雅風',
    assetPath: 'assets/headpieces/T05_zigang.png',
    cordY: 204,
    innerTop: 244,
    beadY: 124,
  },
];

export type JadeMaterialId =
  | 'black_jade'
  | 'duck_egg'
  | 'white_jade'
  | 'yellow_jade'
  | 'warm_red_jade';

export interface JadeMaterialSpec {
  id: JadeMaterialId;
  name: string;
  element: WuXing;
  subtitle: string;
  baseRgb: [number, number, number];
  darkRgb: [number, number, number];
  highlightRgb: [number, number, number];
  grooveRgb: [number, number, number];
  grooveMode: 'light' | 'dark';
  specPower: number;
  specIntensity: number;
  swatchHex: string;
}

export const JADE_MATERIALS: JadeMaterialSpec[] = [
  {
    id: 'black_jade',
    name: '和田青黑 · 塔青墨玉',
    element: '水',
    subtitle: '坎水潤燥 · 薄邊微透幽青，最宜制伏火土亢燥',
    baseRgb: [46, 54, 51],
    darkRgb: [18, 23, 21],
    highlightRgb: [122, 134, 128],
    grooveRgb: [168, 178, 174],
    grooveMode: 'light',
    specPower: 24,
    specIntensity: 0.72,
    swatchHex: '#2C3532',
  },
  {
    id: 'duck_egg',
    name: '和田鴨蛋青 · 細糯青白',
    element: '木',
    subtitle: '震巽青潤 · 疏通厚土凝滯，呼應青要靈韻',
    baseRgb: [148, 171, 152],
    darkRgb: [96, 118, 100],
    highlightRgb: [222, 236, 222],
    grooveRgb: [92, 112, 95],
    grooveMode: 'dark',
    specPower: 18,
    specIntensity: 0.52,
    swatchHex: '#94AB98',
  },
  {
    id: 'white_jade',
    name: '和田羊脂白玉 · 凝脂暖白',
    element: '金',
    subtitle: '兌乾金白 · 金生真水清潤，化燥護元',
    baseRgb: [226, 222, 210],
    darkRgb: [168, 163, 151],
    highlightRgb: [252, 250, 244],
    grooveRgb: [148, 143, 132],
    grooveMode: 'dark',
    specPower: 20,
    specIntensity: 0.48,
    swatchHex: '#E2DED2',
  },
  {
    id: 'yellow_jade',
    name: '和田黃沁 · 溫潤栗黃玉',
    element: '土',
    subtitle: '坤艮厚載 · 固本培元，穩住水木飄蕩之氣',
    baseRgb: [198, 168, 110],
    darkRgb: [132, 104, 58],
    highlightRgb: [244, 226, 178],
    grooveRgb: [118, 92, 50],
    grooveMode: 'dark',
    specPower: 18,
    specIntensity: 0.54,
    swatchHex: '#C6A86E',
  },
  {
    id: 'warm_red_jade',
    name: '和田紅沁暖白 · 糖紅潤玉',
    element: '火',
    subtitle: '離火溫煦 · 融化嚴冬寒濕金水之氣',
    baseRgb: [204, 156, 134],
    darkRgb: [134, 86, 68],
    highlightRgb: [248, 224, 208],
    grooveRgb: [122, 74, 58],
    grooveMode: 'dark',
    specPower: 18,
    specIntensity: 0.52,
    swatchHex: '#CC9C86',
  },
];

export type WoodGrooveStyle = 'antique_gold' | 'cinnabar' | 'raw_wood';

export interface AccessoryColor {
  id: string;
  name: string;
  rgb: [number, number, number];
  hex: string;
}

export const CORD_COLORS: AccessoryColor[] = [
  { id: 'cinnabar', name: '暗朱砂紅繩', rgb: [124, 34, 30], hex: '#7C221E' },
  { id: 'chestnut', name: '深栗棕絲繩', rgb: [78, 52, 38], hex: '#4E3426' },
  { id: 'obsidian', name: '玄墨青細繩', rgb: [38, 44, 46], hex: '#262C2E' },
];

export const BEAD_COLORS: AccessoryColor[] = [
  { id: 'duck_egg_bead', name: '鴨蛋青玉勒子', rgb: [158, 182, 162], hex: '#9EB6A2' },
  { id: 'white_jade_bead', name: '羊脂白玉勒子', rgb: [232, 228, 218], hex: '#E8E4DA' },
  { id: 'nanhong_bead', name: '啞光南紅頂珠', rgb: [176, 52, 38], hex: '#B03426' },
  { id: 'black_jade_bead', name: '青黑墨玉勒子', rgb: [52, 60, 58], hex: '#343C3A' },
];

export function getJadeMaterial(id: JadeMaterialId): JadeMaterialSpec {
  return JADE_MATERIALS.find((m) => m.id === id) ?? JADE_MATERIALS[0];
}
