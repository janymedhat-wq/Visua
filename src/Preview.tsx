import { useState } from 'react';

type Picked = { path: string; url: string } | null;

export default function Preview() {
  const [image, setImage] = useState<Picked>(null);
  const [fit, setFit] = useState(true);
  const [size, setSize] = useState('');
  const [error, setError] = useState('');

  const importImage = async () => {
    setError('');
    try {
      const picked = await (window as unknown as { visuaImport: () => Promise<Picked> }).visuaImport();
      if (picked) { setSize(''); setImage(picked); }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <h2>Live preview</h2>
      <div className="preview-bar">
        <button onClick={importImage}>Import image</button>
        <button onClick={() => setFit(true)} aria-pressed={fit} disabled={!image}>Fit</button>
        <button onClick={() => setFit(false)} aria-pressed={!fit} disabled={!image}>100%</button>
        {image && <code>{image.path} {size}</code>}
      </div>
      {error && <p role="alert" className="preview-error">{error}</p>}
      {image ? (
        <div className="canvas">
          <img className={fit ? 'fit' : ''} src={image.url} alt={image.path}
            onLoad={(e) => setSize(`(${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight})`)}
            onError={() => setError('This image could not be displayed.')} />
        </div>
      ) : <p className="empty">Import an image to preview it here.</p>}
    </>
  );
}
