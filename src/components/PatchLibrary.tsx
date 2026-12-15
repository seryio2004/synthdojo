import { useRef, useState } from 'react';
import { useI18n } from '../core/i18n';
import type { SynthPatch } from '../core/patch';
import {
  deletePatch, encodePatch, exportPatch, importPatch, loadSavedPatches, renamePatch, savePatch,
} from '../core/patchStorage';

export function PatchLibrary({ patch, activeId, onLoad }: {
  patch: SynthPatch;
  activeId: string;
  onLoad: (id: string, patch: SynthPatch) => void;
}) {
  const { t } = useI18n();
  const [saved, setSaved] = useState(loadSavedPatches);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [shareLink, setShareLink] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const active = saved.find((entry) => entry.id === activeId);
  const trimmedName = name.trim();

  const persist = (action: 'save' | 'rename' | 'delete') => {
    try {
      if (action === 'save' && trimmedName) {
        const entries = savePatch(trimmedName, patch);
        setSaved(entries);
        onLoad(entries[entries.length - 1].id, patch);
        setMessage(t('Preset guardado.', 'Preset saved.'));
      } else if (active && action === 'rename' && trimmedName) {
        setSaved(renamePatch(active.id, trimmedName));
        setMessage(t('Preset renombrado.', 'Preset renamed.'));
      } else if (active && action === 'delete') {
        setSaved(deletePatch(active.id));
        setName('');
        setMessage(t('Preset eliminado.', 'Preset deleted.'));
      }
    } catch {
      setMessage(t('No se pudieron guardar los cambios en este navegador.', 'Changes could not be saved in this browser.'));
    }
  };

  const readFile = async (file: File) => {
    try {
      const imported = file.size <= 4096 ? importPatch(await file.text()) : null;
      if (imported) {
        onLoad('custom', imported);
        setName(file.name.replace(/\.json$/i, '').slice(0, 60));
        setMessage(t('Patch importado.', 'Patch imported.'));
        return;
      }
    } catch {
      // La lectura del archivo puede fallar además de la validación del JSON.
    }
    setMessage(t('El archivo no contiene un patch válido.', 'The file does not contain a valid patch.'));
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportPatch(patch)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'synthdojo-patch.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('patch', encodePatch(patch));
    try {
      await navigator.clipboard.writeText(url.href);
      setShareLink('');
      setMessage(t('Enlace copiado.', 'Link copied.'));
    } catch {
      setShareLink(url.href);
      setMessage(t('Selecciona el enlace para copiarlo manualmente.', 'Select the link to copy it manually.'));
    }
  };

  return (
    <section className="panel-tight lab-controls" aria-label={t('Mis patches', 'My patches')}>
      <span className="legend">{t('Mis patches', 'My patches')}</span>
      <div className="chip-row">
        {saved.map((entry) => (
          <button key={entry.id} type="button" className={`chip ${entry.id === activeId ? 'active' : ''}`}
            aria-pressed={entry.id === activeId}
            onClick={() => {
              onLoad(entry.id, entry.patch);
              setName(entry.name);
              setMessage('');
            }}>
            {entry.name}
          </button>
        ))}
      </div>
      <div className="lab-control-row">
        <input className="sunken lab-field" value={name} onChange={(event) => setName(event.target.value)}
          maxLength={60} placeholder={t('Nombre del preset', 'Preset name')}
          aria-label={t('Nombre del preset', 'Preset name')} />
        <button type="button" className="btn btn-primary" disabled={!trimmedName} onClick={() => persist('save')}>
          {t('Guardar como nuevo', 'Save as new')}
        </button>
        <button type="button" className="btn" disabled={!active || !trimmedName || active.name === trimmedName}
          onClick={() => persist('rename')}>{t('Renombrar', 'Rename')}</button>
        <button type="button" className="btn" disabled={!active} onClick={() => persist('delete')}>
          {t('Eliminar', 'Delete')}
        </button>
      </div>
      <div className="lab-control-row">
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void readFile(file);
        }} />
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>{t('Importar JSON', 'Import JSON')}</button>
        <button type="button" className="btn" onClick={download}>{t('Exportar JSON', 'Export JSON')}</button>
        <button type="button" className="btn" onClick={copyLink}>{t('Copiar enlace', 'Copy link')}</button>
      </div>
      {message && <small role="status">{message}</small>}
      {shareLink && <input className="sunken lab-field" aria-label={t('Enlace al patch', 'Patch link')}
        value={shareLink} readOnly onFocus={(event) => event.target.select()} />}
    </section>
  );
}
