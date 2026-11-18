"use client";

import { useEffect } from "react";

const TAG_ID = "adpix-tag";

export function AdPixTag() {
  useEffect(() => {
    if (document.getElementById(`${TAG_ID}-bootstrap`)) {
      return;
    }

    const bootstrap = document.createElement("script");
    bootstrap.id = `${TAG_ID}-bootstrap`;
    bootstrap.textContent =
      "!function(s){s.ap=s.ap||function(){(s.ap.q=s.ap.q||[]).push(arguments)}}(window);";

    const loader = document.createElement("script");
    loader.id = `${TAG_ID}-loader`;
    loader.async = true;
    loader.src = "https://cdn.adpix.net/t.js?id=AP-C967C21DF8&v=4";

    const init = document.createElement("script");
    init.id = `${TAG_ID}-init`;
    init.textContent =
      "ap('init', { id: 'AP-C967C21DF8', endpoint: 'https://collect.adpix.net' });";

    document.head.append(bootstrap, loader, init);
  }, []);

  return null;
}
