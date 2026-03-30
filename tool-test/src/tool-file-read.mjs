import 'dotenv/config';
import { ChatOpenAI } from '@langchain/openai';
import { tool } from '@langchain/core/tools';
import { HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages';
import fs from 'node:fs/promises';
import { z } from 'zod'

/**
 * 1. 初始化 OpenAI 模型
 */
const model = new ChatOpenAI({
    modelName: process.env.MODEL_NAME || "qwen-plus",
    apiKey: process.env.OPENAI_API_KEY,
    temperature: 0,
    configuration: {
        baseURL: process.env.OPENAI_BASE_URL,
    }
})

/**
 * 2. 读取文件工具
 * @param {Object} params - 工具参数
 * @param {string} params.filePath - 文件路径
 * @returns {Promise<string>} 文件内容
 */
const readFileTool = tool(async ({ filePath }) => {
    const content = await fs.readFile(filePath, 'utf-8');
    console.log(`[工具调用] read_file("${filePath}") - 成功读取 ${content.length} 字节`)
    return `文件内容：\n${content}`;
},{
    name: "read_file",
    description: "用此工具读取文件内容。当用户要求读取文件、查看代码、分析文件内容时，调用此工具，输入文件路径（可以是相对路径或绝对路径）。",
    schema: z.object({
        filePath: z.string().describe("要读取的文件路径"),
    }),
})

const tools = [readFileTool]
const modelWithTools = model.bindTools(tools)

const messages = [
    new SystemMessage(`你是一个代码助手，可以使用工具读取文件并解释代码。

工作流程：
1. 用户要求读取文件时，立即调用 read_file 工具
2. 等待工具返回文件内容
3. 基于文件内容进行分析和解释

可用工具：
- read_file: 读取文件内容（使用此工具来获取文件内容）
`),
new HumanMessage("读取文件 src/tool-file-read.mjs 的内容，并解释代码")
]

// 2. 把工具和大模型绑定
let response = await modelWithTools.invoke(messages)
// console.log(response)
/*
AIMessage {
...
"tool_calls": [
    {
      "name": "read_file",
      "args": {
        "filePath": "src/tool-file-read.mjs"
      },
      "type": "tool_call",
      "id": "call_f8a9dba6d8e142108094f0"
    }
  ],
}
*/

/** 记录模型的原始回复，也就是对话记录 */
messages.push(response)

/** 3. 循环处理工具调用，直到模型不再需要调用工具 */
while(response.tool_calls && response.tool_calls.length > 0) {

    console.log(`\n[监测到 ${response.tool_calls.length} 个工具调用]`)

    /** 并行执行所有工具调用 */
    const toolResults = await Promise.all(
        response.tool_calls.map(async (toolCall) => {
            /** 查找对应的工具 */
            const tool = tools.find(t => t.name === toolCall.name)
            if(!tool) {
                return `错误：未找到对应的工具 ${toolCall.name}`
            }

            console.log(`    [执行工具] ${toolCall.name}(${JSON.stringify(toolCall.args)})`)
            try {
                /** 执行工具 */
                const result = await tool.invoke(toolCall.args)
                return result
            } catch(erro) {
                return `错误：执行工具 ${toolCall.name} 时出错 - ${erro.message}`
            }
        })
    );

    /** 将工具调用结果添加到消息历史中 */
    response.tool_calls.forEach((toolCall, index) => {
        messages.push(new ToolMessage({
            content: toolResults[index],
            tool_call_id: toolCall.id
        }))
    })
    
    /** 4. 模型根据工具调用结果生成下一步回复 */
    response = await modelWithTools.invoke(messages)
    // 因为已经是最终回复了，就没有意义再把 response 添加到 messages 里了
}

console.log(`\n[最终回复]`)
console.log(response.content)


