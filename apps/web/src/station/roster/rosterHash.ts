/**
 * Roster value hashing (FR-097, INTEGRATION_CONTRACTS §5): the roster lists each scannable code as
 * hex HMAC-SHA256(roster salt, normalised value). The station hashes a scanned value the same way
 * with WebCrypto to resolve it offline. The roster salt is per center and is not the server's
 * storage pepper, so the station never holds anything that can reveal stored credential hashes.
 */

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface RosterHasher {
  readonly saltId: string;
  hash(normalisedValue: string): Promise<string>;
}

/** Import the salt once as a non-extractable HMAC key. */
export async function createRosterHasher(
  saltB64: string,
  saltId: string,
  subtle: SubtleCrypto = globalThis.crypto.subtle,
): Promise<RosterHasher> {
  const key = await subtle.importKey(
    'raw',
    base64ToBytes(saltB64),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const encoder = new TextEncoder();
  return {
    saltId,
    async hash(value: string) {
      return toHex(await subtle.sign('HMAC', key, encoder.encode(value)));
    },
  };
}
