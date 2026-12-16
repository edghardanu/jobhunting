import { connect } from "node:net";
import { env, features } from "../env";

/** Memindai berkas lewat clamd (INSTREAM). Mengembalikan nama ancaman atau null. */
export function scanWithClamav(data: Buffer): Promise<string | null> {
  if (!features.clamav) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const socket = connect(env.CLAMAV_PORT, env.CLAMAV_HOST!);
    let reply = "";
    socket.setTimeout(20_000, () => socket.destroy(new Error("clamd tidak merespons")));
    socket.on("error", reject);
    socket.on("data", (chunk) => (reply += chunk.toString("utf8")));
    socket.on("close", () => {
      if (/FOUND/.test(reply)) resolve(reply.replace(/^stream:\s*|\s*FOUND[\s\S]*$/g, "").trim() || "malware");
      else if (/OK/.test(reply)) resolve(null);
      else reject(new Error(`Jawaban clamd tidak dikenali: ${reply.slice(0, 100)}`));
    });
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < data.length; i += 65_536) {
        const chunk = data.subarray(i, i + 65_536);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}
