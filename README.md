# Dark Forest: Crisis Command

原创 Web 端沉浸式策略叙事游戏 MVP。玩家作为危机指挥官，在高压观测环境下平衡能源、算力、信任、工业、威慑与暴露，跨越 18 个回合争取文明生存窗口。

## Quick Start

```bash
npm install
npm run dev
```

其他常用命令：

```bash
npm run lint
npm run test
npm run build
```

## 已实现内容
- Vite + React + TypeScript 可运行项目
- 指挥总览、理事会、研究、行动、时间线、终局总结六大界面
- 观察 -> 分析 -> 决策 -> 执行 -> 后果 的回合循环
- 40 个事件、8 名角色、12 个研究节点、6 项专项行动
- Seed RNG 可复现开局
- `localStorage` 保存 / 读取
- Vitest 核心引擎测试

## 游戏说明
- 每回合会出现一个主事件，玩家先选分支，再决定是否搭配专项行动
- 研究每回合自动推进，高威胁下会触发理论锁死与路线转向
- 时间线会记录即时后果与延迟后果
- 终局取决于威慑、信任、暴露、工业与文明保全成果

## 截图占位
- `docs/screenshots/dashboard-placeholder.png`
- `docs/screenshots/council-placeholder.png`
- `docs/screenshots/research-placeholder.png`

## 文档
- [GDD](./docs/GDD.md)
- [Narrative](./docs/NARRATIVE.md)
- [Systems](./docs/SYSTEMS.md)
- [Roadmap](./docs/ROADMAP.md)

## 工程结构

```text
src/
  app/        应用壳、样式、热键、存档
  data/       角色、事件、研究、行动数据
  engine/     类型、随机、状态推进、测试
  ui/         组件层
```

## 许可与素材
所有代码、文本和视觉样式均为本仓库内原创实现，不包含受版权限制的原文复制素材。
