import "dotenv/config";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { Document } from "@langchain/core/documents";

const model = new ChatOpenAI({
  temperature: 0,
  model: process.env.MODEL_NAME,
  apiKey: process.env.OPENAI_API_KEY,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

/**
 * 使用 OpenAIEmbeddings 创建一个嵌入对象，用于将文本转换为向量表示，以便在向量数据库中进行存储和检索
 */
const embeddings = new OpenAIEmbeddings({
  model: process.env.EMBEDDINGS_MODEL,
  apiKey: process.env.OPENAI_API_KEY,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
});

/**
 * 创建一个包含多个文档的数组，每个文档都是一个 Document 对象，包含文本内容和相关的元数据。
 */
const Documents = [
  new Document({
    pageContent: `豪豪是一个活泼开朗的小男孩，他有一双明亮的大眼睛，总是带着灿烂的笑容。豪豪最喜欢的事情就是和朋友们一起玩耍，他特别擅长踢足球，每次在球场上奔跑时，就像一道阳光一样充满活力。`,
    metadata: {
      chapter: 1,
      character: "豪豪",
      type: "角色介绍",
      mood: "活泼",
    },
  }),
  new Document({
    pageContent: `贝贝是豪豪最好的朋友，他是一个安静而聪明的男孩。贝贝喜欢读书和画画，他的画总是充满了想象力。虽然性格不同，但贝贝和豪豪从幼儿园就认识了，他们一起度过了无数个快乐的时光。`,
    metadata: {
      chapter: 2,
      character: "贝贝",
      type: "角色介绍",
      mood: "温馨",
    },
  }),
  new Document({
    pageContent: `有一天，学校要举办一场足球比赛，豪豪非常兴奋，他邀请贝贝一起参加。但是贝贝从来没有踢过足球，他担心自己会拖累豪豪。豪豪看出了贝贝的担忧，他拍着贝贝的肩膀说："没关系，我们一起练习，我相信你一定能行的！"`,
    metadata: {
      chapter: 3,
      character: "豪豪和贝贝",
      type: "友情情节",
      mood: "鼓励",
    },
  }),
  new Document({
    pageContent: `接下来的日子里，豪豪每天放学后都会教贝贝踢足球。豪豪耐心地教贝贝如何控球、传球和射门，而贝贝虽然一开始总是踢不好，但他从不放弃。贝贝也用自己的方式回报豪豪，他画了一幅画送给豪豪，画上是两个小男孩在球场上一起踢球的场景。`,
    metadata: {
      chapter: 4,
      character: "豪豪和贝贝",
      type: "友情情节",
      mood: "互助",
    },
  }),
  new Document({
    pageContent: `比赛那天终于到了，豪豪和贝贝一起站在球场上。虽然贝贝的技术还不够熟练，但他非常努力，而且他用自己的观察力帮助豪豪找到了对手的弱点。在关键时刻，贝贝传出了一个漂亮的球，豪豪接球后射门得分！他们赢得了比赛，更重要的是，他们的友谊变得更加深厚了。`,
    metadata: {
      chapter: 5,
      character: "豪豪和贝贝",
      type: "高潮转折",
      mood: "激动",
    },
  }),
  new Document({
    pageContent: `从那以后，豪豪和贝贝成为了学校里最要好的朋友。豪豪教贝贝运动，贝贝教豪豪画画，他们互相学习，共同成长。每当有人问起他们的友谊，他们总是笑着说："真正的朋友就是互相帮助，一起变得更好的人！"`,
    metadata: {
      chapter: 6,
      character: "豪豪和贝贝",
      type: "结局",
      mood: "欢乐",
    },
  }),
  new Document({
    pageContent: `多年后，豪豪成为了一名职业足球运动员，而贝贝成为了一名优秀的插画师。虽然他们走上了不同的道路，但他们的友谊从未改变。贝贝为豪豪设计了球衣上的图案，豪豪在每场比赛后都会给贝贝打电话分享喜悦。他们证明了，真正的友情可以跨越时间和距离，永远闪闪发光。`,
    metadata: {
      chapter: 7,
      character: "豪豪和贝贝",
      type: "尾声",
      mood: "温馨",
    },
  }),
];

/**
 * 使用 MemoryVectorStore.fromDocuments 方法将文档和嵌入对象一起创建一个内存向量存储。
 * 这个存储将文档的文本内容转换为向量表示，并将它们保存在内存中，以便后续的检索和查询。
 * 通过这种方式，我们可以在后续的查询中使用向量搜索来找到与查询相关的文档，从而实现基于内容的检索功能。
 */
const vectorStore = await MemoryVectorStore.fromDocuments(
  Documents,
  embeddings,
);

/**
 * 使用 vectorStore.asRetriever 方法将内存向量存储转换为一个检索器对象。
 * 这个检索器对象提供了一个接口，可以根据查询文本在向量存储中进行搜索，并返回与查询相关的文档。
 * 通过配置参数 k，我们可以指定返回的相关文档的数量，这里设置为 3，表示每次查询将返回最相关的三个文档。
 */
const retriever = vectorStore.asRetriever({ k: 3 });

const questions = ["豪豪和贝贝是怎么成为好朋友的？？"];

for (const question of questions) {
  console.log("=".repeat(80));
  console.log(`问题: ${question}`);
  console.log("=".repeat(80));

  // 这个方法会在向量存储中进行相似度搜索，找到与问题最相关的文档
  const retrievedDocs = await retriever.invoke(question);

  // 在向量存储中进行相似度搜索，根据问题查询相关的文档，并返回每个文档的相似度得分。
  const scoredResults = await vectorStore.similaritySearchWithScore(
    question,
    3,
  );

  console.log("\n 【检索到文档及相似度评分】");
  // 遍历检索到的文档，并为每个文档找到对应的相似度得分。然后将相似度得分转换为一个更易读的格式，并打印出文档内容、元数据和相似度得分。
  retrievedDocs.forEach((doc, i) => {
    const scoredResult = scoredResults.find(
      ([scoredDoc]) => scoredDoc.pageContent === doc.pageContent,
    );
    // 如果找到了对应的 scoredResult，就提取相似度得分；如果没有找到，则使用 "N/A" 表示未找到得分
    const score = scoredResult ? scoredResult[1] : "N/A";
    // 将相似度得分转换为一个更易读的格式，通常是一个介于 0 和 1 之间的小数，表示查询与文档的相似程度。得分越接近 1，表示查询与文档越相似
    const similarity = score !== null ? (1 - score).toFixed(4) : "N/A";

    console.log(`\n[文档 ${i + 1}] 相似度：${similarity}`);
    console.log(`内容：${doc.pageContent}`);
    console.log(
      `元数据：章节=${doc.metadata.chapter}, 角色=${doc.metadata.character}, 类型=${doc.metadata.type}, 心情=${doc.metadata.mood}`,
    );
  });

  // 将检索到的文档内容拼接成一个字符串，作为后续生成回答的上下文信息。每个文档之间用分隔符 "━━━━━" 分开，以便模型能够清晰地识别不同文档的边界。
  const context = retrievedDocs
    .map((doc, i) => `[片段${i + 1}]\n${doc.pageContent}`)
    .join("\n\n━━━━━\n\n");

  const prompt = `你是一个讲友情故事的老师。基于以下故事片段回答问题，用温暖生动的语言。如果故事中没有提到，就说"这个故事里还没有提到这个细节。
  
  故事片段${context}

  问题：${question}

  老师的回答：
  `;

  console.log(`\n 【AI 回答】`);
  const response = await model.invoke(prompt);
  console.log(response.content);
  console.log("\n");
}
