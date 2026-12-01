import fs from 'node:fs';
import path from 'node:path';

export function loadVapidKeys({ publicKey, privateKey, directory, generate }) {
  if (Boolean(publicKey) !== Boolean(privateKey)) throw new Error('Configure as duas chaves VAPID juntas.');
  if (publicKey && privateKey) return { publicKey, privateKey, persistedInEnv: true };
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = path.join(directory, 'vapid-keys.json');
  const read = () => {
    const keys = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (typeof keys.publicKey !== 'string' || typeof keys.privateKey !== 'string' || !keys.publicKey || !keys.privateKey) throw new Error('VAPID persistente inválido. Restaure o arquivo privado antes de iniciar.');
    return { publicKey: keys.publicKey, privateKey: keys.privateKey, persistedInEnv: false };
  };
  if (fs.existsSync(file)) return read();
  const keys = generate();
  try { fs.writeFileSync(file, JSON.stringify(keys), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code === 'EEXIST') return read(); throw error; }
  return { ...keys, persistedInEnv: false };
}
