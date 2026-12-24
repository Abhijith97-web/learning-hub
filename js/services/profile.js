import { db } from './client.js';

async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

export const getProfile = (id) =>
  run(db.from('profiles').select('full_name, headline, timezone, avatar_path, is_active').eq('id', id).single());
export const getRoles = async (id) =>
  (await run(db.from('user_roles').select('role').eq('user_id', id))).map((r) => r.role);
export const saveProfile = (id, changes) =>
  run(db.from('profiles').update(changes).eq('id', id).select('id').single());

export async function avatarUrl(path) {
  if (!path) return null;
  return (await run(db.storage.from('avatars').createSignedUrl(path, 3600))).signedUrl;
}

export async function replaceAvatar(userId, file, oldPath) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  await run(db.storage.from('avatars').upload(path, file, { contentType: file.type }));
  await saveProfile(userId, { avatar_path: path });
  if (oldPath) await db.storage.from('avatars').remove([oldPath]);
  return path;
}
