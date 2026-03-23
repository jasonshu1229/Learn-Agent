# AGENTS.md

## 作用

本仓库是一个用于学习 LangChain、工具调用、MCP 和 Agent 工作流的实验型项目，不是已经完全工程化的生产仓库。

Codex 在本仓库中工作时，目标是：

- 优先帮助用户完成 LangChain 学习、脚本实验和工具链验证。
- 在尽量小的改动范围内完成任务，不做无关的大规模重构。
- 明确区分根目录实验脚本区和 `react-todo-app` 前端子项目。

## 项目结构

### 根目录

- `package.json`
  - 根项目依赖，主要包含 `langchain`、`@langchain/openai`、`@modelcontextprotocol/sdk`、`dotenv`、`zod`、`chalk`。
- `README.md`
  - 当前项目说明较简短，可按需要补充，但不要脱离“学习项目”定位。
- `.env`
  - 本地环境变量与密钥配置文件，可能包含 API Key、模型名、网关地址等敏感信息。
- `src/`
  - LangChain 学习脚本、工具定义、Agent 运行逻辑、MCP 实验代码所在目录。

### `src/` 目录

- `src/hello-langchain.mjs`
  - 最小化模型调用示例。
- `src/tool-file-read.mjs`
  - 演示工具绑定、文件读取和 tool call 循环处理。
- `src/all-tools.mjs`
  - 公共工具定义，当前包含读取文件、写入文件、执行命令、列出目录等能力。
- `src/mini-cursor.mjs`
  - 一个简化版 agent runner，会直接依赖 `all-tools.mjs` 导出的工具。
- `src/node-exec.mjs`
  - Node 子进程执行命令的实验脚本。
- `src/mcp-demo/`
  - MCP 相关实验代码。

### `react-todo-app/` 子项目

- 这是一个嵌套的独立前端项目，使用 `Vite + React + TypeScript`。
- 它是练手或演示用途，不是根项目 LangChain 学习逻辑的一部分。
- 修改前端时，尽量把影响范围限制在 `react-todo-app/` 内，不要把前端逻辑混进根目录脚本。

## 工作边界

- 优先做与当前任务直接相关的最小改动。
- 不要因为看到代码还能优化，就顺手重构整个仓库。
- 不要擅自把当前结构改造成 monorepo、workspace、pnpm workspace 或其他新的组织形式，除非用户明确要求。
- 不要随意移动 `src/` 下学习脚本的位置。
- 不要删除用户已有的实验代码，即使它看起来不够完整，只能在任务相关时做必要修复。

## 修改约定

### 修改根目录 LangChain 脚本时

- 保持当前 ESM `.mjs` 风格。
- 保持脚本式、直接可运行的写法，避免引入不必要的抽象层。
- 尽量延续当前项目里已有的中文注释、中文日志风格。
- 如果修改了 `src/all-tools.mjs`，必须同步检查 `src/mini-cursor.mjs` 是否仍然兼容。
- 如果新增工具，应该同时补齐：
  - 工具名
  - 描述
  - `zod` schema
  - 调用方兼容性

### 修改 `react-todo-app/` 时

- 把改动限制在前端子项目内部。
- 优先遵循该项目当前的 `Vite + React + TypeScript` 默认结构。
- 不要在没有明确需求时引入新的状态管理库、UI 框架或构建工具。
- 如果只是为了配合 LangChain 示例，不要把根目录脚本硬耦合到前端实现中。

## 命令执行约束

### 根项目

- 根项目没有成型的测试体系。
- 根目录 `package.json` 中的 `test` 目前只是占位，不要把它当成有效测试。
- 修改根目录 `.mjs` 文件后，优先使用轻量验证命令，例如：
  - `node --check src/all-tools.mjs`
  - `node --check src/mini-cursor.mjs`
  - `node --check src/tool-file-read.mjs`

### 前端子项目

- 前端命令应在 `react-todo-app/` 目录内执行。
- 推荐使用：
  - `pnpm install`
  - `pnpm run dev`
  - `pnpm run build`
  - `pnpm run lint`
- 如果命令执行工具已经支持 `workingDirectory`，不要再在命令字符串里写 `cd react-todo-app && ...`。
- 正确方式是在 `react-todo-app` 目录下直接执行对应命令。

## 验证要求

- 完成修改后，必须做和任务规模相匹配的最小验证。
- 对根目录脚本：
  - 至少进行语法检查。
  - 如果修改的是工具定义，尽量检查调用方是否仍能正常引用。
- 对 `react-todo-app`：
  - 改动影响构建时，优先执行 `pnpm run build`。
  - 改动涉及代码质量或 ESLint 规则时，可执行 `pnpm run lint`。
- 如果因为环境、权限、网络或依赖原因无法验证，必须明确说明未验证的原因。

## 安全与敏感信息

- `.env` 中的信息一律视为敏感信息。
- 不要输出、复制、记录或总结 `.env` 中的真实值。
- 只能引用环境变量名，不得泄露具体内容，例如：
  - `OPENAI_API_KEY`
  - `OPENAI_BASE_URL`
  - `MODEL_NAME`
- 不要把密钥写死到源码、注释、README 或测试数据中。

## 禁止事项

- 不要修改 `node_modules/`、`react-todo-app/node_modules/`、`.pnpm-store/`、`.git/`、`.idea/`。
- 不要擅自覆盖 `.env`。
- 不要执行破坏性命令，例如批量删除、重置 git 状态、强制覆盖用户现有改动，除非用户明确要求。
- 不要把实验脚本误当成生产代码去做过度工程化。
- 不要在与任务无关时顺手修一堆额外问题。

## 完成标准

在本仓库中，一个任务完成应满足以下条件：

- 改动发生在正确的项目范围内。
- 没有破坏根目录学习脚本与 `react-todo-app` 的边界。
- 如果改了工具定义，检查了调用方兼容性。
- 做了最小必要验证，或明确说明为什么没法验证。
- 没有泄露任何 `.env` 敏感信息。

## Codex 执行偏好

Codex 在本仓库中应遵循以下执行偏好：

- 先读相关文件，再改代码，不凭印象修改。
- 对学习项目保持克制，优先帮助用户理解和推进实验，而不是把仓库改造成另一种架构。
- 回答和提交改动时，优先说明：
  - 改了什么
  - 为什么这么改
  - 怎么验证
- 如果发现代码存在明显问题，但不在当前任务范围内：
  - 不要顺手大改。
  - 可以在结果里顺带指出。
