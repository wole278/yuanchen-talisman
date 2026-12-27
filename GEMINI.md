# yuanchen-talisman · 元辰本命符牌

> **agent_baseline**：`1.0`　**子公司阶段**：`stage-1`　**领域**：`yijing`
> **默认数据级别**：`P0`（公开工具站点）　**发布模式**：`public_pages`（GitHub Pages）

## 核心定位
将《上清琼宫灵飞六甲左右上符》六十甲子玉女符、《北斗七元金玄羽章》七元玄章、节气四柱八字五行冲和推导、五大经典道家牌头与实时双材质（冲和玉佩 + 真雷击枣木佩）3D 浮雕渲染整合为模块化开源 Web 应用，并支持浏览器端一键导出厂家级 1:1 精雕定制设计包（ZIP）。

## 关键模块
- `data-pipeline/`：Python 离线资产提取与质检脚本（原始大 PDF 不入 Git）。
- `web/`：Vite + React + TypeScript 纯前端静态站点（`lunar-javascript` 排盘 + Canvas 3D PBR 渲染 + `JSZip` 厂家包导出）。
