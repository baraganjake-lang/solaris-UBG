export const HARDCODED_WISP_URL = 'wss://yenubg.onrender.com/wisp/';

export interface ScramjetControllerInstance {
  init: () => Promise<void>;
  encodeUrl: (url: string | URL) => string;
  decodeUrl?: (url: string | URL) => string;
  createFrame?: (iframe?: HTMLIFrameElement) => unknown;
}

interface ScramjetControllerConstructor {
  new (config: {
    wisp?: string;
    prefix?: string;
    files: {
      wasm: string;
      all: string;
      sync: string;
    };
  }): ScramjetControllerInstance;
}

interface BareMuxConnectionInstance {
  getTransport: () => Promise<string>;
  setTransport: (
    path: string,
    options: Array<{wisp: string}>,
  ) => Promise<void>;
}

declare global {
  interface Window {
    $scramjetLoadController?: () => {
      ScramjetController: ScramjetControllerConstructor;
    };
    BareMux?: {
      BareMuxConnection: new (workerPath: string) => BareMuxConnectionInstance;
    };
  }
}

let controllerInstance: ScramjetControllerInstance | null = null;
let initPromise: Promise<ScramjetControllerInstance> | null = null;

async function waitForGlobals(timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (
    typeof window.$scramjetLoadController !== 'function' ||
    typeof window.BareMux?.BareMuxConnection !== 'function'
  ) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('Proxy runtime scripts failed to load.');
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

async function waitForController(timeoutMs = 2500): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  if (navigator.serviceWorker.controller) return true;

  return new Promise<boolean>((resolve) => {
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      resolve(Boolean(navigator.serviceWorker.controller));
    }, timeoutMs);

    const onChange = () => {
      if (navigator.serviceWorker.controller) {
        window.clearTimeout(timer);
        navigator.serviceWorker.removeEventListener(
          'controllerchange',
          onChange,
        );
        resolve(true);
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', onChange);
  });
}

export function hasActiveServiceWorker(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller)
  );
}

export function initScramjetProxy(): Promise<ScramjetControllerInstance> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await waitForGlobals();

    const {ScramjetController} = window.$scramjetLoadController!();
    const scramjet = new ScramjetController({
      wisp: HARDCODED_WISP_URL,
      files: {
        wasm: '/scram/scramjet.wasm.wasm',
        all: '/scram/scramjet.all.js',
        sync: '/scram/scramjet.sync.js',
      },
    });

    // Call init() strictly once before SW registration so IndexedDB config is written
    // cleanly without triggering a second postMessage that skips WASM loading.
    await scramjet.init();

    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('/sw.js', {scope: '/'});
        await navigator.serviceWorker.ready;
        await waitForController(2500);
      } catch {
        // Restricted preview frames may block Service Workers; server fallback handles requests
      }
    }

    const connection = new window.BareMux!.BareMuxConnection(
      '/baremux/worker.js',
    );
    await connection.setTransport('/epoxy/index.mjs', [
      {wisp: HARDCODED_WISP_URL},
    ]);

    controllerInstance = scramjet;
    return scramjet;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function encodeWithScramjet(targetUrl: string): Promise<string> {
  const scramjet = controllerInstance || (await initScramjetProxy());
  return scramjet.encodeUrl(targetUrl);
}

export function createScramjetFrame(iframe: HTMLIFrameElement): void {
  try {
    controllerInstance?.createFrame?.(iframe);
  } catch {
    // Frame hook optional if SW unavailable
  }
}

export function buildServerProxyUrl(targetUrl: string): string {
  return `/api/proxy/page?url=${encodeURIComponent(targetUrl)}`;
}
