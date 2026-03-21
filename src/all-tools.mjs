import { tool } from "@langchain/core/tools";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { z } from "zod";

/** 1. 读取文件工具 */
const readFileTool = tool(
  async ({ filePath }) => {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      console.log(
        `    [工具调用] read_file("${filePath}") - 成功读取 ${content.length} 字节`
      );
      return `文件内容:\n${content}`;
    } catch (error) {
      console.log(
        `    [工具调用] read_file("${filePath}") - 错误：${error.message}`
      );
      return `读取文件失败：${error.message}`;
    }
  },
  {
    name: "read_file",
    description: "读取指定路径的文件内容",
    schema: z.object({
      filePath: z.string().describe("要读取的文件路径"),
    }),
  }
);

/** 2. 写入文件工具 */
const writeFileTool = tool(
  async ({ filePath, content }) => {
    try {
      /** 返回目录名 */
      const dir = path.dirname(filePath);
      /** 创建目录（如果不存在） */
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(filePath, content, "utf-8");
      console.log(
        `   [工具调用] write_file("${filePath}") - 成功写入 ${content.length} 字节`
      );
      return `文件写入成功：${filePath}`;
    } catch (error) {
      console.log(
        `    [工具调用] write_file("${filePath}") - 错误：${error.message}`
      );
      return `文件写入失败：${error.message}`;
    }
  },
  {
    name: "write_file",
    description: "向指定路径写入文件内容，自动创建目录",
    schema: z.object({
      filePath: z.string().describe("要写入的文件路径"),
      content: z.string().describe("要写入的文件内容"),
    }),
  }
);

/** 3. 执行命令工具（带实时输出） */
const executeCommandTool = tool(
  async ({ command, workingDirectory }) => {
    /** 执行命令的工作目录，默认当前目录 */
    const cwd = workingDirectory || process.cwd();
    console.log(
      `   [工具调用] execute_command("${command}")${workingDirectory ? ` - 工作目录：${workingDirectory}` : ""}`
    );

    return new Promise((resolve, reject) => {
      /** 解析命令和参数 */
      const [cmd, ...args] = command.split(" ");

      /** 启动子进程执行命令 */
      const child = spawn(cmd, args, {
        cwd,
        stdio: "inherit", // 实时输出到控制台
        shell: true,
      });

      let errorMsg = "";

      child.on("error", (err) => {
        errorMsg = err.message;
        reject(errorMsg);
      });

      child.on("close", (code) => {
        if (code === 0) {
          console.log(`   [工具调用] execute_command("${command}") - 执行成功`);
          /** 如果命令执行成功，返回成功信息 */
          const cwdInfo = workingDirectory
            ? `\n\n重要提示：命令在目录 "${workingDirectory}" 中执行成功，如果需要在这个项目目录中继续执行命令，请使用 workingDirectory："${workingDirectory}" 参数，不要使用 cd 命令。`
            : "";
          resolve(`命令执行成功：${command}${cwdInfo}`);
          return;
        }
        const failedMessage = `命令执行失败（退出码 ${code}）：${command}`;
        console.log(`   [工具调用] execute_command("${command}") - ${failedMessage}`);
        resolve(failedMessage);
      });
    });
  },
  {
    name: "execute_command",
    description: "执行系统命令，支持指定工作目录，实时显示输出",
    schema: z.object({
      command: z.string().describe("要执行的命令"),
      workingDirectory: z.string().optional().describe("工作目录（推荐制定）"),
    }),
  }
);

/** 4. 列出目录内容工具 */
const listDirectoryTool = tool(
  async ({ directoryPath }) => {
    try {
      const files = await fs.readdir(directoryPath);
      console.log(
        `   [工具调用] list_directory("${directoryPath}") - 找到 ${files.length} 个项目`
      );
      /** 返回目录内容列表 */
      return `目录内容: \n${files.map((file) => `- ${file}`).join("\n")}`;
    } catch (error) {
      console.log(
        `   [工具调用] list_directory("${directoryPath}") - 错误：${error.message}`
      );
      return `列出目录内容失败：${error.message}`;
    }
  },
  {
    name: "list_directory",
    description: "列出指定目录下的文件和子目录",
    schema: z.object({
      directoryPath: z.string().describe("要列出的目录路径"),
    }),
  }
);

export { readFileTool, writeFileTool, executeCommandTool, listDirectoryTool };
