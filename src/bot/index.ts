import { Bot, Context } from "grammy";
import { env } from "../config/env.js";
import { DomainError } from "../domain/errors.js";
import type { PurchaseRequestResult } from "../domain/product.js";
import { buildDailyReport, recordMemberJoin, recordMessageAnalytics } from "../services/analytics.js";
import { getCommunityByTelegramChatId, upsertTelegramCommunity } from "../services/community.js";
import { logEvent } from "../services/events.js";
import { askKnowledge } from "../services/knowledge.js";
import { listActiveProducts, requestPurchase } from "../services/products.js";
import { inspectRiskPatterns } from "../services/risk.js";

type TelegramCommunityType = "group" | "supergroup" | "channel";

function chatTitle(ctx: Context): string {
  return ctx.chat?.title ?? ctx.chat?.first_name ?? "Untitled";
}

function displayName(ctx: Context): string | undefined {
  const from = ctx.from;
  if (!from) return undefined;
  return [from.first_name, from.last_name].filter(Boolean).join(" ") || from.username;
}

function isCommunityChat(ctx: Context): ctx is Context & { chat: Context["chat"] & { type: TelegramCommunityType } } {
  return ctx.chat?.type === "group" || ctx.chat?.type === "supergroup" || ctx.chat?.type === "channel";
}

async function ensureCommunity(ctx: Context) {
  if (!ctx.chat || !isCommunityChat(ctx)) return null;

  return upsertTelegramCommunity({
    chatId: ctx.chat.id,
    title: chatTitle(ctx),
    type: ctx.chat.type,
    connectedByUserId: ctx.from?.id
  });
}

export function createBot(): Bot {
  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

  bot.command("start", async (ctx) => {
    if (!isCommunityChat(ctx)) {
      await ctx.reply(
        [
          "Telegram Growth OS is ready.",
          "",
          "Add this bot to a group or channel, then run /setup there.",
          "Use /products to list active products and /ask to query admin knowledge."
        ].join("\n")
      );
      return;
    }

    await ensureCommunity(ctx);
    await ctx.reply("Setup started. Run /setup to confirm this community and enable MVP features.");
  });

  bot.command("setup", async (ctx) => {
    const community = await ensureCommunity(ctx);
    if (!community) {
      await ctx.reply("Please run /setup inside the group or channel you want to connect.");
      return;
    }

    await ctx.reply(
      [
        "Community connected.",
        "",
        `Title: ${community.title}`,
        `Type: ${community.type}`,
        "Storage: analytics aggregates, knowledge entries, products, purchases, and risk patterns only.",
        "",
        "Next: add knowledge entries and products from the dashboard/API."
      ].join("\n")
    );
  });

  bot.command("report", async (ctx) => {
    const community = await getCommunityByTelegramChatId(ctx.chat?.id ?? "");
    if (!community) {
      await ctx.reply("This community is not connected yet. Run /setup first.");
      return;
    }

    const report = await buildDailyReport(community.id);
    await ctx.reply(report);
  });

  bot.command("ask", async (ctx) => {
    const question = ctx.match?.trim();
    if (!question) {
      await ctx.reply("Ask a question like: /ask What is the VIP price?");
      return;
    }

    const community = await getCommunityByTelegramChatId(ctx.chat?.id ?? "");
    if (!community) {
      await ctx.reply("This community is not connected yet. Run /setup first.");
      return;
    }

    if (!community.ask_enabled) {
      await ctx.reply("/ask is disabled for this community.");
      return;
    }

    await ctx.reply("Checking the admin knowledge base...");
    const answer = await askKnowledge({ communityId: community.id, question });
    await ctx.reply(answer);
  });

  bot.command("products", async (ctx) => {
    const community = await getCommunityByTelegramChatId(ctx.chat?.id ?? "");
    if (!community) {
      await ctx.reply("This community is not connected yet. Run /setup first.");
      return;
    }

    const products = await listActiveProducts(community.id);
    if (products.length === 0) {
      await ctx.reply("No active products are available yet.");
      return;
    }

    const lines = products.map((product, index) => {
      const price = product.price_amount ? `${product.price_amount} ${product.currency}` : "Price on request";
      return `${index + 1}. ${product.title} - ${price}\nBuy: /buy ${product.id}`;
    });

    await ctx.reply(["Available products:", "", ...lines].join("\n"));
  });

  bot.command("buy", async (ctx) => {
    const productId = ctx.match?.trim();
    if (!productId) {
      await ctx.reply("Use /buy <product_id> from the /products list.");
      return;
    }

    const community = await getCommunityByTelegramChatId(ctx.chat?.id ?? "");
    if (!community) {
      await ctx.reply("This community is not connected yet. Run /setup first.");
      return;
    }

    let purchase: PurchaseRequestResult;
    try {
      purchase = await requestPurchase({
        communityId: community.id,
        productId,
        buyerPlatformUserId: String(ctx.from?.id ?? "unknown"),
        buyerDisplayName: displayName(ctx)
      });
    } catch (error) {
      if (error instanceof DomainError) {
        await ctx.reply(error.message);
        return;
      }

      throw error;
    }

    await ctx.reply(
      [
        "Purchase request created.",
        `Product: ${purchase.product.title}`,
        `Purchase ID: ${purchase.purchaseId}`,
        "",
        "Please follow the payment instructions from the admin. Delivery happens after manual approval."
      ].join("\n")
    );
  });

  bot.on("message:new_chat_members", async (ctx) => {
    const community = await ensureCommunity(ctx);
    if (!community) return;

    await recordMemberJoin(community.id, ctx.message.new_chat_members.length);

    if (community.welcome_enabled && community.welcome_message) {
      await ctx.reply(community.welcome_message);
    }
  });

  bot.on("message:text", async (ctx) => {
    const community = await ensureCommunity(ctx);
    if (!community) return;

    if (community.analytics_enabled) {
      await recordMessageAnalytics({
        communityId: community.id,
        senderId: ctx.from?.id,
        text: ctx.message.text
      });
    }

    if (community.risk_alerts_enabled) {
      const findings = await inspectRiskPatterns({
        communityId: community.id,
        text: ctx.message.text,
        senderId: ctx.from?.id
      });

      if (findings.length > 0) {
        await ctx.reply(`Suspicious pattern detected (${findings.length}). Admin review recommended.`);
      }
    }
  });

  bot.catch(async (error) => {
    console.error("Bot error", error);
    await logEvent({
      level: "error",
      eventType: "bot_error",
      message: error.message,
      metadata: { stack: error.stack }
    });
  });

  return bot;
}
