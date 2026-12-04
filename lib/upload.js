'use client';

import { supabase } from './supabase';

// Upload an image to the private-per-user folder of the public «covers» bucket; returns its public URL.
export async function uploadCover(file) {
  if (!file) return null;
  if (!file.type.startsWith('image/')) throw new Error('Це не картинка');
  if (file.size > 8 * 1024 * 1024) throw new Error('Фото більше 8 МБ — стисни його і спробуй ще раз');
  const { data: { user } } = await supabase.auth.getUser();
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${user.id}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('covers').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
  if (error) throw new Error(/bucket not found/i.test(error.message) ? 'Сховище для фото ще не створене — запусти schema-v5.sql у Supabase' : error.message);
  return supabase.storage.from('covers').getPublicUrl(path).data.publicUrl;
}
