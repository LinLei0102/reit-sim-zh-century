# 汉化构建脚本

这些脚本产出了 `js/i18n-zh.js`，也是跟版时的流水线。它们**不参与运行时**，站点部署不需要这个目录。

## 约定

脚本默认读写仓库同级的 `work/` 目录（也可用参数指定站点根目录）：

```
work/
  corpus-final.json     待译语料 [{id, en, raw, origin}]
  unsafe-ids.json       不可译白名单（逻辑键/枚举/标识符）
  tagged-keys.json      打标得到的全部键
  chunks/chunk-NN.json  分片投喂给译者的输入
  zh/chunk-NN.json      译者回填 [{id, zh}]
  overrides.json        由片段重建的整句译文
  manual.json           人工补漏（单位片段等）
```

## 顺序

| 步骤 | 脚本 | 说明 |
|---|---|---|
| 1 | `1-tag-strings.mjs <repo> [--dry]` | 给展示用字符串插 `__LS(` / `__L`。跳过比较运算、`switch`、DOM 查询、属性名、`RegExp` 实参。**只对未打标的字面量插入**，可重复执行 |
| 1b | `1b-tag-slash-units.mjs` | 补打 `" / yr"`、`" / qtr"` 这类以斜杠开头的单位片段（第一步按路径规则会漏掉） |
| 2 | `2-safety.mjs` | 重算白名单：逻辑位置 + 与属性名重名的字面量 + 标识符形状 |
| 3 | `3-corpus.mjs tagged-keys.json` | 导出语料与分片 |
| 4 | `4-merge.mjs` | 合并译文 → `js/i18n-zh.js`；逐条校验占位符序列、标签集合、属性名集合，输出缺键 id |
| 5 | `5-metrics.mjs` | 统计打标点、词条数、体量 |

## 校验

| 脚本 | 作用 |
|---|---|
| `verify-browser.mjs` | headless 浏览器遍历全部界面，输出每屏拉丁词表与 JS 异常 |
| `verify-residual.mjs` | 与未汉化原版对拍，产出残留英文清单 |
| `verify-playthrough.mjs` | 自动打通 90 个回合，检查深层剧情的翻译与异常 |

依赖：`npm i puppeteer-core`，并设置 `EDGE` 路径（脚本内默认为 Windows 的 msedge）。

## 合并期的硬规则

* 占位符（`\u0000` → 译者看到的 `⟦0⟧`）数量、顺序必须一致，否则该条回退英文。
* HTML 标签名集合、属性名集合必须一致。
* 白名单里的键即使有译文也不会进语言包——宁可显示英文，也不让分支失效。
