import "dotenv/config";
import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage, ToolMessage } from "langchain";
import fs from "node:fs/promises";
import {
  executeCommandTool,
  listDirectoryTool,
  readFileTool,
  writeFileTool,
} from "./all-tools.mjs";
import chalk from "chalk";

const model = new ChatOpenAI({
  model: process.env.MODEL_NAME || "qwen-plus",
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

const tools = [
  readFileTool,
  writeFileTool,
  listDirectoryTool,
  executeCommandTool,
];
const modelWithTools = model.bindTools(tools);

/** 运行 Agent 并使用工具 */
async function runAgentWithTools(query, maxIterations = 30) {
  const messages = [
    new SystemMessage(`你是一个智能助手，可以使用工具来执行命令、读取文件、写入文件和列出目录。
      
      当前工作目录：${process.cwd()}

      可用工具：
      1. read_file: 读取文件内容（输入文件路径，输出文件内容）
      2. write_file: 写入文件内容（输入文件路径和内容，输出写入结果）
      3. execute_command: 执行命令（支持 workingDirectory 参数）
      4. list_directory: 列出目录内容（输入目录路径，输出目录列表）

      重要规则 - execute_command 工具使用说明：
      重要规则 - execute_command：
      - workingDirectory 参数会自动切换到指定目录
      - 当使用 workingDirectory 时，绝对不要在 command 中使用 cd
      - 错误示例: { command: "cd react-todo-app && pnpm install", workingDirectory: "react-todo-app" }
      这是错误的！因为 workingDirectory 已经在 react-todo-app 目录了，再 cd react-todo-app 会找不到目录
      - 正确示例: { command: "pnpm install", workingDirectory: "react-todo-app" }
      这样就对了！workingDirectory 已经切换到 react-todo-app，直接执行命令即可

      任务执行规则：
      - 不允许只口头说“已完成”，必须通过工具真正修改文件并执行必要命令
      - 当任务要求实现功能时，必须在结束前使用 read_file 读取关键文件做验收
      - 如果验收不通过，继续调用工具修复，直到通过再结束

      回复要简洁，只说做了什么
      `),
    new HumanMessage(query),
  ];

  for (let i = 0; i < maxIterations; i++) {
    console.log(chalk.bgGreen(`⏳ 正在等待 AI 思考...`));
    const response = await modelWithTools.invoke(messages);
    messages.push(response);

    /* 如果 AI 没有调用工具，说明它已经完成了回复，可以结束循环 */
    /* 注意：如果 AI 回复中包含 tool_calls 字段，说明它调用了工具；如果没有这个字段，或者 tool_calls 数组为空，说明它没有调用工具，可以结束循环，输出最终回复 */
    if (!response.tool_calls || response.tool_calls.length === 0) {
      console.log(`\n✨ AI 最终回复:\n${response.content}\n`);
      return response.content;
    }

    /* 如果 AI 调用了工具，我们需要根据工具调用信息找到对应的工具并执行，然后把工具结果作为 ToolMessage 继续添加到消息列表中，供 AI 在下一轮思考时使用 */
    for (const toolCall of response.tool_calls) {
      console.log(
        `🔧 AI 调用了工具: ${toolCall.name}，参数: ${JSON.stringify(toolCall.args)}`
      );
      /* 根据工具调用信息找到对应的工具并执行 */
      const foundTool = tools.find((t) => t.name === toolCall.name);
      if (!foundTool) {
        console.error(`❌ 错误：未找到工具 ${toolCall.name}`);
        continue;
      }
      /** 为什么传 toolCall.args ?
       * 因为工具调用信息中已经包含了 AI 传递的参数，这些参数是 AI 根据工具的 schema 生成的，直接传递给工具即可执行 */
      const toolResult = await foundTool.invoke(toolCall.args);
      messages.push(
        new ToolMessage({
          content: toolResult,
          tool_call_id: toolCall.id,
        })
      );
    }
  }

  /* 输出最后一次回复 */
  return messages[messages.length - 1].content;
}

const case1 = `创建一个功能丰富的 React TodoList 应用：

1. 创建项目：echo -e "n\nn" | pnpm create vite react-todo-app --template react-ts
2. 修改 src/App.tsx，实现完整功能的 TodoList：
 - 添加、删除、编辑、标记完成
 - 分类筛选（全部/进行中/已完成）
 - 统计信息显示
 - localStorage 数据持久化
3. 添加复杂样式：
 - 渐变背景（蓝到紫）
 - 卡片阴影、圆角
 - 悬停效果
4. 添加动画：
 - 添加/删除时的过渡动画
 - 使用 CSS transitions
5. 列出目录确认

注意：使用 pnpm，功能要完整，样式要美观，要有动画效果
强制验收：结束前必须 read_file("react-todo-app/src/App.tsx") 自检是否具备“添加、删除、编辑、标记完成、分类筛选”。
如果任一项缺失，必须继续修改，直到全部满足。

之后在 react-todo-app 项目中：
1. 使用 pnpm install 安装依赖
2. 使用 pnpm run dev 启动服务器
`;

try {
  await runAgentWithTools(case1);
} catch (error) {
  console.error(`❌ 运行 Agent 时出错: ${error.message}`);
}
