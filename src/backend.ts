import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const configured = !!url && !!publicKey && !url.includes('YOUR-PROJECT') && !publicKey.includes('YOUR-PUBLISHABLE');
const db = configured ? createClient(url, publicKey, {auth:{persistSession:true, autoRefreshToken:true}}) : null;
function client() {
  if (!db) throw Error('Supabase nuk është konfiguruar. Shiko udhëzuesin README.');
  return db;
}
function participantToken() {
  const key = 'besa-lucky-draw-participant-v1:' + location.pathname;
  let token = localStorage.getItem(key);
  if (!token || !/^[0-9a-f-]{36}$/.test(token)) {
    token = crypto.randomUUID();
    localStorage.setItem(key, token);
  }
  return token;
}
async function cmd(command: string, payload: any = {}) {
  const {data,error} = await client().rpc('besa_command', {command,payload,player_token:participantToken()});
  if(error) throw Error(error.message);
  return data;
}
export function media(key: string) {
  if (!key || !db) return '';
  return db.storage.from('besa-gifts').getPublicUrl(key).data.publicUrl;
}
export async function signedSong(key: string) {
  if(!key) return '';
  const {data,error} = await client().storage.from('besa-songs').createSignedUrl(key,3600);
  if(error) throw Error(error.message);
  return data.signedUrl;
}
export async function api(path: string, body?: any) {
  if (path === 'login') {
    const {error} = await client().auth.signInWithPassword({email:body.email,password:body.password});
    if(error) throw Error('Emaili ose fjalëkalimi nuk është i saktë.');
    try {
      const result=await cmd('state');
      if(!result?.admin) throw Error('Kjo llogari nuk është administrator.');
      return {ok:true};
    } catch(error) { await client().auth.signOut({scope:'local'}); throw error; }
  }
  if (path === 'logout') {
    const {error} = await client().auth.signOut({scope:'local'});
    if(error) throw Error(error.message); return {ok:true};
  }
  if (path === 'upload') {
    const kind = body.get('kind'), file = body.get('file');
    if(!(file instanceof File)) throw Error('Skedari mungon.');
    if(kind!=='gift' && kind!=='song') throw Error('Tip i panjohur.');
    if(kind==='song' && (!/\.mp3$/i.test(file.name)||file.size>20*1024*1024)) throw Error('Vetëm MP3 deri 20 MB.');
    if(kind==='gift' && (!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)) throw Error('Vetëm PNG, JPG ose WebP deri 5 MB.');
    const key=kind+'-'+crypto.randomUUID(), bucket=kind==='song'?'besa-songs':'besa-gifts';
    const {error}=await client().storage.from(bucket).upload(key,file,{contentType:kind==='song'?'audio/mpeg':file.type,upsert:false});
    if(error) throw Error(error.message);
    // If the metadata RPC fails, keep the file rather than risk deleting a
    // successfully committed upload after a network interruption.
    const result=await cmd('upload',{kind,key,title:String(body.get('title')||file.name.replace(/\.mp3$/i,'')),giftId:body.get('giftId')});
    if(result?.removed && result.removed!==key) await client().storage.from(bucket).remove([result.removed]);
    return result;
  }
  const result=await cmd(path,body);
  if((path==='song-delete'||path==='gift-delete') && result?.removed){
    // Metadata is already committed; a storage cleanup failure must not
    // restore or accidentally delete another gift.
    await client().storage.from(path==='gift-delete'?'besa-gifts':'besa-songs').remove([result.removed]);
  }
  return result;
}
