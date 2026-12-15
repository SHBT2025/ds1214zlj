# 侏罗纪：静默撤离

Three.js 程序化恐怖潜行游戏。单个 HTML 即可运行，模型、纹理、音效全部由代码生成，无外部素材。

**在线游玩：** https://shbt2025.github.io/ds1214zlj/

## 操作

- `W A S D` 移动，鼠标环视
- `Shift` 奔跑，`Ctrl / C` 蹲下切换
- `E` 互动 / 开门 / 躲藏
- `F` 手电筒
- 鼠标左键开枪，`R` 换弹
- `Esc` 暂停

## 运行

直接打开 `index.html` 或 `jurassic_park.html` 即可，需要联网加载 Three.js r185 CDN。

## 阶段文件

- `stage1.html`：主楼外观、大厅与第一人称控制器
- `stage2.html`：多房间主楼与迅猛龙视觉巡逻
- `stage3.html`：完整听觉、枪声广播与撤离任务
- `stage4.html`：完整版，与最终版一致

## 调试开关

- `?postfx=off`：关闭后处理链
- `?debug=collision`：显示碰撞 AABB、玩家胶囊与第三人称审计机位
- `?test=1`：暴露测试 API

## 源码

源码位于 `src/`，完整单文件由 `node tools/build.mjs` 生成。
