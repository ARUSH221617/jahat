import { Worker } from "bullmq";
import { bullMqConnection, redis } from "../redis";
import { db } from "../db";
import webpush from "web-push";

export interface NotificationJobPayload {
  userId: string;
  type: "NOTIFICATION" | "PUSH" | "BOTH";
  title: string;
  body: string;
  url?: string;
  image?: string;
  broadcastId?: string | null;
}

let workerInstance: Worker | null = null;

export function initWorker() {
  if (workerInstance) return workerInstance;

  if (
    process.env.NODE_ENV === "test" ||
    process.env.REDIS_URL?.includes("127.0.0.1:59998")
  ) {
    return null;
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || "mailto:admin@jahat.ir";

  if (vapidPublicKey && vapidPrivateKey) {
    try {
      webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    } catch (e) {
      console.warn("Failed to set VAPID details:", e);
    }
  } else {
    console.warn("VAPID keys are missing. Background push notifications will fail.");
  }

  workerInstance = new Worker<NotificationJobPayload>(
    "notifications",
    async (job) => {
      const { userId, type, title, body, url, image, broadcastId } = job.data;

      // 0. Handle Broadcast to All Users
      if (userId === "all") {
        const batchSize = 100;
        let skip = 0;
        while (true) {
          const batchUsers = await db.user.findMany({
            select: { id: true },
            skip,
            take: batchSize,
          });
          if (batchUsers.length === 0) break;

          const jobs = batchUsers.map((user) => ({
            name: "send-notification",
            data: {
              userId: user.id,
              type,
              title,
              body,
              url,
              image,
              broadcastId,
            },
          }));

          const { notificationQueue } = await import("./queue");
          await notificationQueue.addBulk(jobs);
          skip += batchSize;
        }
        return;
      }

      // 1. In-App Notification (SSE)
      if (type === "NOTIFICATION" || type === "BOTH") {
        const notification = await db.notification.create({
          data: {
            userId,
            title,
            body,
            url,
            image: image || null,
            broadcastId: broadcastId || null,
          },
        });

        // Publish event to Redis Pub/Sub
        await redis.publish(
          `user-notifications:${userId}`,
          JSON.stringify(notification)
        );
      }

      // 2. Browser Web Push Notification
      if (type === "PUSH" || type === "BOTH") {
        const subscriptions = await db.pushSubscription.findMany({
          where: { userId },
        });

        const pushPayload = JSON.stringify({
          title,
          body,
          url,
          image,
        });

        const sendPromises = subscriptions.map(async (sub) => {
          try {
            const pushSub = {
              endpoint: sub.endpoint,
              keys: sub.keys as any,
            };
            await webpush.sendNotification(pushSub, pushPayload);
          } catch (error: any) {
            console.error(`Error sending push to ${sub.endpoint}:`, error);
            // 410 Gone or 404 Not Found implies subscription is dead. Prune it.
            if (error.statusCode === 410 || error.statusCode === 404) {
              console.log(`Pruning invalid push endpoint: ${sub.endpoint}`);
              await db.pushSubscription.delete({
                where: { endpoint: sub.endpoint },
              }).catch((e) => console.error("Error deleting push subscription:", e));
            }
          }
        });

        await Promise.allSettled(sendPromises);
      }
    },
    {
      connection: bullMqConnection,
      concurrency: 5,
    }
  );

  workerInstance.on("error", (err) => {
    console.warn("Notification BullMQ worker error:", err?.message || err);
  });

  workerInstance.on("completed", (job) => {
    console.log(`Job ${job.id} executed successfully.`);
  });

  workerInstance.on("failed", (job, err) => {
    console.error(`Job ${job?.id} failed:`, err);
  });

  return workerInstance;
}
