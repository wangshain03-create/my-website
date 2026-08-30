# OGL Campaign Studio API 配置

项目已经按照[鸭屎香 API 文档](https://xjjuhe.site/docs)接入 OpenAI 兼容接口：

- Base URL：`https://xjjuhe.site/v1`
- Endpoint：`POST /chat/completions`
- 链接 / 文案模型：`gpt-5.5`
- 图片 / 视频画面理解模型：`gpt-5.5`
- 用途：根据资料类型自动选择模型，并返回结构化 Campaign Brief

页面会从统一输入框中识别最多 3 个 `http://` 或 `https://` 商品链接。上传视频时，浏览器只提取代表画面并作为图片输入发送给视觉模型，不会直接上传完整视频文件。

## 需要填写的内容

打开项目根目录中的 `.env`，只填写第一行等号后的 API Key：

```dotenv
XJJUHE_API_KEY=在这里填写你的_sk-jp-密钥
XJJUHE_BASE_URL=https://xjjuhe.site/v1
XJJUHE_MODEL=gpt-5.5
XJJUHE_VISION_MODEL=gpt-5.5
PORT=4173
```

保存后回到当前任务告诉我“已填写”，我会重启正在运行的本地服务。只有在服务尚未运行时，才需要手动执行：

```bash
npm run dev
```

页面左下角显示 `xjjuhe.site · gpt-5.5`，代表模型已经连接。

## 更换模型

不同 API Key 可调用的模型可能不同。可在模型商城查看，或使用文档提供的 `GET /v1/models` 查询当前密钥的模型清单，然后修改：

```dotenv
XJJUHE_MODEL=你的链接和文案模型
XJJUHE_VISION_MODEL=你的图片理解模型
```

两个模型都需要支持 OpenAI Chat Completions 格式，其中 `XJJUHE_VISION_MODEL` 还必须支持图片理解，以分析商品图片和视频提取画面。修改后需要重新启动服务。

## 安全说明

- `.env` 已被 `.gitignore` 排除，不会进入 Git。
- API Key 仅由本机服务读取，不会发送到浏览器。
- 不要把真实密钥填写到 `.env.example`、截图或 Campaign Brief 中。
