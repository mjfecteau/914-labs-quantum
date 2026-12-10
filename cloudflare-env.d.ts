declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    QUANTUM_BRIDGE_SECRET?: string;
    BUCKET?: R2Bucket;
  }
}
