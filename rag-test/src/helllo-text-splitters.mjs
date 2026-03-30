import "dotenv/config";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { Document } from "@langchain/core/documents";

/**
 * 在 ESM 脚本中没有内置的 __dirname，所以这里手动把当前文件路径转换出来。
 * 后面读取 data 目录时会用到它。
 */
const __filename = fileURLToPath(import.meta.url); // 当前系统模块 URL 转换成文件路径
const __dirname = path.dirname(__filename); // 从文件路径中提取目录路径

/**
 * 这里把知识库原始资料放在 data/friendship-story 目录中。
 */
const dataDirectory = path.join(__dirname, "../data/friendship-story");
console.log("dataDirectory：", dataDirectory);

/**
 * 你当前接入的 embedding 服务对“单次批量输入条数”有限制。
 * 这次报错里已经明确提示：一次请求最多只能带 10 条内容。
 *
 * LangChain 的 OpenAIEmbeddings 默认 batchSize 比这个大很多，
 * 所以当 chunk 数量超过 10 时，就会在向量化阶段触发 400 错误。
 *
 * 这里把批次大小显式收紧到 10，并允许你通过环境变量继续调小。
 */
const embeddingsBatchSize = Number(process.env.EMBEDDINGS_BATCH_SIZE ?? 10);

/**
 * ChatOpenAI 负责最终的“生成回答”阶段。
 * 它不会替你完成检索，只负责基于你提供的上下文组织语言并输出答案。
 */
const model = new ChatOpenAI({
  temperature: 0,
  model: process.env.MODEL_NAME,
  apiKey: process.env.OPENAI_API_KEY,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

/**
 * OpenAIEmbeddings 负责“向量化”阶段：
 * 把自然语言文本转换成高维向量，方便后续做语义相似度检索。
 */
const embeddings = new OpenAIEmbeddings({
  model: process.env.EMBEDDINGS_MODEL,
  apiKey: process.env.OPENAI_API_KEY,
  batchSize: embeddingsBatchSize,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

/**
 * 读取 data 目录下的 markdown 文件，并转换成 LangChain Document。
 *
 * 这里保留 source、title 等元数据，是为了模拟真实 RAG 项目中的“文档入库”步骤。
 * 后面无论是检索结果展示、来源追踪，还是做 metadata 过滤，都会依赖这些信息。
 */
async function loadSourceDocuments() {
  const fileNames = (await readdir(dataDirectory))
    .filter((fileName) => fileName.endsWith(".md"))
    .sort();

  const documents = [];

  for (const fileName of fileNames) {
    const filePath = path.join(dataDirectory, fileName);
    const fileContent = await readFile(filePath, "utf8");

    /**
     * 这里简单地把 markdown 一级标题当成文档标题。
     * 如果未来数据更复杂，也可以在这里增加 frontmatter 解析、作者信息、发布时间等元数据。
     */
    const titleMatch = fileContent.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : fileName;

    documents.push(
      new Document({
        pageContent: fileContent,
        metadata: {
          source: fileName,
          title,
          category: "友情故事资料",
        },
      }),
    );
  }

  return documents;
}

/**
 * 为切分后的 chunk 追加 chunkIndex、chunkTotal 等信息。
 * 这样在打印检索结果时，我们就能知道：
 * - 这段内容来自哪个源文件
 * - 它是该文件的第几个切片
 * - 这个文件一共被切成了多少块
 */
function attachChunkMetadata(splitDocs) {
  const totalBySource = new Map();
  const indexBySource = new Map();

  for (const doc of splitDocs) {
    const source = doc.metadata.source;
    totalBySource.set(source, (totalBySource.get(source) ?? 0) + 1);
  }

  return splitDocs.map((doc) => {
    const source = doc.metadata.source;
    const chunkIndex = (indexBySource.get(source) ?? 0) + 1;
    indexBySource.set(source, chunkIndex);

    return new Document({
      pageContent: doc.pageContent,
      metadata: {
        ...doc.metadata,
        chunkIndex,
        chunkTotal: totalBySource.get(source),
      },
    });
  });
}

// 先把原始文档读进来，看看它们的结构和内容。
const sourceDocuments = await loadSourceDocuments();

console.log("=".repeat(80));
console.log("第一步：读取原始知识库资料");
console.log("=".repeat(80));
console.log(`原始文档数量：${sourceDocuments.length}`);
console.log(`Embedding 批次大小：${embeddingsBatchSize}`);
sourceDocuments.forEach((doc, index) => {
  console.log(
    `[原始文档 ${index + 1}] 标题=${doc.metadata.title}，来源=${doc.metadata.source}`,
  );
});

/**
 * 这是本次升级的核心：
 * 使用 RecursiveCharacterTextSplitter 自动把长文档拆成更适合检索的小块。
 *
 * 为什么需要切分？
 * 1. 原始文档通常很长，直接整篇拿去做相似度匹配，召回精度往往不够好。
 * 2. 检索时我们更希望拿到“和问题最相关的段落”，而不是整篇大文章。
 * 3. 适当重叠 chunk，可以减少重要信息刚好被切断造成的上下文丢失。
 *
 * 这里选择较小的 chunkSize，是为了在这个示例中更容易看出“切块”的效果。
 */
const textSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 140, // 每个分块的字符数
  chunkOverlap: 40, // 分块之间的重叠字符数，帮助保留上下文连续性
  separators: ["\n\n", "\n", "。", "，", " ", ""], // 切分优先级：先按段落切，再按行切，再按句号切，依次类推
});

/**
 * splitDocuments 会保留原始 metadata，并为每份文档切出多个 chunk。
 */
const splitDocuments = await textSplitter.splitDocuments(sourceDocuments);
const chunkedDocuments = attachChunkMetadata(splitDocuments);

console.log("\n" + "=".repeat(80));
console.log("第二步：使用 TextSplitter 对长文档进行切块");
console.log("=".repeat(80));
console.log(`切块后的文档数量：${chunkedDocuments.length}`);
chunkedDocuments.slice(0, 5).forEach((doc, index) => {
  console.log(
    `\n[示例切片 ${index + 1}] ${doc.metadata.source} chunk ${doc.metadata.chunkIndex}/${doc.metadata.chunkTotal}`,
  );
  console.log(doc.pageContent);
});

/**
 * 把切块后的文档写入内存向量库。
 * 这个过程会为每个 chunk 生成 embedding，并把结果保存到 MemoryVectorStore 中。
 *
 * 对学习项目来说，MemoryVectorStore 足够直观；
 * 等你之后想继续升级时，可以替换成真正的向量数据库。
 */
const vectorStore = await MemoryVectorStore.fromDocuments(
  chunkedDocuments,
  embeddings,
);

/**
 * Retriever 是 RAG 流程里非常关键的抽象层。
 * 你可以把它理解成“帮你从知识库里找最相关片段的接口”。
 */
const retriever = vectorStore.asRetriever({ k: 4 });

/**
 * 这里保留多个问题，方便你反复观察：
 * 同一个知识库，在不同问题下会召回哪些 chunk。
 */
const questions = [
  "豪豪和贝贝为什么会成为好朋友？",
  "贝贝原本为什么不敢参加足球比赛？",
];

for (const question of questions) {
  console.log("\n" + "=".repeat(80));
  console.log(`问题：${question}`);
  console.log("=".repeat(80));

  /**
   * retriever.invoke(question) 是最常见的检索入口。
   * 它会返回与问题最相关的若干个文档切片。
   */
  const retrievedDocs = await retriever.invoke(question);

  /**
   * 额外执行一次 similaritySearchWithScore，是为了把“检索分数”打印出来。
   * 对学习 RAG 特别有帮助，因为你能更直观地看到：
   * 模型为什么召回这些 chunk，而不是别的 chunk。
   */
  const scoredResults = await vectorStore.similaritySearchWithScore(
    question,
    4,
  );

  console.log("\n【检索到的文档切片及相似度】");
  retrievedDocs.forEach((doc, index) => {
    const matchedResult = scoredResults.find(([scoredDoc]) => {
      return (
        scoredDoc.metadata.source === doc.metadata.source &&
        scoredDoc.metadata.chunkIndex === doc.metadata.chunkIndex
      );
    });

    /**
     * MemoryVectorStore 返回的 score 更接近“距离”概念。
     * 这里为了方便理解，简单地转成一个越大越像“相似度高”的展示值。
     * 这个值只是教学展示，不适合作为严格业务指标。
     */
    const rawScore = matchedResult ? matchedResult[1] : null;
    const similarity =
      typeof rawScore === "number" ? (1 - rawScore).toFixed(4) : "N/A";

    console.log(
      `\n[切片 ${index + 1}] 相似度=${similarity} 来源=${doc.metadata.source} chunk=${doc.metadata.chunkIndex}/${doc.metadata.chunkTotal}`,
    );
    console.log(`标题：${doc.metadata.title}`);
    console.log(`内容：${doc.pageContent}`);
  });

  /**
   * 把检索到的 chunk 拼成上下文，交给大模型生成答案。
   * 这就是最经典、最容易理解的 RAG 形式：
   * 先检索，再把检索结果拼进 prompt。
   */
  const context = retrievedDocs
    .map((doc, index) => {
      return [
        `[片段${index + 1}]`,
        `来源：${doc.metadata.source}`,
        `标题：${doc.metadata.title}`,
        `内容：${doc.pageContent}`,
      ].join("\n");
    })
    .join("\n\n━━━━━\n\n");

  const prompt = `你是一位讲故事的老师。
请严格基于下面检索到的故事片段回答问题，尽量使用清晰、温暖、自然的中文。
如果资料里没有提到相关细节，就明确回答：“这些资料里还没有提到这个细节。”

故事片段：
${context}

问题：${question}

老师的回答：`;

  console.log("\n【AI 回答】");
  const response = await model.invoke(prompt);
  console.log(response.content);
}
