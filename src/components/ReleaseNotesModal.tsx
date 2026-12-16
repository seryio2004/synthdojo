import { useEffect, useState } from 'react';
import { ArrowLeft, History, Sparkles, X } from 'lucide-react';
import { RELEASES, type Release, type ReleaseChange, type ReleaseChangeType } from '../content/releases';
import { useI18n } from '../core/i18n';
import {
  RELEASE_CHANGE_TYPES,
  RELEASE_SEEN_KEY,
  filterReleasesByType,
  formatReleaseDate,
  latestRelease,
  releaseChangeTypeLabel,
  shouldShowReleaseNotes,
  type ReleaseChangeFilter,
} from '../core/releaseNotes';

export type ReleaseNotesView = 'latest' | 'history';

function changeBadgeStyle(type: ReleaseChangeType) {
  if (type === 'feature') {
    return { background: 'var(--success-soft)', color: 'var(--success)', borderColor: 'var(--success)' };
  }
  if (type === 'improvement') {
    return { background: 'var(--info-soft)', color: 'var(--info)', borderColor: 'var(--info)' };
  }
  return { background: 'var(--warning-soft)', color: 'var(--warning)', borderColor: 'var(--warning)' };
}

function ChangeRow({ change }: { change: ReleaseChange }) {
  const { locale, t } = useI18n();
  return (
    <div className="rn-change-item">
      <span className="badge" style={changeBadgeStyle(change.type)}>
        {releaseChangeTypeLabel(change.type, locale)}
      </span>
      <p className="rn-change-text">{t(change.es, change.en)}</p>
    </div>
  );
}

function ReleaseBlock({ release, isCurrent, isFirst }: { release: Release; isCurrent: boolean; isFirst: boolean }) {
  const { locale, t } = useI18n();
  return (
    <section className={`rn-release-block ${isFirst ? 'first' : ''}`}>
      <div className="rn-release-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="mono rn-version-tag">v{release.version}</span>
          {isCurrent && (
            <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
              {t('Actual', 'Current')}
            </span>
          )}
        </div>
        <span className="mono rn-date">{formatReleaseDate(release.date, locale)}</span>
      </div>
      <div className="rn-changes-list">
        {release.changes.map((change, idx) => (
          <ChangeRow key={`${release.version}-${idx}`} change={change} />
        ))}
      </div>
    </section>
  );
}

export function ReleaseNotesModal({
  visible,
  initialView = 'latest',
  onClose,
}: {
  visible: boolean;
  initialView?: ReleaseNotesView;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();
  const latest = latestRelease(RELEASES);
  const [view, setView] = useState<ReleaseNotesView>(initialView);
  const [filter, setFilter] = useState<ReleaseChangeFilter>('all');

  useEffect(() => {
    if (!visible) return;
    setView(initialView);
    setFilter('all');
  }, [visible, initialView]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  if (!visible || !latest) return null;

  const canGoBack = view === 'history' && initialView === 'latest';
  const filteredReleases = view === 'history' ? filterReleasesByType(RELEASES, filter) : [];
  const versionSummary =
    RELEASES.length === 1
      ? t(`1 versión · actual v${latest.version}`, `1 version · current v${latest.version}`)
      : t(
          `${RELEASES.length} versiones · actual v${latest.version}`,
          `${RELEASES.length} versions · current v${latest.version}`,
        );

  return (
    <div className="rn-backdrop" role="presentation" onClick={onClose}>
      <div
        className="rn-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rn-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="rn-header">
          <div className="rn-header-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {canGoBack ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={t('Volver a novedades', 'Back to what’s new')}
                  onClick={() => {
                    setView('latest');
                    setFilter('all');
                  }}
                >
                  <ArrowLeft size={15} />
                </button>
              ) : (
                <span className="rn-icon-badge" aria-hidden="true">
                  {view === 'latest' ? <Sparkles size={16} /> : <History size={16} />}
                </span>
              )}
              <h2 id="rn-dialog-title" className="h2" style={{ margin: 0 }}>
                {view === 'latest' ? t('Novedades de SynthDojo', 'What’s new in SynthDojo') : t('Historial de versiones', 'Version history')}
              </h2>
            </div>
            <button type="button" className="btn btn-sm" aria-label={t('Cerrar', 'Close')} onClick={onClose}>
              <X size={16} />
            </button>
          </div>

          {view === 'latest' ? (
            <div className="rn-meta-row">
              <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
                <span className="mono">v{latest.version}</span>
              </span>
              <span className="mono rn-date">
                {t('Actualizado el', 'Updated on')} {formatReleaseDate(latest.date, locale)}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="mono rn-date">{versionSummary}</span>
              <div className="chip-row" role="group" aria-label={t('Filtrar por tipo de cambio', 'Filter by change type')}>
                <button
                  type="button"
                  className={`chip ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  {t('Todos', 'All')}
                </button>
                {RELEASE_CHANGE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`chip ${filter === type ? 'active' : ''}`}
                    onClick={() => setFilter(type)}
                  >
                    {releaseChangeTypeLabel(type, locale)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </header>

        <div className="rn-body">
          {view === 'latest' ? (
            <div className="rn-changes-list">
              {latest.changes.map((change, idx) => (
                <ChangeRow key={`${latest.version}-${idx}`} change={change} />
              ))}
            </div>
          ) : filteredReleases.length === 0 ? (
            <p className="subtitle" style={{ margin: 0 }}>
              {t('No hay cambios de este tipo registrados.', 'No changes of this type recorded.')}
            </p>
          ) : (
            filteredReleases.map((release, idx) => (
              <ReleaseBlock
                key={release.version}
                release={release}
                isCurrent={release.version === latest.version}
                isFirst={idx === 0}
              />
            ))
          )}
        </div>

        <footer className="rn-footer">
          {view === 'latest' ? (
            <button type="button" className="btn btn-sm" onClick={() => setView('history')}>
              <History size={15} /> {t('Historial completo', 'Full history')}
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {t('Entendido', 'Got it')}
          </button>
        </footer>
      </div>
    </div>
  );
}

/**
 * Pop-up automático al entrar en la web cuando hay una versión nueva
 * que el usuario aún no ha visto en este navegador.
 */
export function ReleaseNotesAutoPopup() {
  const latest = latestRelease(RELEASES);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!latest) return;
    try {
      const seen = window.localStorage.getItem(RELEASE_SEEN_KEY);
      if (shouldShowReleaseNotes({ current: latest.version, seen })) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, [latest]);

  if (!latest || !visible) return null;

  const handleClose = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(RELEASE_SEEN_KEY, latest.version);
    } catch {
      // Ignore storage errors in private mode.
    }
  };

  return <ReleaseNotesModal visible initialView="latest" onClose={handleClose} />;
}
