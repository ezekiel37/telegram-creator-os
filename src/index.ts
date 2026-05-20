import { env } from "./config/env.js";
import { createServer } from "./api/server.js";
import { createBot } from "./bot/index.js";

async function main() {
  const bot = createBot();
  const server = createServer(bot);

  await server.listen({ port: env.PORT, host: "0.0.0.0" });

  if (env.TELEGRAM_WEBHOOK_URL) {
    await bot.api.setWebhook(`${env.TELEGRAM_WEBHOOK_URL}/telegram/webhook`, {
      secret_token: env.TELEGRAM_WEBHOOK_SECRET
    });
    server.log.info("Telegram webhook configured");
  } else {
    bot.start({
      onStart: (info) => {
        server.log.info(`Telegram bot started as @${info.username}`);
      }
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
