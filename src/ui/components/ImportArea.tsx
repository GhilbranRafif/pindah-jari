import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { capoInLine, parseChordText, withSourceCapo, type Song } from '../../core/parser';
import type { SongSource } from '../../storage/db';
import { UgDialog } from './UgDialog';

interface Props {
  onImported: (song: Song, source: SongSource, fileName?: string) => void;
  /** Tampilan besar untuk layar kosong; ringkas untuk di header. */
  variant: 'hero' | 'compact';
}

async function readPdf(file: File): Promise<Song> {
  const { importPdfFile } = await import('../pdf'); // pdf.js dimuat saat dibutuhkan
  return importPdfFile(file);
}

export function ImportArea({ onImported, variant }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const ugDialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [text, setText] = useState('');
  /** Capo lembar pilihan pengguna; null = ikut keterangan capo di teks (atau tanpa capo). */
  const [capo, setCapo] = useState<number | null>(null);
  const textCapo = text.split(/\r?\n/).map(capoInLine).find((c) => c !== null) ?? null;
  const sheetCapo = capo ?? textCapo ?? 0;

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError(`${file.name} bukan PDF. Pilih file PDF lembar chord, atau tempel teksnya.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const song = await readPdf(file);
      if (song.sections.length === 0) {
        setError(`Tidak ada lirik atau chord yang terbaca di ${file.name}. Coba tempel teksnya.`);
        return;
      }
      onImported(song, 'pdf', file.name);
    } catch (e) {
      setError(`PDF tidak bisa dibaca (${(e as Error).message}). Coba tempel teksnya.`);
    } finally {
      setBusy(false);
    }
  }

  /** Lagu karangan sendiri (scripts/make-fixture.mjs), untuk mencoba aplikasi tanpa punya lembar chord. */
  async function openSample() {
    const name = 'lagu-contoh.pdf';
    try {
      const res = await fetch(import.meta.env.BASE_URL + name);
      if (!res.ok) throw new Error(`status ${res.status}`);
      await onFile(new File([await res.blob()], name, { type: 'application/pdf' }));
    } catch {
      setError('Lagu contoh tidak bisa dimuat. Periksa koneksi internet, lalu coba lagi.');
    }
  }

  // PDF yang diseret ke mana pun di jendela diimpor, bukan dibuka browser (yang membuat
  // aplikasi tertinggal). Zona hero menangani drop-nya sendiri (defaultPrevented).
  const onFileRef = useRef(onFile);
  onFileRef.current = onFile;
  useEffect(() => {
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented || !hasFiles(e)) return;
      e.preventDefault();
      void onFileRef.current(e.dataTransfer?.files[0]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  const pasteDialog = (
    <dialog ref={dialog} className="paste-dialog" aria-label="Tempel teks lagu">
      <form
        method="dialog"
        onSubmit={() => {
          if (!text.trim()) return;
          const song = parseChordText(text, { title, artist });
          onImported({ ...withSourceCapo(song, sheetCapo), sourceCapo: sheetCapo }, 'teks');
          setText('');
          setCapo(null);
          setTitle('');
          setArtist('');
        }}
      >
        <h2>Tempel teks lagu</h2>
        <p className="quiet">Format chord di atas lirik, seperti di halaman Ultimate Guitar.</p>
        <div className="pair">
          <label>
            Judul
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Artis
            <input value={artist} onChange={(e) => setArtist(e.target.value)} />
          </label>
        </div>
        <label>
          Teks
          <textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </label>
        <label className="capo-ask">
          Lembar ini memakai capo
          <select value={sheetCapo} onChange={(e) => setCapo(Number(e.target.value))}>
            <option value={0}>tanpa capo</option>
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                capo {i + 1}
              </option>
            ))}
          </select>
          <small>{capo === null && textCapo !== null ? 'terbaca dari teks' : 'lihat keterangan capo di lembar aslinya'}</small>
        </label>
        <div className="actions">
          <button type="button" className="ghost-btn" onClick={() => dialog.current?.close()}>
            Batal
          </button>
          <button type="submit" className="primary">
            Simpan lagu
          </button>
        </div>
      </form>
    </dialog>
  );

  const fileInput = (
    <input
      type="file"
      accept="application/pdf,.pdf"
      className="visually-hidden"
      aria-label="Pilih PDF"
      onChange={(e) => {
        void onFile(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  if (variant === 'compact') {
    return (
      <div className="import-compact">
        <button className="primary" onClick={() => ugDialog.current?.showModal()}>
          Dari Ultimate Guitar
        </button>
        <label className="ghost-btn file-btn">
          {fileInput}
          {busy ? 'Membaca PDF…' : 'Impor PDF'}
        </label>
        <button className="ghost-btn" onClick={() => dialog.current?.showModal()}>
          Tempel teks
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {pasteDialog}
        <UgDialog dialog={ugDialog} />
      </div>
    );
  }

  return (
    <div
      className={`dropzone${dragging ? ' over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void onFile(e.dataTransfer.files[0]);
      }}
    >
      <div className="hero-strings" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <p className="hero-kicker">Main gitar tanpa jari tersandung</p>
      <h1>Bawa lagu favoritmu</h1>
      <p className="hero-lead">
        Kirim lagu langsung dari halaman Ultimate Guitar dengan satu klik. Pindah Jari memilih satu bentuk untuk tiap chord
        supaya perpindahan jarimu paling ringan, lalu mengajakmu main bareng lirik yang bergulir.
      </p>
      <div className="actions">
        <button className="primary" onClick={() => ugDialog.current?.showModal()}>
          Ambil dari Ultimate Guitar
        </button>
      </div>
      <p className="hero-alt">
        Punya lembar sendiri?{' '}
        <label className="link-btn">
          {fileInput}
          {busy ? 'Membaca PDF…' : 'Pilih PDF'}
        </label>
        ,{' '}
        <button className="link-btn" onClick={() => dialog.current?.showModal()}>
          tempel teks
        </button>
        , atau seret PDF ke sini.
        <br />
        Belum punya?{' '}
        <button className="link-btn" disabled={busy} onClick={() => void openSample()}>
          Coba lagu contoh
        </button>
      </p>
      <ol className="hero-steps">
        <li>
          <b>Kirim</b> lagu dari Ultimate Guitar
        </li>
        <li>
          <b>Pilih</b> bentuk termudah
        </li>
        <li>
          <b>Main</b> mengikuti tempo
        </li>
      </ol>
      <p className="quiet small">Lagu disimpan di laptop ini saja.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {pasteDialog}
      <UgDialog dialog={ugDialog} />
    </div>
  );
}
