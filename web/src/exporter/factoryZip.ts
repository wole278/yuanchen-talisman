import JSZip from 'jszip';
import { BaziDesignResult } from '../core/bazi';
import {
  BEAD_COLORS,
  CORD_COLORS,
  getJadeMaterial,
  HEADPIECES,
  HeadpieceId,
  JadeMaterialId,
  WoodGrooveStyle,
} from '../core/daozang';
import {
  buildBackEngravingCanvas,
  buildFrontFactoryCanvases,
  renderPlaqueToCanvas,
} from '../renderer/plaqueRenderer';

export interface ExportConfig {
  result: BaziDesignResult;
  jadeHeadpiece: HeadpieceId;
  jadeMaterial: JadeMaterialId;
  jadeCord: string;
  jadeBead: string;
  woodHeadpiece: HeadpieceId;
  woodGroove: WoodGrooveStyle;
  woodCord: string;
  woodBead: string;
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality = 0.95): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))),
      type,
      quality
    );
  });
}

function create4UpOverviewCanvas(
  c1: HTMLCanvasElement,
  c2: HTMLCanvasElement,
  c3: HTMLCanvasElement,
  c4: HTMLCanvasElement,
  labels: [string, string, string, string]
): HTMLCanvasElement {
  const w = c1.width;
  const h = c1.height;
  const pad = 32;
  const titleH = 56;
  const sheet = document.createElement('canvas');
  sheet.width = 2 * w + 3 * pad;
  sheet.height = 2 * (h + titleH) + 3 * pad;
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = '#F5F3EE';
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  ctx.fillStyle = '#242422';
  ctx.font = '28px "LXGW WenKai TC", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const items = [
    [c1, labels[0], pad, pad],
    [c2, labels[1], 2 * pad + w, pad],
    [c3, labels[2], pad, 2 * pad + h + titleH],
    [c4, labels[3], 2 * pad + w, 2 * pad + h + titleH],
  ] as const;

  for (const [img, lbl, px, py] of items) {
    ctx.drawImage(img, px, py);
    ctx.fillText(lbl, px + w / 2, py + h + titleH / 2);
  }
  return sheet;
}

export async function exportFactoryZipPackage(cfg: ExportConfig): Promise<void> {
  const { result } = cfg;
  const gz = result.jiaziRecord.ganzhi;
  const yunuFull = `${gz}${result.jiaziRecord.palace.replace('宮', '')}玉女符`;
  const jadeMat = getJadeMaterial(cfg.jadeMaterial);
  const jadeHead = HEADPIECES.find((h) => h.id === cfg.jadeHeadpiece)!;
  const woodHead = HEADPIECES.find((h) => h.id === cfg.woodHeadpiece)!;
  const jCord = CORD_COLORS.find((c) => c.id === cfg.jadeCord)?.name ?? '';
  const jBead = BEAD_COLORS.find((b) => b.id === cfg.jadeBead)?.name ?? '';
  const wCord = CORD_COLORS.find((c) => c.id === cfg.woodCord)?.name ?? '';
  const wBead = BEAD_COLORS.find((b) => b.id === cfg.woodBead)?.name ?? '';

  const zip = new JSZip();
  const rootName = `${gz}元辰本命符牌_厂家定制设计包`;
  const root = zip.folder(rootName)!;
  const dFront = root.folder('01_正面精雕工程图')!;
  const dBack = root.folder('02_背面精雕工程图')!;
  const dRender = root.folder('03_双材质正反效果图')!;

  // 1. Front 1:1 Engineering Artworks
  const { lineartCanvas, heightmapCanvas, transparentCanvas } = await buildFrontFactoryCanvases(
    result.jiaziRecord
  );
  dFront.file(`正面_${yunuFull}_1比1高清黑白净稿.png`, await canvasToBlob(lineartCanvas, 'image/png'));
  dFront.file(`正面_${yunuFull}_3D减地阳刻灰度高度图.png`, await canvasToBlob(heightmapCanvas, 'image/png'));
  dFront.file(`正面_${yunuFull}_透明背景PNG.png`, await canvasToBlob(transparentCanvas, 'image/png'));

  // 2. Back 1:1 Engineering Artworks (PNG + SVG)
  const { canvas: backPrintCanvas, svgText } = await buildBackEngravingCanvas(
    result.jiaziRecord,
    result.beidouStar,
    true
  );
  dBack.file(
    `背面_${result.beidouStar.starName}双环北斗与56字繁体楷书_1比1净稿.png`,
    await canvasToBlob(backPrintCanvas, 'image/png')
  );
  dBack.file(`背面_${result.beidouStar.starName}北斗与56字_矢量参考SVG.svg`, svgText);

  // 3. Render Jade Front/Back + Lightning Wood Front/Back
  const cJF = document.createElement('canvas');
  const cJB = document.createElement('canvas');
  const cWF = document.createElement('canvas');
  const cWB = document.createElement('canvas');

  await renderPlaqueToCanvas(cJF, {
    medium: 'jade',
    side: 'front',
    headpieceId: cfg.jadeHeadpiece,
    jadeMaterialId: cfg.jadeMaterial,
    woodGrooveStyle: cfg.woodGroove,
    cordId: cfg.jadeCord,
    beadId: cfg.jadeBead,
    jiazi: result.jiaziRecord,
    beidou: result.beidouStar,
  });
  await renderPlaqueToCanvas(cJB, {
    medium: 'jade',
    side: 'back',
    headpieceId: cfg.jadeHeadpiece,
    jadeMaterialId: cfg.jadeMaterial,
    woodGrooveStyle: cfg.woodGroove,
    cordId: cfg.jadeCord,
    beadId: cfg.jadeBead,
    jiazi: result.jiaziRecord,
    beidou: result.beidouStar,
  });
  await renderPlaqueToCanvas(cWF, {
    medium: 'lightning_wood',
    side: 'front',
    headpieceId: cfg.woodHeadpiece,
    jadeMaterialId: cfg.jadeMaterial,
    woodGrooveStyle: cfg.woodGroove,
    cordId: cfg.woodCord,
    beadId: cfg.woodBead,
    jiazi: result.jiaziRecord,
    beidou: result.beidouStar,
  });
  await renderPlaqueToCanvas(cWB, {
    medium: 'lightning_wood',
    side: 'back',
    headpieceId: cfg.woodHeadpiece,
    jadeMaterialId: cfg.jadeMaterial,
    woodGrooveStyle: cfg.woodGroove,
    cordId: cfg.woodCord,
    beadId: cfg.woodBead,
    jiazi: result.jiaziRecord,
    beidou: result.beidouStar,
  });

  dRender.file(`玉佩_${jadeMat.name}_正面效果图.jpg`, await canvasToBlob(cJF, 'image/jpeg', 0.95));
  dRender.file(`玉佩_${jadeMat.name}_背面效果图.jpg`, await canvasToBlob(cJB, 'image/jpeg', 0.95));
  dRender.file(`雷击枣木佩_正面效果图.jpg`, await canvasToBlob(cWF, 'image/jpeg', 0.95));
  dRender.file(`雷击枣木佩_背面效果图.jpg`, await canvasToBlob(cWB, 'image/jpeg', 0.95));

  const overview = create4UpOverviewCanvas(cJF, cJB, cWF, cWB, [
    `玉佩方案：${jadeMat.name}（${jadeHead.shortName} · 正面陽刻）`,
    `玉佩方案：${jadeMat.name}（${result.beidouStar.dipperName}${result.beidouStar.starName} · 背面陰刻）`,
    `雷擊棗木佩：天然老雷擊木（${woodHead.shortName} · 正面陽刻）`,
    `雷擊棗木佩：天然老雷擊木（${result.beidouStar.dipperName}${result.beidouStar.starName} · 背面陰刻）`,
  ]);
  dRender.file(`${gz}双材质正反四视图总览.jpg`, await canvasToBlob(overview, 'image/jpeg', 0.94));

  // 4. Factory Manufacturing Spec (TXT)
  const specText = `================================================================
  ${gz}元辰本命符牌 · 厂家定制加工工艺说明单
================================================================

一、命理四柱与五行冲和说明
  - 生辰公历：${result.solarStr}（${result.lunarStr}）
  - 四柱排盘：${result.pillars.map((p) => p.ganzhi).join(' · ')}
  - 年命纳音：${result.yearNayin} ｜ 岁气参考：${result.targetYearGanzhi}
  - 所属玉女：${result.jiaziRecord.palace}【${yunuFull}】（名${result.jiaziRecord.yunuName}，字${result.jiaziRecord.yunuZi}）
  - 本命北斗：北斗${result.beidouStar.orderName}【${result.beidouStar.starName}（${result.beidouStar.dipperName}星）】
  - 冲和定位：${result.diagnosisHeadline}（补【${result.favorableElement}】佐【${result.secondaryElement}】）
  ${result.diagnosisParagraphs.map((p) => `  · ${p}`).join('\n')}

二、双材质定制规格（共用同一套 1:1 精雕工程图）
  [方案 A · 冲和玉佩]
  - 玉料：${jadeMat.name}
  - 牌头：${jadeHead.name}
  - 配饰：${jCord} + ${jBead}
  - 尺寸：通高 62~64mm（含牌头约 10mm）× 宽 34~35mm × 厚 7.5~8.0mm
  - 工艺：正面减地阳起深 0.8~1.0mm（亮字哑地、棱角 R0.25mm 柔光圆倒角）；
          背面微拱高抛素面 + 游丝阴刻深 0.30~0.40mm（槽内留细腻磨砂反差）。

  [方案 B · 天然老雷击枣木佩]
  - 木料：自然雷击阴干三年以上老枣木芯料（必须严格顺竖纹下料，忌火烧造假料）
  - 牌头：${woodHead.name}
  - 配饰：${wCord} + ${wBead}
  - 尺寸：通高 62~64mm × 宽 34~35mm × 厚 9.0~10.0mm（加厚防开裂）
  - 工艺：正面减地阳起深 1.0~1.2mm，背面阴刻深 0.35~0.50mm；
          2000~3000 目逐级精砂，薄层天然蜂蜡/核桃油手工抛光（严禁化学亮光厚漆）。

三、正面与背面雕刻核验铁律
  1. 正面符文请直接采用 01_正面精雕工程图 中的 1:1 净稿或 3D 高度图编程出刀路，
     严禁手工改笔或简化折数；符文外沿与牌身内边框均匀留白约 3mm。
  2. 背面北斗严格按真实天文刚体形态：斗勺在上、斗柄在下，天枢与摇光共居中轴线，
     6 条加粗连线直通圆点不断开（斗口敞开不封口）；
     本命星【${result.beidouStar.dipperName}·${result.beidouStar.starName}】为精确双环（星心+单圈外环）；
     小篆方印「${gz}」严格居中于摇光星与下边咒文之间。
  3. 背面 56 字正体繁体楷书《${result.beidouStar.chapterTitle}》（自上边左起顺时针 360° 贴边环刻，严禁改简体或错字）：
     ${result.beidouStar.mantra56}

（本设计包由「元辰本命符牌」模块化设计工坊本地生成，底本源自明《正统道藏》公版典籍）
`;
  root.file('00_厂家定制工艺说明单.txt', specText);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${rootName}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
