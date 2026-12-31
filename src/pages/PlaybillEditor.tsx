import { useState } from 'react';

import { supabase } from '@/integrations/supabase/client';

/**
 * A comedian edits their own playbill page. The database only accepts the
 * save when the signed-in name matches the name on the playbill, and the
 * first account to save a page keeps it.
 */
export type PlaybillLink = { label: string; url: string };
export type PlaybillEdit = {
  slug: string; name: string | null; bio: string | null; instagram: string | null;
  photo_url: string | null; links: PlaybillLink[];
};

/** Square 600px JPEG, so a phone photo doesn't cost megabytes of bandwidth. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(600, side);
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', 0.85));
}

const fullUrl = (u: string) => (u.trim() && !/^https?:\/\//i.test(u.trim()) ? `https://${u.trim()}` : u.trim().replace(/^http:/i, 'https:'));

export default function PlaybillEditor({ userId, start, onSaved, onClose }: {
  userId: string; start: PlaybillEdit; onSaved: (e: PlaybillEdit) => void; onClose: () => void;
}) {
  const [name, setName] = useState(start.name ?? '');
  const [bio, setBio] = useState(start.bio ?? '');
  const [instagram, setInstagram] = useState(start.instagram ?? '');
  const [links, setLinks] = useState<PlaybillLink[]>(() => [0, 1, 2].map((i) => start.links[i] ?? { label: '', url: '' }));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const setLink = (i: number, part: Partial<PlaybillLink>) => setLinks(links.map((l, j) => (j === i ? { ...l, ...part } : l)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let photo_url = start.photo_url;
      if (file) {
        const path = `${userId}/playbill-${start.slug}-${Date.now()}.jpg`;
        const up = await supabase.storage.from('headshots').upload(path, await shrink(file), { contentType: 'image/jpeg' });
        if (up.error) throw new Error('The photo did not upload. Try a different picture.');
        photo_url = supabase.storage.from('headshots').getPublicUrl(path).data.publicUrl;
      }
      const row: PlaybillEdit = {
        slug: start.slug,
        name: name.trim() || null,
        bio: bio.trim() || null,
        instagram: instagram.trim().replace(/^@|^https?:\/\/(www\.)?instagram\.com\/|\/.*$/g, ''),
        photo_url,
        links: links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim() || 'My link', url: fullUrl(l.url) })),
      };
      // The table is newer than the generated types.
      const { error: err } = await (supabase as any).from('playbill_edits')
        .upsert({ ...row, owner: userId, hidden: false, updated_at: new Date().toISOString() });
      if (err) throw new Error('Could not save. Check your Instagram handle, or text Adam if someone else edited this page.');
      onSaved(row);
    } catch (x) {
      setError(x instanceof Error ? x.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="pb-edit" onSubmit={save}>
      <label>Name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
      <label>About you (one paragraph per line)<textarea value={bio} maxLength={600} rows={6} onChange={(e) => setBio(e.target.value)} /></label>
      <label>Instagram handle<input value={instagram} maxLength={60} autoCapitalize="none" onChange={(e) => setInstagram(e.target.value)} /></label>
      <label>New picture<input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {links.map((l, i) => (
        <fieldset key={i} className="pb-edit-link">
          <input aria-label={`Link ${i + 1} title`} placeholder={`Link ${i + 1} title`} value={l.label} maxLength={60} onChange={(e) => setLink(i, { label: e.target.value })} />
          <input aria-label={`Link ${i + 1} address`} placeholder="Web address" value={l.url} maxLength={300} autoCapitalize="none" onChange={(e) => setLink(i, { url: e.target.value })} />
        </fieldset>
      ))}
      {error && <p role="alert" className="pb-edit-error">{error}</p>}
      <div className="pb-edit-actions">
        <button type="button" className="pb-jump" onClick={onClose}>Cancel</button>
        <button type="submit" className="pb-jump pb-edit-save" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  );
}
