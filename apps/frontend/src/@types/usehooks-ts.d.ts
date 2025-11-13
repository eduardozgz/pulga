// Updated types for usehooks-ts to support react 19

import type { RefObject } from "react";

declare module "usehooks-ts" {
  export function useEventListener<K extends keyof MediaQueryListEventMap>(
    eventName: K,
    handler: (event: MediaQueryListEventMap[K]) => void,
    element: RefObject<MediaQueryList | null>,
    options?: boolean | AddEventListenerOptions,
  ): void;
  export function useEventListener<K extends keyof WindowEventMap>(
    eventName: K,
    handler: (event: WindowEventMap[K]) => void,
    element?: undefined,
    options?: boolean | AddEventListenerOptions,
  ): void;
  export function useEventListener<K extends keyof DocumentEventMap>(
    eventName: K,
    handler: (event: DocumentEventMap[K]) => void,
    element: RefObject<Document | null>,
    options?: boolean | AddEventListenerOptions,
  ): void;
  export function useEventListener<
    K extends keyof HTMLElementEventMap,
    T extends HTMLElement = HTMLElement,
  >(
    eventName: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    element: RefObject<T | null>,
    options?: boolean | AddEventListenerOptions,
  ): void;
  export function useEventListener<
    K extends keyof SVGElementEventMap,
    T extends SVGElement = SVGElement,
  >(
    eventName: K,
    handler: (event: SVGElementEventMap[K]) => void,
    element: RefObject<T | null>,
    options?: boolean | AddEventListenerOptions,
  ): void;
}
