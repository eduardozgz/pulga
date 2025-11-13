// Type declarations for webkit-specific fullscreen APIs used in iOS Safari

export {};

declare global {
  interface Document {
    webkitFullscreenElement?: Element | null;
    webkitCurrentFullScreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void>;
  }

  interface Element {
    requestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  }

  interface HTMLElement {
    webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  }

  interface HTMLVideoElement {
    webkitEnterFullscreen?: () => void;
    webkitExitFullscreen?: () => void;
    webkitSupportsFullscreen?: boolean;
    webkitDisplayingFullscreen?: boolean;
    webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  }

  interface DocumentEventMap {
    webkitfullscreenchange: Event;
  }

  interface HTMLElementEventMap {
    webkitbeginfullscreen: Event;
    webkitendfullscreen: Event;
  }
}
