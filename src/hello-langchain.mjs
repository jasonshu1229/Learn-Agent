import { ChatOpenAI } from "@langchain/openai";
import dotenv from "dotenv";

// dotenv 只能读取当前执行目录时的 .env
// 比如在 根目录下建的 .env，就需要 node ./src/hello-langchain.mjs
dotenv.config();

/** 1. 初始化 OpenAI 模型 */
const model = new ChatOpenAI({
  modelName: process.env.MODEL_NAME || "qwen3-coder-next",
  apiKey: process.env.OPENAI_API_KEY,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

const response = await model.invoke("介绍下自己，你用的是那个模型");
console.log(response.content);
