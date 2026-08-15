import webpush from "web-push";

const vapidKeys = webpush.generateVAPIDKeys();

console.log("========================================");
console.log("Copy and paste these keys to your .env file:");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY="${vapidKeys.publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${vapidKeys.privateKey}"`);
console.log(`VAPID_SUBJECT="mailto:admin@jahat.ir"`);
console.log("========================================");
