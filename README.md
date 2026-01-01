# 陶坊配料台

输入原料总重和件数，查看每件的泥料或釉料用量。配料计算在第一次选择材料时载入。

Node 22.23，`npm ci` 安装，`npm test` 跑单件用量和异常样本。`npm run build` 是 Angular CLI 生产构建，整个 `dist/` 同步到静态站，页面在 `kiln/browser/`。本机复演用 `npm run dev`，输出到 `local/`，不上站。

在同一份源码上跑过两种构建后，按 `samples.json` 在对应产物上重放异常：

```sh
npm run -s sample -- production > live.json
npm run -s sample -- development > local.json
npm run frames -- development local.json
npm run frames -- production live.json
npm run compare -- live.json local.json
```

报告文件是数组，每份报告有本批内唯一的字符串 `id` 和从栈顶开始的 `frames`，每帧的 `file` 是脚本文件名，`line` 和 `column` 从 1 数。两批编号互不相干，也可各取一部分报告或帧做复演。`frames` 用相应配置的脚本映射输出源位置；`compare` 查找调用栈完全相同的复演，输出每份线上报告的 `id` 和对应的 `matches` 编号数组。脚本命令加 `-s` 可直接取得 JSON。
