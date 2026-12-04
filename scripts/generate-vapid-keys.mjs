// Makes the key pair for web push (VAPID). Run once, in your own terminal: node scripts/generate-vapid-keys.mjs
// Nothing is saved to disk. Where the two values go: docs/WEB_PUSH_SETUP.md.
import { Buffer } from 'node:buffer';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const { d: privateKey } = await crypto.subtle.exportKey('jwk', pair.privateKey);

console.log(`Public key (web build and Supabase):
  VAPID_PUBLIC_KEY=${publicKey}
  EXPO_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}

Private key (Supabase function secrets ONLY; never in the app, the repository or a chat):
  VAPID_PRIVATE_KEY=${privateKey}`);
