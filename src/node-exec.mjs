import { spawn } from 'node:child_process';

const command = 'echo -e "n\nn" | pnpm create vite react-todo-app --template react-ts';          // 要执行的命令
const cwd = process.cwd();         // 当前 Node 进程的工作目录

const [cmd, ...args] = command.split(' '); // cmd='ls', args=['-la']

const child = spawn(cmd, args, {   // 启动子进程执行 cmd args
  cwd,                             // 子进程在哪个目录里执行
  stdio: 'inherit',                // 子进程 stdout/stderr 直接输出到当前终端
  shell: true                      // 通过 shell 执行（更像你在终端敲命令）
});

let errorMsg = '';

/** 2. 监听子进程 error 事件 */
child.on('error', (err) => {
  errorMsg = err.message;
});

child.on('close', (code) => {
	if (code === 0) {
		/** 子进程执行成功，退出 Node 进程 */
		process.exit(0);
	} else {
		/** 子进程执行失败，打印错误信息并退出 Node 进程 */
		if (errorMsg) {
				console.error(`子进程执行失败，错误信息：${errorMsg}`);
		}
		/** 子进程退出码非 0，使用子进程退出码作为 Node 进程退出码 */
		process.exit(code || 1);
	}
});