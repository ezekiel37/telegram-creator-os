import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { env } from "../config/env.js";

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null
});

export const reportQueue = new Queue("reports", {
  connection: redisConnection
});

export const deliveryQueue = new Queue("deliveries", {
  connection: redisConnection
});
