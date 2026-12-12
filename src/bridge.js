// The UNIX socket is private to the desktop user. Do not expose an HTTP endpoint.
async function localProjectMemoryCall(arg, ms) {
  try {
    const [net, os] = await Promise.all([import("node:net"), import("node:os")]);
    const file = (process.env.HOME || os.homedir()) + "/.agent-weave/service.sock";
    return await new Promise((resolve) => {
      const conn = net.createConnection(file);
      let data = "",
        finished = false;
      const finish = (x) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        conn.destroy();
        resolve(x);
      };
      const timer = setTimeout(() => finish({ error: "记忆服务超时" }), ms);
      conn.setEncoding("utf8");
      conn.once("connect", () => conn.write(JSON.stringify(arg) + "\n"));
      conn.on("error", () => finish({ error: "记忆服务离线" }));
      conn.on("end", () => finish({ error: "连接已结束" }));
      conn.on("data", (chunk) => {
        data += chunk;
        if (data.length > 12000000) return finish({ error: "记录太多，请缩小范围" });
        if (!data.includes("\n")) return;
        try {
          finish(JSON.parse(data));
        } catch {
          finish({ error: "无效的本地记录" });
        }
      });
    });
  } catch {
    return { error: "记忆服务不可用" };
  }
}
