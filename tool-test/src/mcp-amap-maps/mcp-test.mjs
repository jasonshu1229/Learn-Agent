import "dotenv/config";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { ChatOpenAI } from "@langchain/openai";
import chalk from "chalk";
import {
  HumanMessage,
  ToolMessage,
  SystemMessage,
} from "@langchain/core/messages";

const model = new ChatOpenAI({
  model: process.env.MODEL_NAME || "qwen3-coder-next",
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

const allowedPaths = (process.env.ALLOWED_PATHS ?? "")
  .split(",")
  .map((path) => path.trim())
  .filter(Boolean);
// 沙盒环境通常不允许写入 Desktop 等非 workspace 目录。
// 因此优先选 workspace 内的 allowed path，保证写文件可落地。
const workspaceRoot = "/Users/liangshuhao/liangshuhao/ai/tool-test";
const preferredOutputDir =
  allowedPaths.find((path) => path.startsWith(workspaceRoot)) ??
  allowedPaths[0];
const outputFilePath = `${preferredOutputDir}/hotels_routes.md`;

const mcpClient = new MultiServerMCPClient({
  mcpServers: {
    "my-mcp-server": {
      command: "node",
      args: [
        "/Users/liangshuhao/liangshuhao/ai/tool-test/src/mcp-demo/my-mcp-server.mjs",
      ],
    },
    "amap-maps-streamableHTTP": {
      url: "https://mcp.amap.com/mcp?key=125c8bbbbfa04561c66fe39617985eeb",
    },
    filesystem: {
      command: process.execPath,
      args: [
        "/Users/liangshuhao/liangshuhao/ai/tool-test/node_modules/@modelcontextprotocol/server-filesystem/dist/index.js",
        ...allowedPaths,
      ],
    },
    "chrome-devtools": {
      command: "npx",
      args: ["-y", "chrome-devtools-mcp@latest"],
    },
  },
  onConnectionError: ({ serverName, error }) => {
    console.warn(
      chalk.yellow(
        `⚠️  MCP 服务 ${serverName} 连接失败，已跳过。错误：${String(error)}`,
      ),
    );
  },
});

const tools = await mcpClient.getTools();
const modelWithTools = model.bindTools(tools);

/** 运行 Agent 并使用工具 */
async function runAgentWithTools(query, maxIterations = 30) {
  // 构建消息列表，包含系统提示和用户查询
  const messages = [
    new SystemMessage(
      [
        "你可以使用 MCP 工具查询路线和写文件。",
        `filesystem 仅允许访问以下目录：${allowedPaths.join(", ")}`,
        `如果需要写文件，只能写到这个目标文件：${outputFilePath}`,
        "不要访问或写入任何其他绝对路径，尤其不要访问这些目录的父目录。",
      ].join("\n"),
    ),
    new HumanMessage(query),
  ];

  // 迭代执行 Agent，直到达到最大迭代次数
  for (let i = 0; i < maxIterations; i++) {
    console.log(chalk.bgGreen(`⏳ 正在等待 AI 思考...`));

    /* 调用模型生成回复，模型可能会调用工具来获取信息或执行操作 */
    const response = await modelWithTools.invoke(messages);
    messages.push(response);

    if (!response.tool_calls || response.tool_calls.length === 0) {
      // 如果模型没有调用工具，说明它已经完成了回复，可以结束循环
      console.log(`\nAI✨  最终回复：\n${response.content}`);
      return response.content;
    }

    console.log(
      chalk.bgBlue(`🔍 检测到 ${response.tool_calls.length} 个工具调用`),
    );
    console.log(
      chalk.bgBlue(
        `🔍 工具调用：${response.tool_calls.map((t) => t.name).join(", ")}`,
      ),
    );

    // 如果模型调用了工具，继续下一轮迭代，让模型根据工具的结果继续思考
    for (const toolCall of response.tool_calls) {
      const foundTool = tools.find((t) => t.name === toolCall.name);
      if (foundTool) {
        const toolResponse = await foundTool.invoke(toolCall.args);

        let contentStr = "";
        if (typeof toolResponse === "string") {
          contentStr = toolResponse;
        } else if (toolResponse && toolResponse.text) {
          // 如果返回对象有 text 字段，优先适用
          contentStr = toolResponse.text;
        } else {
          contentStr = JSON.stringify(toolResponse, null, 2);
        }

        messages.push(
          new ToolMessage({
            content: contentStr,
            tool_call_id: toolCall.id,
          }),
        );
      }
    }
  }

  return messages[messages.length - 1].content;
}

await runAgentWithTools(
  `请查询上海外滩附近的 3 个酒店，拿到酒店图片，打开浏览器，展示每个酒店的图片，每个 tab 一个 url 展示，并且把那个页面标题改为酒店名。`,
);

await mcpClient.close();
