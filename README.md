# to-markdown

把常见本地内容稳定转换成 Markdown 文件。

亮点：优先走脚本和规则转换，少用模型重写，省 token，省 token，省 token。

## 当前支持的输入

- 直接文本
- `.txt`
- `.md`
- `.html` / `.htm`
- `.json`
- `.yaml` / `.yml`
- `.csv`
- `.xlsx`
- `.xls`
- `.docx`

## 安装

```bash
npm install
```

## 命令行示例

```bash
npx tsx ./scripts/cli.ts --text "你好\n\n- 第一项\n- 第二项" --output ~/Desktop/示例.md --json
npx tsx ./scripts/cli.ts --file ./test-fixtures/html/sample.html
```

## 说明

- 第一版暂不包含 PDF 和 OCR。
- DOCX 当前走 `mammoth -> html -> markdown`。
- Excel（`.xlsx` / `.xls`）当前会转成 Markdown 表格。
- HTML 当前使用 `turndown`，并做了面向可读性的保留规则。
- 文本输入必须显式提供保存路径，不会默认写到 skill 目录中。
- 如果文本输入提供的是目录路径，会自动用第一句话生成文件名。
- 同名输出文件默认不覆盖，会自动追加 `-1`、`-2` 等后缀。
