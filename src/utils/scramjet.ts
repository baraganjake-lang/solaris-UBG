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
      throw new Error('Scramjet or BareMux scripts failed to load.');
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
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

    await scramjet.init();

    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js', {scope: '/'});
      await navigator.serviceWorker.ready;
      await scramjet.init();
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
