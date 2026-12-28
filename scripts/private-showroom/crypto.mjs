import { randomBytes, createCipheriv, pbkdf2Sync, webcrypto } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const ROUNDS = 600000;
function encrypt(html, password) {
  const salt = randomBytes(16),
    iv = randomBytes(12),
    header = Buffer.concat([Buffer.from('OTPS1'), salt, iv]);
  const key = pbkdf2Sync(password, salt, ROUNDS, 32, 'sha256');
  try {
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(header);
    return Buffer.concat([
      header,
      cipher.update(gzipSync(Buffer.from(html))),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
  } finally {
    key.fill(0);
  }
}
async function decrypt(payload, password) {
  const header = payload.subarray(0, 33),
    salt = payload.subarray(5, 21),
    iv = payload.subarray(21, 33);
  assert.equal(header.subarray(0, 5).toString(), 'OTPS1');
  const material = await webcrypto.subtle.importKey('raw', Buffer.from(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await webcrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  return gunzipSync(
    Buffer.from(
      await webcrypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: header, tagLength: 128 },
        key,
        payload.subarray(33),
      ),
    ),
    { maxOutputLength: 96 * 1024 ** 2 },
  ).toString('utf8');
}
async function verify(payload, password, html) {
  if ((await decrypt(payload, password)) !== html) throw Error('Falha de integridade');
  await assert.rejects(decrypt(payload, password + '-wrong'));
  const tampered = Buffer.from(payload);
  tampered[tampered.length - 1] ^= 1;
  await assert.rejects(decrypt(tampered, password));
}
export { encrypt, decrypt, verify };
export function newPassword() {
  return randomBytes(24).toString('base64url');
}
