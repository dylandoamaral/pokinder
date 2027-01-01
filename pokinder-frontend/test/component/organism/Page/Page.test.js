import { render } from "@testing-library/react";

import Page from "../../../../src/component/organism/Page/Page";

import indexHtml from "../../../../index.html?raw";

const METADATA = [
  "title",
  'meta[name="description"]',
  'meta[property="og:site_name"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:type"]',
  'meta[property="og:image"]',
  'meta[property="og:image:width"]',
  'meta[property="og:image:height"]',
  'meta[name="twitter:card"]',
  'meta[name="twitter:image"]',
];

function countMetadata() {
  return METADATA.map((selector) => document.head.querySelectorAll(selector).length);
}

beforeEach(() => {
  const { head } = new DOMParser().parseFromString(indexHtml, "text/html");
  document.head.innerHTML = head.innerHTML;
});

describe("Test cases for Page metadata", () => {
  it("index.html should contain default metadata", () => {
    expect(countMetadata()).toEqual(METADATA.map(() => 1));
  });

  it("Page should replace the default metadata instead of duplicating it", () => {
    render(<Page name="Explore" description="Browse sprites." />);

    expect(countMetadata()).toEqual(METADATA.map(() => 1));
    expect(document.title).toBe("Explore | Pokinder");
    expect(document.head.querySelector('meta[name="description"]').content).toBe("Browse sprites.");
  });
});
