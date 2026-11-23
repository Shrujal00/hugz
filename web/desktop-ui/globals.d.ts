interface Window {
  __HUGZ_API__: string;
  hugzMount?: () => Promise<void>;
  hugzMountPending?: (value?: unknown) => void;
}
