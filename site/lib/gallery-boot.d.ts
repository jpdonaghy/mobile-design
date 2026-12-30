// gallery-boot.js runs both as an inline classic script and as a side-effect
// import. Its public interface lives on the window for the whole visit.
export interface GalleryApp {
  addView(options: { hostElement: HTMLElement }): number;
}

declare global {
  interface Window {
    // Installed inline on Stage pages and on first demand elsewhere.
    auraGalleryLoader?: {
      start(src: string): Promise<GalleryApp>;
      readonly started: boolean;
      nodes: Set<Node>;
      observer: MutationObserver;
    };
  }
}
