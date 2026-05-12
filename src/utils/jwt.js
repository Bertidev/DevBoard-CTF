const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const KEYS_DIR = path.join(__dirname, '..', 'keys');
const PRIV_PATH = path.join(KEYS_DIR, 'jwt-private.pem');
const PUB_PATH = path.join(KEYS_DIR, 'jwt-public.pem');

function ensureKeys() {
  if (!fs.existsSync(KEYS_DIR)) fs.mkdirSync(KEYS_DIR, { recursive: true });
  if (!fs.existsSync(PRIV_PATH) || !fs.existsSync(PUB_PATH)) {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    fs.writeFileSync(PRIV_PATH, privateKey);
    fs.writeFileSync(PUB_PATH, publicKey);
  }
  return {
    privateKey: fs.readFileSync(PRIV_PATH, 'utf8'),
    publicKey: fs.readFileSync(PUB_PATH, 'utf8'),
  };
}

const { privateKey, publicKey } = ensureKeys();

function sign(payload) {
  return jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn: '12h' });
}

function verify(token) {
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || !decoded.header) throw new Error('malformed token');
  const alg = decoded.header.alg;
  return jwt.verify(token, publicKey, { algorithms: [alg] });
}

module.exports = { sign, verify, publicKey, privateKey };
