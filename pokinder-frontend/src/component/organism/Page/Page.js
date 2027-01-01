import { useLayoutEffect } from "react";

import styles from "./Page.module.css";

function Page({
  name,
  description,
  canonical,
  noindex,
  children,
  overflow = "none",
  scrollRef = null,
  onScrollFinish = () => {},
}) {
  const title = `${name} | Pokinder`;
  const siteUrl = "https://pokinder.com";
  const pageUrl = canonical || `${siteUrl}${window.location.pathname}`;
  const imageUrl = `${siteUrl}/sharing.png`;

  // NOTE: React adds its metadata without replacing the default ones of index.html.
  useLayoutEffect(() => {
    document.head
      .querySelectorAll("[data-default-metadata]")
      .forEach((element) => element.remove());
  }, []);

  function onScroll(e) {
    const threshold = 50 / 100;
    const scrollPosition = e.target.scrollHeight - e.target.scrollTop;
    const thresholdPosition = e.target.clientHeight * (1 + threshold);

    if (scrollPosition <= thresholdPosition) {
      onScrollFinish();
    }
  }

  return (
    <>
      <title>{title}</title>

      <meta name="description" content={description} />
      <meta name="robots" content={noindex ? "noindex, nofollow" : "index, follow"} />

      <link rel="canonical" href={pageUrl} />

      <meta property="og:site_name" content="Pokinder" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />

      <main
        style={{ overflow: overflow, display: overflow === "none" ? "grid" : "block" }}
        className={styles.main}
        onScroll={onScroll}
        ref={scrollRef}
      >
        {children}
      </main>
    </>
  );
}

export default Page;
