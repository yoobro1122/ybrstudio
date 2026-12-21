'use client';
import { useState } from 'react';
import { shrinkImage, uploadBlob, storagePath } from './upload';

const LOGO_KEYS = ['logoUrl', 'headerLogoUrl', 'footerLogoUrl'];
const LIMIT = { icon: 60 * 1024, logo: 200 * 1024, og: 250 * 1024, cover: 250 * 1024, photo: 350 * 1024 };
const KIND_LABEL = { cover: '게임 커버', photo: '블로그 사진', logo: '로고', icon: '파비콘', og: '공유 이미지' };
const IMG_RE = /!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g;

const mb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);

async function listSizes(sb) {
  const bucket = sb.storage.from('images');
  const sizes = {};
  const { data: top, error } = await bucket.list('', { limit: 1000 });
  if (error) throw error;
  for (const item of top || []) {
    if (item.id) { sizes[item.name] = item.metadata?.size || 0; continue; }
    const { data: files } = await bucket.list(item.name, { limit: 1000 });
    for (const f of files || []) if (f.id) sizes[`${item.name}/${f.name}`] = f.metadata?.size || 0;
  }
  return sizes;
}

// 사이트에서 쓰는 이미지와 그 용도를 모아요.
async function collectRefs(sb) {
  const [{ data: games }, { data: posts }, { data: st }] = await Promise.all([
    sb.from('games').select('id,title,cover_url'),
    sb.from('posts').select('id,title,images,content'),
    sb.from('site_settings').select('data').eq('id', 1).maybeSingle(),
  ]);
  const refs = [];
  for (const g of games || []) if (storagePath(g.cover_url)) refs.push({ url: g.cover_url, kind: 'cover', where: `게임 · ${g.title}` });
  for (const p of posts || []) {
    for (const u of p.images || []) if (storagePath(u)) refs.push({ url: u, kind: 'photo', where: `블로그 · ${p.title}` });
    for (const m of String(p.content || '').matchAll(IMG_RE)) if (storagePath(m[1])) refs.push({ url: m[1], kind: 'photo', where: `블로그 본문 · ${p.title}` });
  }
  const d = st?.data || {};
  for (const k of LOGO_KEYS) if (storagePath(d[k])) refs.push({ url: d[k], kind: 'logo', where: '사이트 설정 · 로고' });
  if (storagePath(d.faviconUrl)) refs.push({ url: d.faviconUrl, kind: 'icon', where: '사이트 설정 · 파비콘' });
  if (storagePath(d.ogImageUrl)) refs.push({ url: d.ogImageUrl, kind: 'og', where: '사이트 설정 · 공유 이미지' });
  return { refs, games: games || [], posts: posts || [], settings: d };
}

export default function ImageOptimizer({ sb }) {
  const [scan, setScan] = useState(null);
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function check() {
    setBusy('check'); setError(''); setResult(null); setLog([]);
    try {
      const { refs } = await collectRefs(sb);
      let sizes = null;
      try { sizes = await listSizes(sb); } catch { sizes = null; }
      const used = new Set(refs.map((r) => storagePath(r.url)));
      const jobs = {};
      for (const r of refs) {
        const key = `${r.kind}|${r.url}`;
        if (!jobs[key]) jobs[key] = { ...r, path: storagePath(r.url), size: sizes ? sizes[storagePath(r.url)] ?? null : null, places: [] };
        jobs[key].places.push(r.where);
      }
      const list = Object.values(jobs);
      const heavy = list.filter((j) => j.size === null || j.size > LIMIT[j.kind]);
      const orphans = sizes ? Object.entries(sizes).filter(([p]) => !used.has(p)) : [];
      setScan({
        sizesKnown: !!sizes,
        total: sizes ? Object.values(sizes).reduce((a, b) => a + b, 0) : null,
        count: sizes ? Object.keys(sizes).length : null,
        heavy,
        orphans,
      });
    } catch (e) { setError('점검하지 못했어요. 잠시 후 다시 시도하세요.'); }
    setBusy('');
  }

  async function optimize() {
    if (!scan?.heavy.length) return;
    if (!confirm(`무거운 이미지 ${scan.heavy.length}개를 줄인 버전으로 바꿀까요? 바꾼 뒤 원본 파일은 저장소에서 지워져요(되돌릴 수 없어요).`)) return;
    setBusy('run'); setError(''); setLog([]);
    const lines = [];
    const push = (t) => { lines.push(t); setLog([...lines]); };
    try {
      const { games, posts, settings } = await collectRefs(sb);
      const map = {}; // `${kind}|${url}` → 새 주소
      let before = 0, after = 0;
      for (const j of scan.heavy) {
        try {
          const res = await fetch(j.url, { cache: 'no-store' });
          if (!res.ok) throw new Error();
          const blob = await res.blob();
          const out = await shrinkImage(blob, j.kind);
          if (out === blob || out.size > blob.size * 0.9) { push(`그대로 둠 · ${KIND_LABEL[j.kind]} · ${j.places[0]} (${mb(blob.size)})`); continue; }
          map[`${j.kind}|${j.url}`] = await uploadBlob(sb, out);
          before += blob.size; after += out.size;
          push(`${mb(blob.size)} → ${mb(out.size)} · ${KIND_LABEL[j.kind]} · ${j.places[0]}`);
        } catch { push(`실패 · ${KIND_LABEL[j.kind]} · ${j.places[0]}`); }
      }
      const swap = (kind, url) => map[`${kind}|${url}`] || url;

      // 사이트에 걸린 주소를 새 주소로 바꿔요.
      for (const g of games) {
        const nu = swap('cover', g.cover_url);
        if (nu !== g.cover_url) await sb.from('games').update({ cover_url: nu }).eq('id', g.id);
      }
      for (const p of posts) {
        const images = (p.images || []).map((u) => swap('photo', u));
        const content = String(p.content || '').replace(IMG_RE, (m, u) => m.replace(u, swap('photo', u)));
        if (content !== (p.content || '') || images.some((u, i) => u !== p.images[i])) {
          await sb.from('posts').update({ images, content }).eq('id', p.id);
        }
      }
      const d = { ...settings };
      let changed = false;
      for (const k of LOGO_KEYS) if (d[k] && swap('logo', d[k]) !== d[k]) { d[k] = swap('logo', d[k]); changed = true; }
      if (d.faviconUrl && swap('icon', d.faviconUrl) !== d.faviconUrl) { d.faviconUrl = swap('icon', d.faviconUrl); changed = true; }
      if (d.ogImageUrl && swap('og', d.ogImageUrl) !== d.ogImageUrl) { d.ogImageUrl = swap('og', d.ogImageUrl); changed = true; }
      if (changed) await sb.from('site_settings').upsert({ id: 1, data: d, updated_at: new Date().toISOString() });

      // 더 이상 어디에서도 쓰지 않는 원본만 지워요.
      const { refs } = await collectRefs(sb);
      const still = new Set(refs.map((r) => storagePath(r.url)));
      const old = [...new Set(Object.keys(map).map((k) => storagePath(k.slice(k.indexOf('|') + 1))))].filter((p) => p && !still.has(p));
      if (old.length) {
        const { error: delErr } = await sb.storage.from('images').remove(old);
        push(delErr ? '원본 삭제는 하지 못했어요(사이트에는 이미 줄인 이미지가 쓰이고 있어요).' : `원본 ${old.length}개를 지웠어요.`);
      }
      setResult({ before, after, count: Object.keys(map).length });
      setScan(null);
    } catch { setError('진행 중에 문제가 생겼어요. 다시 점검한 뒤 실행하세요.'); }
    setBusy('');
  }

  async function removeOrphans() {
    if (!scan?.orphans.length) return;
    const total = scan.orphans.reduce((a, [, s]) => a + s, 0);
    if (!confirm(`사이트 어디에도 쓰이지 않는 파일 ${scan.orphans.length}개(${mb(total)})를 지울까요? 되돌릴 수 없어요.`)) return;
    setBusy('orphans');
    const { error: err } = await sb.storage.from('images').remove(scan.orphans.map(([p]) => p));
    setBusy('');
    if (err) return setError('지우지 못했어요. Supabase에서 migration-9-storage-admin.sql을 실행했는지 확인하세요.');
    setScan({ ...scan, orphans: [] });
  }

  return (
    <section className="optimizer">
      <h2>이미지 최적화</h2>
      <p className="small muted">이제부터 올리는 이미지는 자동으로 줄여서 저장돼요. 예전에 원본 그대로 올린 이미지는 여기서 한 번에 줄일 수 있어요. 줄인 이미지가 사이트에 쓰이고 나면 원본은 지워져요.</p>
      <div className="admin-actions">
        <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={check}>{busy === 'check' ? '점검 중…' : '저장소 점검'}</button>
      </div>
      {error && <p className="error">{error}</p>}

      {scan && (
        <div className="opt-box">
          {scan.sizesKnown
            ? <p>저장소 파일 <strong>{scan.count}개 · {mb(scan.total)}</strong></p>
            : <p className="small muted">파일 크기 목록을 볼 권한이 없어서 사이트에 쓰인 이미지를 모두 대상으로 잡았어요. Supabase에서 migration-9-storage-admin.sql을 실행하면 정확한 크기를 볼 수 있어요.</p>}
          {scan.heavy.length ? (
            <>
              <p>줄일 수 있는 이미지 <strong>{scan.heavy.length}개</strong></p>
              <ul className="opt-list">
                {scan.heavy.slice().sort((a, b) => (b.size || 0) - (a.size || 0)).slice(0, 12).map((j) => (
                  <li key={j.kind + j.url}><span>{j.places[0]}{j.places.length > 1 ? ` 외 ${j.places.length - 1}곳` : ''}</span><span className="muted">{j.size != null ? mb(j.size) : '크기 모름'}</span></li>
                ))}
              </ul>
              <button type="button" className="btn btn-sm" disabled={!!busy} onClick={optimize}>{busy === 'run' ? '줄이는 중…' : `${scan.heavy.length}개 줄이기`}</button>
            </>
          ) : <p className="notice">줄일 이미지가 없어요. 모두 가벼운 상태예요.</p>}
          {scan.orphans.length > 0 && (
            <p className="small">
              사이트에 쓰이지 않는 파일 {scan.orphans.length}개({mb(scan.orphans.reduce((a, [, s]) => a + s, 0))})가 있어요. 방문자에게 전송되지는 않지만 저장 공간을 차지해요.{' '}
              <button type="button" className="text-btn danger" disabled={!!busy} onClick={removeOrphans}>{busy === 'orphans' ? '지우는 중…' : '정리하기'}</button>
            </p>
          )}
        </div>
      )}

      {log.length > 0 && <ol className="opt-log small">{log.map((l, i) => <li key={i}>{l}</li>)}</ol>}
      {result && (
        <p className="notice">
          {result.count}개를 줄였어요. {mb(result.before)} → {mb(result.after)}
          {result.before > 0 && ` (${Math.round((1 - result.after / result.before) * 100)}% 감소)`}. 사이트를 새로고침하면 줄인 이미지가 보여요.
        </p>
      )}
    </section>
  );
}
