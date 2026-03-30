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
  model: process.env.MODEL_NAME || "qwen-plus",
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

// 创建 MCP Client 实例并连接到 MCP 服务器
const mcpClient = new MultiServerMCPClient({
  mcpServers: {
    "my-mcp-server": {
      command: "node",
      args: [
        "/Users/liangshuhao/liangshuhao/ai/tool-test/src/mcp-demo/my-mcp-server.mjs",
      ],
    },
    "amap-maps-streamableHTTP": {
      url: "https://mcp.amap.com/mcp?key=" + process.env.AMAP_MAPS_API_KEY,
    },
    filesystem: {
      command: "npx",
      args: [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        // ...(process.env.ALLOWED_PATHS.split(",") || []),
      ],
    },
  },
});

const tools = await mcpClient.getTools();
console.log(chalk.green("已连接到 MCP 服务器，获取到以下工具："));
const modelWithTools = model.bindTools(tools);

/** 运行 Agent 并使用工具 */
async function runAgentWithTools(query, maxIterations = 30) {
  // 构建消息列表，包含系统提示和用户查询
  const messages = [
    new HumanMessage(query),
    new SystemMessage(resourceContent),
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

    console.dir(tools, { depth: 2 });
    console.log(
      "response.tool_calls：",
      JSON.stringify(response.tool_calls, null, 2),
    );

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
        messages.push(
          new ToolMessage({
            content: toolResponse,
            tool_call_id: toolCall.id,
          }),
        );
      }
    }
  }

  return messages[messages.length - 1].content;
}

// await runAgentWithTools("查一下用户 002 的信息");

const res = await mcpClient.listResources();
// {
//   'my-mcp-server': [
//     {
//       uri: 'doc://guide',
//       name: '使用指南',
//       description: '这是一个 MCP 服务器的使用指南资源，包含了如何调用工具和理解响应格式的详细说明。',
//       mimeType: 'text/plain'
//     }
//   ]
// }

/**
 * 打印所有资源内容
 */
let resourceContent = "";
for (const [serverName, resources] of Object.entries(res)) {
  for (const resource of resources) {
    const content = await mcpClient.readResource(serverName, resource.uri);
    resourceContent += content[0].text;
  }
}

await runAgentWithTools("MCP Server 的使用指南是什么");

// content
// [
//   {
//     uri: 'doc://guide',
//     mimeType: 'text/plain',
//     text: '欢迎使用我的 MCP 服务器！\n' +
//       '\n' +
//       '这是一个示例服务器，包含了一个查询用户信息的工具。您可以通过调用 "query_user" 工具并提供用户 ID 来获取用户的详细信息。\n' +
//       '\n' +
//       '例如，调用 "query_user" 工具并输入 "001" 将返回张三的用户信息。\n' +
//       '\n' +
//       '可用的用户 ID 包括：001, 002, 003。\n' +
//       '\n' +
//       '如果您输入了一个不存在的用户 ID，服务器将提示未找到该用户的信息。\n' +
//       '        \n' +
//       '        \n' +
//       '        使用：在 VS Code 等 MCP Client 中通过自然语言对话，Cursor 会自动调用相应工具\n' +
//       '        ',
//     blob: undefined
//   }
// ]

await mcpClient.close();
