import { Solar } from 'lunar-javascript';
import jiaziData from '../data/jiazi60.json';
import {
  BeidouStarInfo,
  getBeidouByYearBranch,
  HeadpieceId,
  JadeMaterialId,
  JiaziRecord,
  WoodGrooveStyle,
  WuXing,
} from './daozang';

export type Gender = 'male' | 'female';
export type Direction = 'east' | 'south' | 'west' | 'north' | 'center';

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number | null; // null = 时辰未知，按三柱分析
  gender: Gender;
  direction: Direction;
  targetYear: number; // 重点参考流年，默认 2027 丁未红羊年
}

export interface PillarInfo {
  label: string;
  ganzhi: string;
  stem: string;
  branch: string;
  stemElement: WuXing;
  branchElement: WuXing;
  nayin: string;
}

export interface BaziDesignResult {
  solarStr: string;
  lunarStr: string;
  pillars: PillarInfo[];
  dayMaster: string;
  dayMasterElement: WuXing;
  yearNayin: string;
  wuxingScores: Record<WuXing, number>;
  seasonClimate: string;
  targetYearGanzhi: string;
  jiaziRecord: JiaziRecord;
  beidouStar: BeidouStarInfo;
  // Chonghe (冲和) recommendations
  favorableElement: WuXing;
  secondaryElement: WuXing;
  recommendedJade: JadeMaterialId;
  recommendedHeadpiece: HeadpieceId;
  jadeCordId: string;
  jadeBeadId: string;
  woodCordId: string;
  woodBeadId: string;
  woodGrooveStyle: WoodGrooveStyle;
  diagnosisHeadline: string;
  diagnosisParagraphs: string[];
  jadeReason: string;
  woodReason: string;
}

const STEM_WUXING: Record<string, WuXing> = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水',
};

const BRANCH_WUXING: Record<string, WuXing> = {
  子: '水', 亥: '水',
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  申: '金', 酉: '金',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
};

// Hidden stems inside earthly branches for accurate WuXing distribution
const BRANCH_HIDDEN: Record<string, [WuXing, number][]> = {
  子: [['水', 1.0]],
  丑: [['土', 0.6], ['水', 0.25], ['金', 0.15]],
  寅: [['木', 0.65], ['火', 0.25], ['土', 0.1]],
  卯: [['木', 1.0]],
  辰: [['土', 0.6], ['木', 0.25], ['水', 0.15]],
  巳: [['火', 0.65], ['土', 0.2], ['金', 0.15]],
  午: [['火', 0.7], ['土', 0.3]],
  未: [['土', 0.6], ['火', 0.25], ['木', 0.15]],
  申: [['金', 0.65], ['水', 0.25], ['土', 0.1]],
  酉: [['金', 1.0]],
  戌: [['土', 0.6], ['金', 0.25], ['火', 0.15]],
  亥: [['水', 0.7], ['木', 0.3]],
};

const DIR_LABELS: Record<Direction, { name: string; element: WuXing; trigram: string }> = {
  east: { name: '東方（如滬蘇浙閩等）', element: '木', trigram: '震木陽木' },
  south: { name: '南方（如粵桂瓊等）', element: '火', trigram: '離火炎上' },
  west: { name: '西方（如川渝陝甘等）', element: '金', trigram: '兌金肅清' },
  north: { name: '北方（如京津冀黑吉遼等）', element: '水', trigram: '坎水潤下' },
  center: { name: '中原（如豫鄂湘皖等）', element: '土', trigram: '坤艮厚載' },
};

const PRODUCED_BY: Record<WuXing, WuXing> = {
  木: '水', 火: '木', 土: '火', 金: '土', 水: '金',
};
const PRODUCES: Record<WuXing, WuXing> = {
  木: '火', 火: '土', 土: '金', 金: '水', 水: '木',
};
const CONTROLLED_BY: Record<WuXing, WuXing> = {
  木: '金', 火: '水', 土: '木', 金: '火', 水: '土',
};

const JIAZI_LIST = jiaziData as JiaziRecord[];

export function analyzeBaziAndChonghe(input: BirthInput): BaziDesignResult {
  const hourVal = input.hour === null ? 12 : input.hour;
  const solar = Solar.fromYmdHms(input.year, input.month, input.day, hourVal, 0, 0);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  // Standard solar-term split (立春换年, 十二节令换月)
  ec.setSect(2);

  const yGz = ec.getYear();
  const mGz = ec.getMonth();
  const dGz = ec.getDay();
  const hGz = input.hour === null ? '' : ec.getTime();

  const pillars: PillarInfo[] = [
    {
      label: '年柱',
      ganzhi: yGz,
      stem: yGz[0],
      branch: yGz[1],
      stemElement: STEM_WUXING[yGz[0]],
      branchElement: BRANCH_WUXING[yGz[1]],
      nayin: ec.getYearNaYin(),
    },
    {
      label: '月柱',
      ganzhi: mGz,
      stem: mGz[0],
      branch: mGz[1],
      stemElement: STEM_WUXING[mGz[0]],
      branchElement: BRANCH_WUXING[mGz[1]],
      nayin: ec.getMonthNaYin(),
    },
    {
      label: '日柱',
      ganzhi: dGz,
      stem: dGz[0],
      branch: dGz[1],
      stemElement: STEM_WUXING[dGz[0]],
      branchElement: BRANCH_WUXING[dGz[1]],
      nayin: ec.getDayNaYin(),
    },
  ];
  if (hGz) {
    pillars.push({
      label: '時柱',
      ganzhi: hGz,
      stem: hGz[0],
      branch: hGz[1],
      stemElement: STEM_WUXING[hGz[0]],
      branchElement: BRANCH_WUXING[hGz[1]],
      nayin: ec.getTimeNaYin(),
    });
  }

  // Weighted WuXing scoring (Month branch carries 2.2x seasonal authority)
  const scores: Record<WuXing, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  pillars.forEach((p, idx) => {
    const stemW = idx === 2 ? 1.2 : 1.0;
    const branchW = idx === 1 ? 2.2 : 1.2;
    scores[p.stemElement] += stemW;
    for (const [el, ratio] of BRANCH_HIDDEN[p.branch]) {
      scores[el] += branchW * ratio;
    }
  });

  // Normalize scores to clean percentage-like 0..100 display sum
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const wuxingScores: Record<WuXing, number> = {
    木: Math.round((scores['木'] / total) * 100),
    火: Math.round((scores['火'] / total) * 100),
    土: Math.round((scores['土'] / total) * 100),
    金: Math.round((scores['金'] / total) * 100),
    水: Math.round((scores['水'] / total) * 100),
  };

  const dayMaster = dGz[0];
  const dmEl = STEM_WUXING[dayMaster];
  const mBranch = mGz[1];
  const yBranch = yGz[1];

  // Target year ganzhi (e.g. 2026 丙午 / 2027 丁未 赤马红羊)
  const targetSolar = Solar.fromYmdHms(input.targetYear, 6, 15, 12, 0, 0);
  const targetYearGanzhi = targetSolar.getLunar().getEightChar().getYear();
  const isRedGoatWave = input.targetYear === 2026 || input.targetYear === 2027;

  // Lookup 60 Jiazi talisman & Beidou star
  const jiaziRecord = JIAZI_LIST.find((r) => r.ganzhi === yGz) ?? JIAZI_LIST[0];
  const beidouStar = getBeidouByYearBranch(yBranch);

  // Seasonal climate & Chonghe (冲和) prescription engine
  const isWinter = ['亥', '子', '丑'].includes(mBranch);
  const isSummer = ['巳', '午', '未'].includes(mBranch);
  const isAutumn = ['申', '酉', '戌'].includes(mBranch);
  const isSpring = ['寅', '卯', '辰'].includes(mBranch);

  const seasonClimate = isWinter
    ? '仲冬嚴寒 · 寒濕偏凝（重在暖局疏滯）'
    : isSummer
      ? '炎夏燥烈 · 火土易亢（重在潤燥既濟）'
      : isAutumn
        ? '金秋肅降 · 燥金偏涼（重在溫潤通達）'
        : '仲春生發 · 木氣漸盛（重在清和涵養）';

  // Self + Resource strength vs Drain
  const selfPower = scores[dmEl] + scores[PRODUCED_BY[dmEl]];
  const isStrong = selfPower / total >= 0.46;

  // Determine favorable Chonghe element (冲和喜用) with climate & Red-Horse/Goat awareness
  let fav: WuXing;
  let sec: WuXing;

  if (yGz === '己未' && isRedGoatWave) {
    // 1979 己未 encountering 2027 丁未本命年 / 赤马红羊 -> 北方坎水润燥 + 震木通关
    fav = '水';
    sec = '木';
  } else if (isWinter && (scores['土'] / total >= 0.34 || scores['水'] / total >= 0.32)) {
    // Deep winter heavy earth (e.g., 1981 庚申 己丑 戊戌) or freezing water -> Wood loosens heavy earth + Fire warms winter
    fav = scores['土'] / total >= 0.32 ? '木' : '火';
    sec = fav === '木' ? '火' : '木';
  } else if (dmEl === '水' && isSpring && (scores['木'] / total >= 0.25 || isRedGoatWave)) {
    // Water born in spring (e.g., 1984 甲子 丙寅 壬辰) encountering Red-Horse/Goat fire -> Metal generates Water to cool & guard
    fav = '金';
    sec = '水';
  } else if (isSummer || (isRedGoatWave && (scores['火'] + scores['土']) / total >= 0.45)) {
    // Hot/dry chart -> Water cools & Metal generates water
    fav = '水';
    sec = '金';
  } else if (isStrong) {
    // Strong day master -> gentle drain (Output) or balance (Controller)
    fav = PRODUCES[dmEl];
    sec = CONTROLLED_BY[dmEl];
  } else {
    // Weak day master -> Resource or Companion
    fav = PRODUCED_BY[dmEl];
    sec = dmEl;
  }

  // Map favorable WuXing -> Jade Material (strictly 1-to-1 WuXing color harmony)
  const jadeMap: Record<WuXing, JadeMaterialId> = {
    水: 'black_jade',
    木: 'duck_egg',
    金: 'white_jade',
    土: 'yellow_jade',
    火: 'warm_red_jade',
  };
  const recommendedJade = jadeMap[fav];

  // Map Headpiece according to star virtue, WuXing & gender
  let recommendedHeadpiece: HeadpieceId = 'T01_cloud';
  if (fav === '水' && isRedGoatWave) {
    recommendedHeadpiece = 'T02_taiji_cloud'; // 水火既济 · 太极玄珠云
  } else if (input.gender === 'female' && (beidouStar.starIndex === 0 || beidouStar.starIndex === 3)) {
    recommendedHeadpiece = 'T04_baoping'; // 女命贪狼/文曲 · 灵芝宝瓶
  } else if (beidouStar.starIndex === 4 || beidouStar.starIndex === 5 || beidouStar.starIndex === 6) {
    recommendedHeadpiece = input.gender === 'male' ? 'T03_chi_dragon' : 'T01_cloud';
  } else {
    recommendedHeadpiece = 'T01_cloud';
  }

  // Cord & bead pairings for Jade & Lightning Wood to complete the Chonghe loop
  const jadeCordId = fav === '金' || fav === '水' ? (isRedGoatWave && yBranch === '未' ? 'cinnabar' : 'chestnut') : 'cinnabar';
  const jadeBeadId =
    recommendedJade === 'black_jade'
      ? 'duck_egg_bead'
      : recommendedJade === 'white_jade'
        ? 'white_jade_bead'
        : recommendedJade === 'duck_egg'
          ? 'duck_egg_bead'
          : 'nanhong_bead';

  // Lightning Wood (震木阳木 + 雷火) pairing: dynamically balance with bead & groove tone
  const woodCordId = fav === '水' || fav === '金' ? 'obsidian' : 'cinnabar';
  const woodBeadId =
    fav === '水' ? 'black_jade_bead' : fav === '金' ? 'white_jade_bead' : fav === '火' ? 'nanhong_bead' : 'duck_egg_bead';
  const woodGrooveStyle: WoodGrooveStyle = fav === '火' ? 'cinnabar' : 'antique_gold';

  const dirInfo = DIR_LABELS[input.direction];

  const headlineMap: Record<WuXing, string> = {
    水: '以北水潤燥 · 既濟沖和',
    木: '以震木疏滯 · 生發調候',
    金: '以金白生水 · 清潤護元',
    土: '以厚土載物 · 固本培中',
    火: '以溫火融寒 · 暖局通明',
  };

  const diagnosisParagraphs = [
    `四柱排盤為「${pillars.map((p) => p.ganzhi).join(' · ')}」，年命納音【${pillars[0].nayin}】，日主【${dayMaster}${dmEl}】生於${mBranch}月（${seasonClimate}）。`,
    `年支【${yBranch}】歸屬《北斗七元金玄羽章》${beidouStar.orderName}【${beidouStar.starName}（${beidouStar.dipperName}星）】，對應《靈飛六甲》${jiaziRecord.palace}【${yGz}${jiaziRecord.palace.replace('宮', '')}玉女】（名${jiaziRecord.yunuName}，字${jiaziRecord.yunuZi}）。`,
    `結合現居${dirInfo.name}（${dirInfo.trigram}）與${input.targetYear}【${targetYearGanzhi}】歲氣${isRedGoatWave ? '（丙午丁未「赤馬紅羊」火旺之際）' : ''}，本局沖和樞紐在於補【${fav}】佐【${sec}】，使五行生克流通而不偏亢。`,
  ];

  const jadeReasonMap: Record<JadeMaterialId, string> = {
    black_jade: `首推【和田青黑·塔青墨玉】：以北方坎水青黑之氣潤澤火土燥亢，薄邊透青又暗生木氣，配鴨蛋青玉勒子達成水木相涵、水火既濟。`,
    duck_egg: `首推【和田鴨蛋青】：青色屬木、玉質溫潤如水，善疏厚土凝滯，兼呼應道藏玉女清韻；配暗朱砂紅繩點睛調候，清潤不寒。`,
    white_jade: `首推【和田羊脂白玉】：白玉屬金，金生真水以護元辰，清潤凝脂、化解歲氣火燥，男女皆宜且最具古玉溫雅氣度。`,
    yellow_jade: `首推【和田黃沁暖玉】：坤艮栗黃厚載固本，收斂飄散之水木浮氣，使全盤重心沉穩安和。`,
    warm_red_jade: `首推【和田紅沁暖白玉】：離火溫潤氣韻融化嚴冬寒濕，配啞光南紅頂珠溫煦護身，兼得玉潤與暖陽之和。`,
  };

  const woodReason =
    `同步配置【天然老雷擊棗木佩】：雷擊木本屬「震雷入木」之陽木正氣，內蘊剛直生發之力；` +
    (fav === '水' || fav === '金'
      ? `本命偏喜${fav}清潤，故以【${woodBeadId === 'white_jade_bead' ? '羊脂白玉勒子' : '青黑墨玉勒子'}】與沉穩玄青繩制衡木火燥性，做到「木剛而不燥、水潤而不寒」。`
      : `正合本局需陽木疏通、暖火調候之機，配【${woodBeadId === 'nanhong_bead' ? '啞光南紅珠' : '鴨蛋青玉勒子'}】與暗朱砂紅繩，木火通明、溫厚鎮護。`);

  return {
    solarStr: `${input.year}年${input.month}月${input.day}日` + (input.hour !== null ? ` ${String(input.hour).padStart(2, '0')}時` : '（時辰未定）'),
    lunarStr: `農曆 ${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    pillars,
    dayMaster,
    dayMasterElement: dmEl,
    yearNayin: pillars[0].nayin,
    wuxingScores,
    seasonClimate,
    targetYearGanzhi,
    jiaziRecord,
    beidouStar,
    favorableElement: fav,
    secondaryElement: sec,
    recommendedJade,
    recommendedHeadpiece,
    jadeCordId,
    jadeBeadId,
    woodCordId,
    woodBeadId,
    woodGrooveStyle,
    diagnosisHeadline: headlineMap[fav],
    diagnosisParagraphs,
    jadeReason: jadeReasonMap[recommendedJade],
    woodReason,
  };
}
