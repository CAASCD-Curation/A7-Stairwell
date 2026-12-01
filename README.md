# 楼梯间 STAIRWELL · 垂直的过渡空间

以「楼梯间」为主题的线上策展网站。楼梯是建筑中最典型的过渡空间——连接上与下、内与外、现实与梦境。本项目以「之间」为核心概念，通过九组二元对立（分/合、上/下、动/静、连/隔、公/私、禁止/通行、平/偏、生/死、现实/梦境）组织近百个楼梯相关案例，涵盖电影、艺术、建筑与文学。

## 在线体验

**https://a7-stairwell.pages.dev**（Cloudflare Pages 自动部署，推送到 `main` 即更新）

## 网站结构

- **进入页**：黑白百叶窗，点击箭头转场进入
- **滚动楼梯**（`/`）：无限延伸的文字楼梯主页，滚轮控制运动，点击台阶立面查看二元对立的策展阐释
- **立体楼梯**（`/liti/index.html`）：3D 梯井展厅，案例照片悬挂于墙面
- **索引档案**（`/liti/index.html?work=1`）：案例索引 + 二分筛选 + 黑色图片画廊
- **关于 About**（`/liti/index.html?about=1`）：策展论述、展览单元、展览信息与支持方

## 技术栈

- Vite + React + TypeScript（滚动楼梯主页）
- Three.js（滚动楼梯与立体楼梯的 3D 场景）
- 索引档案 / About 页为独立静态页面（`public/liti/`）

## 本地开发

```bash
npm install
npm run dev      # 本地预览
npm run build    # 构建到 dist/（含 tsc 类型检查）
```

## 部署

Cloudflare Pages：Build command `npm run build`，Output `dist`，环境变量 `NODE_VERSION=20`。

---

策展人：楼梯间小组 · 中国美术学院
