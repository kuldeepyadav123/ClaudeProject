import { createApp } from "./app";

const port = Number(process.env.PORT) || 5050;
const app = createApp();

app.listen(port, () => {
  console.log(`Library app listening at http://localhost:${port}`);
});
