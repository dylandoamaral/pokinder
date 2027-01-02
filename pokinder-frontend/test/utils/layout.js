/** Give a size to the elements, jsdom has no layout so virtualized lists would stay empty. */
export function mockLayout({ width = 1000, height = 800 } = {}) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width, height });
}
