import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, Sparkles, Compass, Layers, CheckCircle2 } from 'lucide-react';
import { analyzeBaziAndChonghe, BirthInput, Direction, Gender } from './core/bazi';
import {
  BEAD_COLORS,
  CORD_COLORS,
  HEADPIECES,
  HeadpieceId,
  JADE_MATERIALS,
  JadeMaterialId,
  WoodGrooveStyle,
  WuXing,
} from './core/daozang';
import {
  buildBackEngravingCanvas,
  buildFrontFactoryCanvases,
  renderPlaqueToCanvas,
} from './renderer/plaqueRenderer';
import { exportFactoryZipPackage } from './exporter/factoryZip';

const WX_COLORS: Record<WuXing, string> = {
  木: '#4A7C59',
  火: '#B84434',
  土: '#B68D40',
  金: '#9A9EA4',
  水: '#2E5266',
};

const PRESETS: { label: string; input: BirthInput }[] = [
  {
    label: '1979 己未 · 武曲（上海）',
    input: { year: 1979, month: 6, day: 18, hour: null, gender: 'male', direction: 'east', targetYear: 2027 },
  },
  {
    label: '1981-01-20 庚申女 · 廉貞',
    input: { year: 1981, month: 1, day: 20, hour: null, gender: 'female', direction: 'east', targetYear: 2027 },
  },
  {
    label: '1984-02-28 甲子女 · 貪狼',
    input: { year: 1984, month: 2, day: 28, hour: null, gender: 'female', direction: 'east', targetYear: 2027 },
  },
];

export default function App() {
  const [input, setInput] = useState<BirthInput>(PRESETS[0].input);
  const result = useMemo(() => analyzeBaziAndChonghe(input), [input]);

  // User-customizable overrides (auto-sync to Chonghe defaults when birth input changes)
  const [jadeMat, setJadeMat] = useState<JadeMaterialId>(result.recommendedJade);
  const [jadeHead, setJadeHead] = useState<HeadpieceId>(result.recommendedHeadpiece);
  const [jadeCord, setJadeCord] = useState<string>(result.jadeCordId);
  const [jadeBead, setJadeBead] = useState<string>(result.jadeBeadId);

  const [woodHead, setWoodHead] = useState<HeadpieceId>(result.recommendedHeadpiece);
  const [woodGroove, setWoodGroove] = useState<WoodGrooveStyle>(result.woodGrooveStyle);
  const [woodCord, setWoodCord] = useState<string>(result.woodCordId);
  const [woodBead, setWoodBead] = useState<string>(result.woodBeadId);

  const [exporting, setExporting] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);

  const jadeFrontRef = useRef<HTMLCanvasElement>(null);
  const jadeBackRef = useRef<HTMLCanvasElement>(null);
  const woodFrontRef = useRef<HTMLCanvasElement>(null);
  const woodBackRef = useRef<HTMLCanvasElement>(null);

  const bpFrontRef = useRef<HTMLCanvasElement>(null);
  const bpBackRef = useRef<HTMLCanvasElement>(null);

  // Sync recommended Chonghe parameters whenever calculated result changes
  useEffect(() => {
    setJadeMat(result.recommendedJade);
    setJadeHead(result.recommendedHeadpiece);
    setJadeCord(result.jadeCordId);
    setJadeBead(result.jadeBeadId);
    setWoodHead(result.recommendedHeadpiece);
    setWoodGroove(result.woodGrooveStyle);
    setWoodCord(result.woodCordId);
    setWoodBead(result.woodBeadId);
  }, [result]);

  // Render Jade front & back
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (jadeFrontRef.current && !cancelled) {
        await renderPlaqueToCanvas(jadeFrontRef.current, {
          medium: 'jade',
          side: 'front',
          headpieceId: jadeHead,
          jadeMaterialId: jadeMat,
          woodGrooveStyle: woodGroove,
          cordId: jadeCord,
          beadId: jadeBead,
          jiazi: result.jiaziRecord,
          beidou: result.beidouStar,
        });
      }
      if (jadeBackRef.current && !cancelled) {
        await renderPlaqueToCanvas(jadeBackRef.current, {
          medium: 'jade',
          side: 'back',
          headpieceId: jadeHead,
          jadeMaterialId: jadeMat,
          woodGrooveStyle: woodGroove,
          cordId: jadeCord,
          beadId: jadeBead,
          jiazi: result.jiaziRecord,
          beidou: result.beidouStar,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [result, jadeMat, jadeHead, jadeCord, jadeBead, woodGroove]);

  // Render Authentic Lightning Wood front & back
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (woodFrontRef.current && !cancelled) {
        await renderPlaqueToCanvas(woodFrontRef.current, {
          medium: 'lightning_wood',
          side: 'front',
          headpieceId: woodHead,
          jadeMaterialId: jadeMat,
          woodGrooveStyle: woodGroove,
          cordId: woodCord,
          beadId: woodBead,
          jiazi: result.jiaziRecord,
          beidou: result.beidouStar,
        });
      }
      if (woodBackRef.current && !cancelled) {
        await renderPlaqueToCanvas(woodBackRef.current, {
          medium: 'lightning_wood',
          side: 'back',
          headpieceId: woodHead,
          jadeMaterialId: jadeMat,
          woodGrooveStyle: woodGroove,
          cordId: woodCord,
          beadId: woodBead,
          jiazi: result.jiaziRecord,
          beidou: result.beidouStar,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [result, woodHead, woodGroove, woodCord, woodBead, jadeMat]);

  // Render 1:1 Factory Blueprint Modal when opened
  useEffect(() => {
    if (!showBlueprint) return;
    let cancelled = false;
    (async () => {
      const { lineartCanvas } = await buildFrontFactoryCanvases(result.jiaziRecord);
      const { canvas: backCan } = await buildBackEngravingCanvas(
        result.jiaziRecord,
        result.beidouStar,
        true
      );
      if (cancelled) return;
      if (bpFrontRef.current) {
        bpFrontRef.current.width = lineartCanvas.width;
        bpFrontRef.current.height = lineartCanvas.height;
        bpFrontRef.current.getContext('2d')!.drawImage(lineartCanvas, 0, 0);
      }
      if (bpBackRef.current) {
        bpBackRef.current.width = backCan.width;
        bpBackRef.current.height = backCan.height;
        bpBackRef.current.getContext('2d')!.drawImage(backCan, 0, 0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showBlueprint, result]);

  const handleExportZip = async () => {
    setExporting(true);
    try {
      await exportFactoryZipPackage({
        result,
        jadeHeadpiece: jadeHead,
        jadeMaterial: jadeMat,
        jadeCord,
        jadeBead,
        woodHeadpiece: woodHead,
        woodGroove,
        woodCord,
        woodBead,
      });
    } finally {
      setExporting(false);
    }
  };

  const currentJadeSpec = JADE_MATERIALS.find((m) => m.id === jadeMat)!;

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div>
          <span className="hero-badge">正統道藏 · 上清瓊宮靈飛六甲 × 北斗七元金玄羽章</span>
          <h1 className="hero-title">元辰本命符牌</h1>
          <p className="hero-sub">
            六十甲子全符庫 · 節氣八字五行沖和推導 · 同步生成沖和玉佩與真雷擊棗木佩及廠家 1:1 精雕包
          </p>
        </div>
        <div className="preset-bar">
          {PRESETS.map((p) => (
            <button key={p.label} className="preset-btn" onClick={() => setInput(p.input)}>
              {p.label}
            </button>
          ))}
        </div>
      </header>

      {/* Birthdate & Chonghe Input Control Card */}
      <section className="control-card">
        <div className="input-grid">
          <div className="field">
            <label>公曆出生年</label>
            <input
              type="number"
              min={1920}
              max={2035}
              value={input.year}
              onChange={(e) => setInput({ ...input, year: Number(e.target.value) || 1979 })}
            />
          </div>
          <div className="field">
            <label>月</label>
            <input
              type="number"
              min={1}
              max={12}
              value={input.month}
              onChange={(e) =>
                setInput({ ...input, month: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })
              }
            />
          </div>
          <div className="field">
            <label>日</label>
            <input
              type="number"
              min={1}
              max={31}
              value={input.day}
              onChange={(e) =>
                setInput({ ...input, day: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })
              }
            />
          </div>
          <div className="field">
            <label>時辰（可選）</label>
            <select
              value={input.hour === null ? '' : String(input.hour)}
              onChange={(e) =>
                setInput({ ...input, hour: e.target.value === '' ? null : Number(e.target.value) })
              }
            >
              <option value="">時辰未知（三柱）</option>
              <option value="0">子時 (23-01)</option>
              <option value="2">丑時 (01-03)</option>
              <option value="4">寅時 (03-05)</option>
              <option value="6">卯時 (05-07)</option>
              <option value="8">辰時 (07-09)</option>
              <option value="10">巳時 (09-11)</option>
              <option value="12">午時 (11-13)</option>
              <option value="14">未時 (13-15)</option>
              <option value="16">申時 (15-17)</option>
              <option value="18">酉時 (17-19)</option>
              <option value="20">戌時 (19-21)</option>
              <option value="22">亥時 (21-23)</option>
            </select>
          </div>
          <div className="field">
            <label>性別</label>
            <select
              value={input.gender}
              onChange={(e) => setInput({ ...input, gender: e.target.value as Gender })}
            >
              <option value="male">男命</option>
              <option value="female">女命</option>
            </select>
          </div>
          <div className="field">
            <label>常居方位</label>
            <select
              value={input.direction}
              onChange={(e) => setInput({ ...input, direction: e.target.value as Direction })}
            >
              <option value="east">東方震木（滬蘇浙等）</option>
              <option value="south">南方離火（粵桂等）</option>
              <option value="west">西方兌金（川渝陝等）</option>
              <option value="north">北方坎水（京津東北等）</option>
              <option value="center">中原坤土（豫鄂湘皖等）</option>
            </select>
          </div>
          <div className="field">
            <label>流年歲氣</label>
            <select
              value={input.targetYear}
              onChange={(e) => setInput({ ...input, targetYear: Number(e.target.value) })}
            >
              <option value={2026}>2026 丙午（赤馬）</option>
              <option value={2027}>2027 丁未（紅羊）</option>
              <option value={2028}>2028 戊申</option>
            </select>
          </div>
        </div>
      </section>

      {/* Dual Material Showcase: 1 Jade Pendant + 1 Authentic Lightning Wood Pendant */}
      <section className="dual-grid">
        {/* Scheme A: Chonghe Jade Pendant */}
        <article className="plaque-card">
          <div className="plaque-card-header">
            <div>
              <h2 className="plaque-card-title">
                方案一 · 沖和玉佩（{currentJadeSpec.name}）
              </h2>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                {currentJadeSpec.subtitle}
              </div>
            </div>
            <span className="plaque-tag">補{currentJadeSpec.element} · 沖和推薦</span>
          </div>

          <div className="canvas-pair">
            <div className="canvas-frame">
              <canvas ref={jadeFrontRef} />
              <span className="canvas-label">正面 · 減地陽刻</span>
            </div>
            <div className="canvas-frame">
              <canvas ref={jadeBackRef} />
              <span className="canvas-label">背面 · {result.beidouStar.dipperName}雙環陰刻</span>
            </div>
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">五行玉色</span>
            {JADE_MATERIALS.map((m) => (
              <button
                key={m.id}
                className={`pill-btn ${jadeMat === m.id ? 'active' : ''}`}
                onClick={() => setJadeMat(m.id)}
              >
                <span className="color-dot" style={{ background: m.swatchHex }} />
                {m.name.split(' · ')[0].replace('和田', '')}({m.element})
              </button>
            ))}
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">道家牌頭</span>
            {HEADPIECES.map((h) => (
              <button
                key={h.id}
                className={`pill-btn ${jadeHead === h.id ? 'active' : ''}`}
                onClick={() => setJadeHead(h.id)}
                title={h.desc}
              >
                {h.shortName}
              </button>
            ))}
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">繩珠配飾</span>
            {CORD_COLORS.map((c) => (
              <button
                key={c.id}
                className={`pill-btn ${jadeCord === c.id ? 'active' : ''}`}
                onClick={() => setJadeCord(c.id)}
              >
                <span className="color-dot" style={{ background: c.hex }} />
                {c.name.slice(0, 3)}
              </button>
            ))}
            {BEAD_COLORS.map((b) => (
              <button
                key={b.id}
                className={`pill-btn ${jadeBead === b.id ? 'active' : ''}`}
                onClick={() => setJadeBead(b.id)}
              >
                <span className="color-dot" style={{ background: b.hex }} />
                {b.name.slice(0, 3)}
              </button>
            ))}
          </div>

          <p className="reason-box">{result.jadeReason}</p>
        </article>

        {/* Scheme B: Authentic Lightning-Struck Jujube Wood Pendant */}
        <article className="plaque-card">
          <div className="plaque-card-header">
            <div>
              <h2 className="plaque-card-title">方案二 · 天然老雷擊棗木佩（真木紋 PBR）</h2>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                震雷入木 · 細密豎紋與微碳化雷紋包漿，順豎紋加厚 9~10mm 防開裂
              </div>
            </div>
            <span className="plaque-tag wood">陽木正氣 · 標配對佩</span>
          </div>

          <div className="canvas-pair">
            <div className="canvas-frame">
              <canvas ref={woodFrontRef} />
              <span className="canvas-label">正面 · 減地陽刻</span>
            </div>
            <div className="canvas-frame">
              <canvas ref={woodBackRef} />
              <span className="canvas-label">背面 · {result.beidouStar.dipperName}雙環陰刻</span>
            </div>
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">槽底顯色</span>
            {(
              [
                ['antique_gold', '啞光淡金微沁'],
                ['cinnabar', '暗朱砂粉微沁'],
                ['raw_wood', '原木清雕本色'],
              ] as [WoodGrooveStyle, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                className={`pill-btn ${woodGroove === id ? 'active' : ''}`}
                onClick={() => setWoodGroove(id)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">道家牌頭</span>
            {HEADPIECES.map((h) => (
              <button
                key={h.id}
                className={`pill-btn ${woodHead === h.id ? 'active' : ''}`}
                onClick={() => setWoodHead(h.id)}
                title={h.desc}
              >
                {h.shortName}
              </button>
            ))}
          </div>

          <div className="swatch-row">
            <span className="swatch-group-label">繩珠制衡</span>
            {CORD_COLORS.map((c) => (
              <button
                key={c.id}
                className={`pill-btn ${woodCord === c.id ? 'active' : ''}`}
                onClick={() => setWoodCord(c.id)}
              >
                <span className="color-dot" style={{ background: c.hex }} />
                {c.name.slice(0, 3)}
              </button>
            ))}
            {BEAD_COLORS.map((b) => (
              <button
                key={b.id}
                className={`pill-btn ${woodBead === b.id ? 'active' : ''}`}
                onClick={() => setWoodBead(b.id)}
              >
                <span className="color-dot" style={{ background: b.hex }} />
                {b.name.slice(0, 3)}
              </button>
            ))}
          </div>

          <p className="reason-box">{result.woodReason}</p>
        </article>
      </section>

      {/* Bazi & Daozang Spec Analysis Panels */}
      <section className="analysis-grid">
        <div className="panel-card">
          <h3 className="panel-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Compass size={18} /> 節氣四柱與五行沖和推演
            </span>
            <span style={{ fontSize: 13, color: 'var(--accent-cinnabar)' }}>
              {result.diagnosisHeadline}
            </span>
          </h3>

          <div className="pillars-row">
            {result.pillars.map((p) => (
              <div key={p.label} className="pillar-box">
                <div className="pillar-lbl">{p.label}</div>
                <div className="pillar-gz">{p.ganzhi}</div>
                <div className="pillar-nayin">{p.nayin}</div>
              </div>
            ))}
          </div>

          <div className="wx-bars">
            {(['木', '火', '土', '金', '水'] as WuXing[]).map((wx) => (
              <div key={wx} className="wx-item">
                <div>
                  <strong>{wx}</strong> · {result.wuxingScores[wx]}%
                </div>
                <div className="wx-track">
                  <div
                    className="wx-fill"
                    style={{
                      width: `${Math.min(100, result.wuxingScores[wx] * 2.2)}%`,
                      background: WX_COLORS[wx],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 13.5, color: 'var(--ink)' }}>
            {result.diagnosisParagraphs.map((txt, i) => (
              <p key={i} style={{ margin: '6px 0' }}>
                {txt}
              </p>
            ))}
          </div>
        </div>

        <div className="panel-card">
          <h3 className="panel-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} /> 道藏典據與雕刻工藝標準
            </span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              No.{result.jiaziRecord.code} · {result.jiaziRecord.ganzhi}
            </span>
          </h3>

          <div style={{ fontSize: 13.5 }}>
            <p style={{ margin: '0 0 8px' }}>
              <strong>正面符膽</strong>：《上清瓊宮靈飛六甲左右上符》{result.jiaziRecord.palace}【
              {result.jiaziRecord.ganzhi}
              {result.jiaziRecord.palace.replace('宮', '')}玉女符】（名
              <strong>{result.jiaziRecord.yunuName}</strong>，字
              <strong>{result.jiaziRecord.yunuZi}</strong>），按統一工業標準加粗順滑、四周留白{' '}
              <code>3 mm</code>，減地陽起（玉 <code>0.8~1.0 mm</code> / 木{' '}
              <code>1.0~1.2 mm</code>）。
            </p>
            <p style={{ margin: '0 0 8px' }}>
              <strong>背面星垣</strong>：《北斗七元金玄羽章》{result.beidouStar.orderName}【
              {result.beidouStar.starName}（{result.beidouStar.dipperName}星雙環）】，
              {result.beidouStar.virtue}；小篆方印「<strong>{result.jiaziRecord.ganzhi}</strong>
              」居中落於搖光正下方。
            </p>
          </div>

          <div className="mantra-quote">
            <div style={{ fontSize: 12, color: 'var(--accent-cinnabar)', marginBottom: 4 }}>
              《{result.beidouStar.chapterTitle}》（56 字正體繁體貼邊環刻）
            </div>
            {result.beidouStar.mantraFormatted.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button className="secondary-btn" onClick={() => setShowBlueprint(true)}>
              <Eye size={15} /> 檢視正反 1:1 精雕淨稿
            </button>
          </div>
        </div>
      </section>

      {/* One-Click Factory Package Export Bar */}
      <section className="export-bar">
        <div>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} /> 一鍵導出廠家定制設計包（ZIP）
          </h3>
          <p>
            內含正面 1:1 黑白淨稿與 3D 灰度高度圖、背面 1:1 淨稿與矢量 SVG、玉佩與雷擊木四視圖總覽及工藝說明單（純本地生成，零數據上傳）
          </p>
        </div>
        <button className="primary-btn" onClick={handleExportZip} disabled={exporting}>
          <Download size={16} />
          {exporting ? '正在打包廠家設計包...' : `下載 ${result.jiaziRecord.ganzhi} 廠家定制包 (ZIP)`}
        </button>
      </section>

      <footer className="footer-note">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <CheckCircle2 size={14} /> 典籍底本源自明《正統道藏》公版影印與《北斗七元金玄羽章》 ·
          開源字體採用霞鶩文楷 TC (SIL OFL) · 傳統紋飾與工藝輔助設計工具
        </span>
      </footer>

      {/* 1:1 Engraving Blueprint Inspection Modal */}
      {showBlueprint && (
        <div className="modal-backdrop" onClick={() => setShowBlueprint(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>
                {result.jiaziRecord.ganzhi} 正反 1:1 精雕工程淨稿預覽（可直接導入精雕機）
              </h3>
              <button className="secondary-btn" onClick={() => setShowBlueprint(false)}>
                關閉
              </button>
            </div>
            <div className="lineart-grid">
              <div className="lineart-box">
                <div style={{ fontSize: 13, marginBottom: 8, color: 'var(--ink-muted)' }}>
                  正面 1:1 淨稿（{result.jiaziRecord.ganzhi}玉女符 · 標準化線寬）
                </div>
                <canvas ref={bpFrontRef} />
              </div>
              <div className="lineart-box">
                <div style={{ fontSize: 13, marginBottom: 8, color: 'var(--ink-muted)' }}>
                  背面 1:1 淨稿（{result.beidouStar.dipperName}雙環 · 56字繁體楷書 · 「
                  {result.jiaziRecord.ganzhi}」篆印）
                </div>
                <canvas ref={bpBackRef} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
