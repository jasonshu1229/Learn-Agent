import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const database = {
  users: {
    "001": {
      id: "001",
      name: "张三",
      email: "zhangsan@example.com",
      role: "admin",
    },
    "002": { id: "002", name: "李四", email: "lisi@example.com", role: "user" },
    "003": {
      id: "003",
      name: "王五",
      email: "wangwu@example.com",
      role: "user",
    },
  },
};

// 创建 MCP 服务器实例
const server = new McpServer({
  name: "my-mcp-server",
  version: "1.0.0",
});

server.registerTool(
  "query_user",
  {
    description:
      "查询数据中的用户信息，输入用户 ID，返回该用户的详细信息（姓名、邮箱、角色）",
    // 输入参数的 JSON Schema 定义，使用 Zod 库进行描述
    inputSchema: {
      userId: z.string().describe("用户 ID，例如：001,002,003"),
    },
  },
  async ({ userId }) => {
    const user = database.users[userId];

    if (!user) {
      return {
        content: [
          {
            type: "text",
            text: `未找到用户 ID 为 ${userId} 的用户信息。可用的 ID：001,002,003`,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: "text",
          text: `用户信息：\n- ID：${user.id}\n- 姓名：${user.name}\n- 邮箱：${user.email}\n- 角色：${user.role}`,
        },
      ],
    };
  },
);

server.registerResource(
  "使用指南",
  "doc://guide",
  {
    description:
      "这是一个 MCP 服务器的使用指南资源，包含了如何调用工具和理解响应格式的详细说明。",
    mimeType: "text/plain",
  },
  async () => {
    return {
      contents: [
        {
          url: "doc://guide",
          mimeType: "text/plain",
          content: `欢迎使用我的 MCP 服务器！\n\n这是一个示例服务器，包含了一个查询用户信息的工具。您可以通过调用 "query_user" 工具并提供用户 ID 来获取用户的详细信息。\n\n例如，调用 "query_user" 工具并输入 "001" 将返回张三的用户信息。\n\n可用的用户 ID 包括：001, 002, 003。\n\n如果您输入了一个不存在的用户 ID，服务器将提示未找到该用户的信息。
        
        
        使用：在 VS Code 等 MCP Client 中通过自然语言对话，Cursor 会自动调用相应工具
        `,
        },
      ],
    };
  },
);

// 启动服务器并连接到标准输入输出（studio 本地）
const transport = new StdioServerTransport();
await server.connect(transport);
