import { exec } from "node:child_process";

const url = "http://127.0.0.1:5173";
const cmd =
  process.platform === "win32"
    ? `start "" "${url}"`
    : process.platform === "darwin"
      ? `open "${url}"`
      : `xdg-open "${url}"`;

exec(cmd, (err) => {
  if (err) console.error(err);
});
