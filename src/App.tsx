import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Cpu,
  Headphones,
  Languages,
  Moon,
  Sliders,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { ReleaseNotesAutoPopup, ReleaseNotesModal } from './components/ReleaseNotesModal';
import { RELEASES } from './content/releases';
import { I18nProvider, type Locale } from './core/i18n';
import { latestRelease } from './core/releaseNotes';
import { INIT_PATCH, type SynthPatch } from './core/patch';
import { decodePatch } from './core/patchStorage';
import {
  loadDojoState,
  recordExerciseAttempt,
  saveDojoState,
  toggleLessonDone,
  type DojoState,
} from './core/progressStore';
import { HardwareScreen } from './screens/HardwareScreen';
import { LabScreen } from './screens/LabScreen';
import { LearnScreen } from './screens/LearnScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ReplicaScreen } from './screens/ReplicaScreen';
import { TodayScreen, type NavTab } from './screens/TodayScreen';

const NAV_ITEMS: { id: NavTab; labelEs: string; labelEn: string; icon: typeof Calendar }[] = [
  { id: 'today', labelEs: 'Hoy', labelEn: 'Today', icon: Calendar },
  { id: 'lab', labelEs: 'Laboratorio', labelEn: 'Synth Lab', icon: Sliders },
  { id: 'replica', labelEs: 'Replicar', labelEn: 'Match Tone', icon: Headphones },
  { id: 'hardware', labelEs: 'Sintes reales', labelEn: 'Real Synths', icon: Cpu },
  { id: 'learn', labelEs: 'Aprender', labelEn: 'Learn', icon: BookOpen },
  { id: 'progress', labelEs: 'Progreso', labelEn: 'Progress', icon: TrendingUp },
];

export default function App() {
  const [state, setState] = useState<DojoState>(loadDojoState);
  const [sharedPatch] = useState(() => {
    const encoded = new URLSearchParams(window.location.search).get('patch');
    return encoded ? decodePatch(encoded) : null;
  });
  const [tab, setTab] = useState<NavTab>(sharedPatch ? 'lab' : 'today');
  const [labPatch, setLabPatch] = useState<SynthPatch>(() => sharedPatch ?? { ...INIT_PATCH });
  const [pendingExerciseId, setPendingExerciseId] = useState<string | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const currentVersion = latestRelease(RELEASES)?.version ?? '0.2.0';

  useEffect(() => {
    // The shared patch is loaded once: drop it from the URL so a reload keeps the Lab's later changes.
    const url = new URL(window.location.href);
    if (!url.searchParams.has('patch')) return;
    url.searchParams.delete('patch');
    window.history.replaceState(window.history.state, '', url);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.lang = state.locale;
    saveDojoState(state);
  }, [state]);

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const setLocale = (locale: Locale) => {
    setState((prev) => ({ ...prev, locale }));
  };

  const t = (es: string, en: string) => (state.locale === 'en' ? en : es);

  const openExercise = (exerciseId: string) => {
    setPendingExerciseId(exerciseId);
    setTab('replica');
  };

  const tryPatchInLab = (patch: SynthPatch) => {
    setLabPatch({ ...patch });
    setTab('lab');
  };

  return (
    <I18nProvider locale={state.locale} onChange={setLocale}>
      <div className="shell">
        <aside className="sidebar" aria-label={t('Navegación principal', 'Main navigation')}>
          <div className="brand">
            <div className="brand-mark">
              <img src="./logo.svg" alt="SynthDojo" width={28} height={28} style={{ display: 'block' }} />
            </div>
            <div>
              <div className="brand-name">SynthDojo</div>
              <div className="brand-tag">{t('Oído & Síntesis', 'Ear & Synthesis')}</div>
            </div>
          </div>

          <nav className="nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const label = state.locale === 'en' ? item.labelEn : item.labelEs;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${tab === item.id ? 'active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <button
              type="button"
              className="nav-item"
              onClick={() => setChangelogOpen(true)}
            >
              <Sparkles size={17} />
              <span>{t(`Novedades · v${currentVersion}`, `What’s new · v${currentVersion}`)}</span>
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => setLocale(state.locale === 'es' ? 'en' : 'es')}
            >
              <Languages size={17} />
              <span>{state.locale === 'es' ? 'English (EN)' : 'Español (ES)'}</span>
            </button>
            <button type="button" className="nav-item" onClick={toggleTheme}>
              {state.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              <span>
                {state.theme === 'dark'
                  ? t('Tema papel claro', 'Light bone theme')
                  : t('Tema estudio oscuro', 'Dark studio theme')}
              </span>
            </button>
          </div>
        </aside>

        <main className="main-area">
          {tab === 'today' && (
            <TodayScreen
              state={state}
              onNavigate={setTab}
              onOpenExercise={openExercise}
            />
          )}
          {tab === 'lab' && <LabScreen patch={labPatch} onPatchChange={setLabPatch} />}
          {tab === 'replica' && (
            <ReplicaScreen
              state={state}
              initialExerciseId={pendingExerciseId}
              onClearInitial={() => setPendingExerciseId(null)}
              onRecordAttempt={(id, score, passed, xp) =>
                setState((prev) => recordExerciseAttempt(prev, id, score, passed, xp))
              }
            />
          )}
          {tab === 'hardware' && <HardwareScreen onTryInLab={tryPatchInLab} />}
          {tab === 'learn' && (
            <LearnScreen
              state={state}
              onTryInLab={tryPatchInLab}
              onToggleDone={(lessonId) => setState((prev) => toggleLessonDone(prev, lessonId))}
            />
          )}
          {tab === 'progress' && (
            <ProgressScreen state={state} onOpenExercise={openExercise} onImportState={setState} />
          )}

          <footer className="app-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                {t('SYNTHDOJO · OÍDO & SÍNTESIS', 'SYNTHDOJO · EAR & SYNTHESIS')}
              </span>
              <button
                type="button"
                className="chip"
                onClick={() => setChangelogOpen(true)}
                title={t('Ver novedades e historial de versiones', 'View what’s new and version history')}
              >
                v{currentVersion}
              </button>
              <button
                type="button"
                className="chip"
                onClick={() => setLocale(state.locale === 'es' ? 'en' : 'es')}
                title={t('Cambiar idioma', 'Switch language')}
              >
                {state.locale === 'es' ? 'EN' : 'ES'}
              </button>
            </div>
            <a
              href="https://srm.continuousdisintegration.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="powered-link"
            >
              <span>POWERED BY</span>
              <strong>SRM LABS</strong>
              <ArrowUpRight size={14} />
            </a>
          </footer>
        </main>

        <nav className="mobile-nav" aria-label={t('Navegación móvil', 'Mobile navigation')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const label = state.locale === 'en' ? item.labelEn : item.labelEs;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
        <ReleaseNotesAutoPopup />
        <ReleaseNotesModal
          visible={changelogOpen}
          initialView="history"
          onClose={() => setChangelogOpen(false)}
        />
      </div>
    </I18nProvider>
  );
}
