const cacheName = "jahat-learning-static-v1";
const assets = ["/images/hodhod.svg", "/images/logo-icon-jahat.png"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) => k.startsWith("jahat-learning-static-") && k !== cacheName,
            )
            .map((k) => caches.delete(k)),
        ),
      ),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (assets.includes(url.pathname) && !url.search) {
    event.respondWith(
      caches
        .open(cacheName)
        .then(async (cache) => (await cache.match(request)) || fetch(request)),
    );
  } else if (
    request.mode === "navigate" &&
    /^\/learn(?:\/|$)/.test(url.pathname)
  ) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>جهت</title><h1>اتصال اینترنت قطع شده</h1><p>برای دیدن درس‌ها و ثبت پیشرفت به اینترنت وصل شو.</p><a href="">تلاش دوباره</a></html>',
            {
              headers: {
                "Content-Type": "text/html;charset=UTF-8",
                "Cache-Control": "no-store",
              },
            },
          ),
      ),
    );
  }
});
