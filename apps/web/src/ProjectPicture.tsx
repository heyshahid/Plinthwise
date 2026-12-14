import { useEffect, useState } from 'react';
import { picSrc, setProjectPic, uploadProjectPic, useProjectPics, websiteIcon } from './projectPics';

/** Pick a picture for a project: upload one, or use the icon of the client's or project's website. */
export function ProjectPicture({ projectId, name }: { projectId: string; name: string }) {
  const pics = useProjectPics();
  const pic = pics[projectId];
  const [site, setSite] = useState(pic?.website || '');
  const [msg, setMsg] = useState('');
  useEffect(() => { setSite(pics[projectId]?.website || ''); setMsg(''); }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const src = picSrc(pic);

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { await uploadProjectPic(projectId, file); setMsg('Picture saved.'); } catch (err) { setMsg((err as Error).message); }
  }
  function useSite(e: React.FormEvent) {
    e.preventDefault();
    if (!websiteIcon(site)) { setMsg('Type a website like abcbuilders.com.'); return; }
    setProjectPic(projectId, { website: site.trim() }); setMsg('Using the website’s icon.');
  }

  return <div className="project-pic">
    <span className="project-pic-thumb" aria-hidden="true">{src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : name.trim().slice(0, 2).toUpperCase()}</span>
    <div className="project-pic-controls">
      <span className="field-label">Project picture <span className="optional">(shows in the left bar)</span></span>
      <div className="inline-add" style={{ marginTop: 6 }}>
        <label className="button small file-button">Upload image<input type="file" accept="image/*" onChange={e => { void upload(e); }} /></label>
        <form className="pic-site" onSubmit={useSite}>
          <input aria-label="Website" placeholder="or a website, e.g. abcbuilders.com" value={site} onChange={e => setSite(e.target.value)} />
          <button className="button small" type="submit">Use its logo</button>
        </form>
        {src && <button type="button" className="text-button danger" onClick={() => { setProjectPic(projectId, null); setSite(''); setMsg('Picture removed.'); }}>Remove</button>}
      </div>
      {msg && <p className="calc-hint" role="status">{msg}</p>}
    </div>
  </div>;
}
