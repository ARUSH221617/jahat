import { Queue } from "bullmq";
import { bullMqConnection } from "../redis";

export const notificationQueue = new Queue("notifications", {
  connection: bullMqConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
  },
});
