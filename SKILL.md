---
name: to-markdown
description: 把一段文字或本地文档文件稳定转换成 Markdown 文件。只要用户提到“转成 md”“转成 markdown”“整理成 md 文件”“to-md”“to markdown”“把 html/docx/xlsx/xls/json/yaml/csv/txt 转成 md”“规范化 markdown”“导出 markdown 文档”等场景，就应该使用这个 skill。优先保证输出稳定、结构清晰、结果可落盘，而不是自由发挥改写内容。
---

# To Markdown

这个 skill 用来把支持的本地内容转换成结构稳定、可读性较好的 Markdown 文件。

亮点：尽量用脚本和确定性规则完成转换，减少把大段原文交给模型重写，在大模型时代更省 token。

它是一个“编排型 skill”，不是纯 prompt 改写器。优先使用脚本和成熟库完成确定性转换，只在必要时做轻量结构整理，不要无依据地重写原文。

## 核心目标

输入可能是以下任意一种：

- 一段文本
- 一个支持的本地文件路径

要完成的事情是：

1. 判断输入类型
2. 在需要时执行 doctor / bootstrap 检查
3. 选择正确的转换路径
4. 规范化输出内容
5. 生成 `.md` 文件
6. 返回输出路径、转换模式和 warning

## 当前稳定支持范围

当前核心支持格式：

- 原始文本
- `.txt`
- `.md`
- `.html` / `.htm`
- `.json`
- `.yaml` / `.yml`
- `.csv`
- `.xlsx`
- `.xls`
- `.docx`

当前不在稳定承诺范围内，除非后续明确扩展：

- `.pdf`
- OCR
- 扫描件
- `.doc`
- 图片型文档转 Markdown

## 非目标

不要假装提供这些能力：

- 像素级排版还原
- 复杂版式高保真恢复
- 未实现前提下的 OCR
- 在信息不足时凭空补结构或补事实

如果源文档结构复杂、无法可靠转换，优先保守保留原意，并明确输出 warning。

## 工作流程

不要跳过这些阶段。

### 阶段 1：识别输入

先把请求归类成：

- `text_input`
- `file_input`

如果是文件输入，就根据扩展名判断格式，只对支持的格式继续执行。

统一使用这些 conversion mode：

- `plain-text`
- `markdown-normalize`
- `html`
- `structured-data`
- `docx`
- `excel`

### 阶段 2：执行 Doctor / Bootstrap

转换前先验证当前格式所需的运行环境。

bootstrap 的目标是：

- 确保脚本文件存在
- 确保必要依赖已安装
- 不让未来的可选能力阻塞当前稳定能力

如果 bootstrap 无法完成：

- 明确失败
- 给出具体原因
- 除非降级路径安全且已清楚告知，否则不要静默降级

### 阶段 3：按格式转换

#### 原始文本 / `.txt`

优先使用本地规则处理。

至少要做：

- 统一换行符
- 段落切分
- 列表识别
- 简单标题候选识别
- 保留键值对风格文本

除非用户明确要求“润色/改写文案”，否则不要用大模型整体重写正文。

#### `.md`

只做格式规范化。

优先统一：

- 标题风格
- 列表标记
- 代码块 fence
- 空行和间距

默认不要做大范围语义改写。

#### `.html` / `.htm`

使用确定性的 HTML -> Markdown 路径。

当前可接受实现：

- `turndown`
- 或后续切到 `rehype-remark`

优先保留正文可读性。对导航栏、页脚、徽章区、展示型区块，不要粗暴全部转成难读的 Markdown；必要时保留少量 HTML，使结果更接近高质量 README 风格。

#### `.json` / `.yaml` / `.yml`

先解析成结构化数据，再使用固定模板渲染 Markdown。

优先：

- 对象键变成标题或键值块
- 数组渲染成列表或表格
- 尽量保持字段顺序稳定

#### `.csv`

确定性解析后，如果结构可读，则渲染成 Markdown 表格。

如果表格过宽或内容过长，要明确 warning，并在必要时使用安全降级表示。

#### `.docx`

固定使用这条链路：

1. `mammoth` 转 HTML
2. HTML 再转 Markdown
3. Markdown 再做 normalize

如果 HTML 中转链路可用，不要走不稳定或过时的直接 Markdown 导出路径。

始终对复杂版式保持警惕，并在必要时给出 warning。

### 阶段 4：规范化输出

统一应用 Markdown 输出规则。

推荐默认规则：

- 标题使用 ATX 风格（`#`）
- 列表统一用 `-`
- 代码块统一用 fenced code block
- 避免多余连续空行
- 文件结尾保留单个换行

### 阶段 5：写入文件

默认命名规则：

- 文件输入 -> 原文件同名 `.md`

补充规则：

- 文件输入默认可以使用源文件同目录
- 文本输入不要直接写入 skill 目录
- 文本输入应先向用户确认保存路径
- 如果用户给的是目录路径，可以自动用第一句话生成文件名

如果目标文件已存在：

- 默认不覆盖
- 自动生成 `-1`、`-2`、`-3` 后缀

只有实现显式允许 `overwrite` 时才覆盖原文件。

### 阶段 6：返回结果

始终返回：

- 是否成功
- 检测到的格式
- 转换模式
- 输出路径
- warning 列表

## 输出约定

推荐返回结构等价于：

```json
{
  "ok": true,
  "input_type": "text|file",
  "detected_format": "text|txt|md|html|json|yaml|csv|docx",
  "conversion_mode": "plain-text|markdown-normalize|html|structured-data|docx",
  "output_path": "path/to/output.md",
  "warnings": [],
  "metadata": {
    "title": "optional",
    "source_file": "optional"
  }
}
```

失败时优先使用明确错误码，例如：

- `UNSUPPORTED_FORMAT`
- `FILE_NOT_FOUND`
- `READ_FAILED`
- `BOOTSTRAP_FAILED`
- `PARSE_FAILED`
- `CONVERT_FAILED`
- `WRITE_FAILED`

## Warning 规范

warning 必须具体、可理解、可操作。

好的例子：

- `DOCX 文档包含复杂版式，输出已做简化。`
- `CSV 列数较多，Markdown 表格可读性可能下降。`
- `HTML 中可能包含导航或页脚等非正文内容。`

差的例子：

- `格式可能不太对。`
- `有些内容可能有问题。`

## 决策规则

遇到不确定情况时：

- 优先保留原意，而不是追求花哨格式
- 优先结构简单，而不是高风险推断
- 优先 warning，而不是瞎补内容

如果已经存在直接、稳定、确定性的转换路径，就不要改成自由生成式重写。

## 实现建议

保持分层实现。

推荐文件：

- `scripts/doctor.ts`
- `scripts/bootstrap.ts`
- `scripts/convert.ts`
- `scripts/classify-input.ts`
- `scripts/render-markdown.ts`
- `scripts/normalize-markdown.ts`

推荐测试样例目录：

- `test-fixtures/text/`
- `test-fixtures/html/`
- `test-fixtures/json/`
- `test-fixtures/yaml/`
- `test-fixtures/csv/`
- `test-fixtures/docx/`

## 验收标准

只有同时满足下面几点，才算初版可用：

1. 安装一个 skill 后，核心格式可直接使用
2. 文本输入能生成 `.md`
3. 每个支持格式都能自动路由并输出 `.md`
4. 同样输入重复运行时，输出基本稳定
5. 失败信息明确易懂

## 默认实现方向

除非用户明确改范围，否则默认假设：

- 第一版不做 PDF
- 第一版不做 OCR
- HTML 当前优先 `turndown`
- DOCX 采用 `mammoth -> html -> markdown`
- text/txt 使用本地规则整理

## 交接文档

需要实现范围、格式边界、bootstrap 设计、目录结构和分阶段计划时，继续参考：

- `IMPLEMENTATION-HANDOFF.zh-CN.md`
