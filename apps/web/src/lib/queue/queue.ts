import { Queue } from "bullmq";
import { bullMqConnection } from "../redis";

let _notificationQueue: Queue | null = null;

export const getNotificationQueue = () => {
  if (!_notificationQueue) {
    _notificationQueue = new Queue("notifications", {
      connection: bullMqConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
      },
    });
  }
  return _notificationQueue;
};

export const notificationQueue = {
  add: (...args: Parameters<Queue["add"]>) => getNotificationQueue().add(...args),
  addBulk: (...args: Parameters<Queue["addBulk"]>) => getNotificationQueue().addBulk(...args),
};
