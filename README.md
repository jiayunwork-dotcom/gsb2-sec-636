# 陶坊配料台

输入原料总重和件数，查看每件的泥料或釉料用量。配料计算在第一次选择材料时载入。

Node 22.23，`npm ci` 安装，`npm test` 跑单件用量和异常样本。`npm run build` 是 Angular CLI 生产构建，整个 `dist/` 同步到静态站，页面在 `kiln/browser/`。生产构建生成隐藏脚本映射（不写 `sourceMappingURL`、不含源码全文），构建结束后由 `tools/relocate-maps.mjs` 移到仓库外的 `source-maps/`，因此 `dist/` 里没有任何 `.map`、指向映射的链接或 `.ts` 源码。本机复演用 `npm run dev`，输出到 `local/`，不上站，开发版映射照常放在 `local/browser/` 并带调试内容。

在同一份源码上跑过两种构建后，按 `samples.json` 在对应产物上重放异常：

```sh
npm run -s sample -- production > live.json
npm run -s sample -- development > local.json
npm run frames -- development local.json
npm run frames -- production live.json
npm run compare -- live.json local.json
```

报告文件是数组，每份报告有本批内唯一的字符串 `id` 和从栈顶开始的 `frames`，每帧的 `file` 是脚本文件名，`line` 和 `column` 从 1 数。两批编号互不相干，也可各取一部分报告或帧做复演。`frames` 用相应配置的脚本映射把每帧解析成 `src` 下的源文件和从 1 数起的行、列；报告引用的脚本或其映射缺失时点名缺失文件并以非零退出，不输出半份结果。

`compare` 先把两批报告都经 `frames` 解析到源码位置，再按栈帧配对：两帧出自同一文件同一行即相同，列可不同；每份报告从栈顶往下取最长公共子序列作为配对分数，可跳过中间帧、不可颠倒顺序、同一帧不重复使用，同一行反复出现每次都算，不到两分不能配成一对。一份线上报告只能配一份复演，反之亦然。整批先追求最多配对数，再在其中追求总分最高；输出仍按线上报告的输入顺序逐份给 `id`，`matches` 列出这份报告在所有最优配法里可能配到的复演编号（按复演输入顺序、不重复），`canBeUnmatched` 表示它是否可能在某个最优配法里落单。脚本命令加 `-s` 可直接取得 JSON。
