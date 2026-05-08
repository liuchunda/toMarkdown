# to-markdown Skill：功能说明与流程

本文档梳理 **to-markdown** 编排型 Skill 的定位、能力边界、端到端流程，并用流程图说明执行路径。细则仍以仓库根目录 [`SKILL.md`](./SKILL.md) 为准。

---

## 1. 定位与核心价值

**to-markdown** 将「一段文字」或「本地支持的文件」**稳定、可复现**地转为结构清晰的 **`.md` 文件**，并优先落盘而非只在对话里输出长文。

| 特点 | 说明 |
|------|------|
| **编排型** | 用脚本、解析库、确定性规则完成转换，**不把大段原文交给模型自由重写**。 |
| **省 token** | 模型仅在必要时做轻量结构整理；默认不「润色」正文。 |
| **可验收** | 同输入多次运行，输出应基本一致；失败时返回明确错误码与可操作说明。 |

---

## 2. 支持范围与边界

### 2.1 当前承诺支持的输入

| 类型 | 说明 |
|------|------|
| 直接文本 | 无文件路径的一段内容 |
| `.txt` | 纯文本 |
| `.md` | 仅做 Markdown 规范化 |
| `.html` / `.htm` | HTML → Markdown（如 turndown） |
| `.json` / `.yaml` / `.yml` | 解析后用固定模板渲染为 MD |
| `.csv` | 解析后优先渲染为表格 |
| `.xlsx` / `.xls` | Excel → Markdown 表格等 |
| `.docx` | `mammoth` → HTML → Markdown → normalize |

### 2.2 非目标（不要假装支持）

- 像素级排版还原、复杂版式高保真
- **PDF、OCR、扫描件、旧版 `.doc`、纯图片文档**（除非后续单独扩展）
- 信息不足时**凭空补结构或补事实**；复杂场景优先 **warning + 保守保留原意**

---

## 3. 输入类型与转换模式

识别阶段将请求归为两类输入，并为文件按扩展名映射 **detected_format** 与 **conversion_mode**：

```text
text_input   → 通常为 plain-text（原始文本）
file_input   → 按扩展名路由到 html / structured-data / docx / excel / …
```

**conversion_mode** 与格式的典型对应（实现见 `scripts/classify-input.ts`）：

| conversion_mode | 典型格式 |
|-----------------|----------|
| `plain-text` | `text`, `txt` |
| `markdown-normalize` | `md` |
| `html` | `html` |
| `structured-data` | `json`, `yaml`, `csv` |
| `docx` | `docx` |
| `excel` | `xlsx`, `xls` |

---

## 4. 端到端阶段（六阶段）

1. **识别输入**：`text_input` / `file_input`；不支持的扩展名直接失败（如 `UNSUPPORTED_FORMAT`）。
2. **Doctor / Bootstrap**：检查依赖与脚本就绪；失败应**明确原因**，避免静默降级（除非 Skill 明确说明安全降级且已告知用户）。
3. **按格式转换**：各格式走独立管道（见下节流程图）。
4. **规范化输出**：统一 ATX 标题、列表符号、代码 fence、空行等（`normalize-markdown` 等）。
5. **写入文件**：默认**不覆盖**已存在文件，自动追加 `-1`、`-2`…；仅当显式允许 `overwrite` 时覆盖。文本输入需用户确认路径，**不默认写入 Skill 目录**；若给的是目录，可用首句/首行生成文件名。
6. **返回结果**：`ok`、格式、模式、输出路径、`warnings` 等（见 `SKILL.md` 中的 JSON 约定）。

---

## 5. 流程图

### 5.1 总览：从请求到 `.md`

```mermaid
flowchart TD
  A[用户请求：转 MD] --> B{输入类型}
  B -->|一段文字| C[text_input]
  B -->|本地路径| D[file_input]

  C --> E[分类：plain-text]
  D --> F{按扩展名分类}

  F -->|.txt| FT[plain-text]
  F -->|.md| FM[markdown-normalize]
  F -->|.html / .htm| FH[html]
  F -->|.json / .yaml / .yml / .csv| FD[structured-data]
  F -->|.docx| FX[docx]
  F -->|.xlsx / .xls| FE[excel]
  F -->|其他| G[失败：UNSUPPORTED_FORMAT]

  E --> I[Doctor / Bootstrap]
  FT --> I
  FM --> I
  FH --> I
  FD --> I
  FX --> I
  FE --> I

  I -->|失败| J[失败：BOOTSTRAP_FAILED 等]
  I -->|通过| K[按模式执行转换]

  K --> L[Markdown 规范化]
  L --> M[解析输出路径 / 防覆盖策略]
  M --> N[写入 .md]
  N --> O[返回：路径 + warnings + 元数据]
```

### 5.2 各格式转换路径（实现逻辑概览）

```mermaid
flowchart LR
  subgraph text["文本 / .txt"]
    T1[本地规则：换行、段落、列表、键值对等] --> T2[render → normalize]
  end

  subgraph md[".md"]
    M1[仅 normalize，不大改语义]
  end

  subgraph html[".html / .htm"]
    H1[turndown 等 HTML→MD] --> H2[normalize]
  end

  subgraph data[".json / .yaml / .csv"]
    D1[解析结构化数据] --> D2[模板渲染为文档树] --> D3[render → normalize]
  end

  subgraph docx[".docx"]
    X1[mammoth → HTML] --> X2[HTML → MD] --> X3[normalize]
  end

  subgraph excel[".xlsx / .xls"]
    E1[表格解析] --> E2[MD 表格等] --> E3[normalize]
  end
```

### 5.3 CLI 与「文本必须带输出路径」

```mermaid
flowchart TD
  P[cli.ts] --> Q{--doctor?}
  Q -->|是| R[环境检查提示后退出]
  Q -->|否| S{--text 或 --file}
  S -->|缺参| T[打印用法，退出码 1]
  S -->|--text 且无 --output| U[提示必须指定输出路径，退出码 1]
  S -->|合法请求| V[convertToMarkdown]
  V --> W{--json?}
  W -->|是| X[JSON 结果]
  W -->|否| Y[人类可读：路径 / 格式 / 模式 / 警告]
```

---

## 6. 关键输出约定

成功时建议字段含义与 [`SKILL.md`](./SKILL.md) 一致，包括：

- `ok`、`input_type`、`detected_format`、`conversion_mode`
- `output_path`、`warnings`、`metadata`（可选）

常见错误码：`UNSUPPORTED_FORMAT`、`FILE_NOT_FOUND`、`READ_FAILED`、`BOOTSTRAP_FAILED`、`PARSE_FAILED`、`CONVERT_FAILED`、`WRITE_FAILED`。

**Warning** 应具体、可行动（例如：DOCX 版式已简化、CSV 列过宽、HTML 含导航/页脚等），避免空洞表述。

---

## 7. 实现与仓库结构（速查）

| 方向 | 说明 |
|------|------|
| 入口 | `scripts/cli.ts`（`--doctor` / `--text` / `--file` / `--output` / `--json` / `--overwrite`） |
| 编排 | `scripts/convert.ts` 调用分类、bootstrap、各格式转换、写文件 |
| 分类 | `scripts/classify-input.ts` |
| 规范 | `scripts/normalize-markdown.ts`、`scripts/render-markdown.ts` |

更细的实现 handoff 若需单独文档，可补充 `IMPLEMENTATION-HANDOFF.zh-CN.md`（见 `SKILL.md` 引用）。

---

## 8. 初版验收要点（与 Skill 一致）

1. 安装后核心格式可直接使用。  
2. 文本输入能生成 `.md`。  
3. 各支持格式能自动路由并产出 `.md`。  
4. 重复运行输出基本稳定。  
5. 失败信息明确易懂。

---

*本文件为功能与流程梳理，与 `README.md`、`SKILL.md` 配套使用。*
