import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Cpu,
  Headphones,
  Moon,
  Sliders,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { INIT_PATCH, type SynthPatch } from './core/patch';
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

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Calendar }[] = [
  { id: 'today', label: 'Hoy', icon: Calendar },
  { id: 'lab', label: 'Laboratorio', icon: Sliders },
  { id: 'replica', label: 'Replicar', icon: Headphones },
  { id: 'hardware', label: 'Sintes reales', icon: Cpu },
  { id: 'learn', label: 'Aprender', icon: BookOpen },
  { id: 'progress', label: 'Progreso', icon: TrendingUp },
];

export default function App() {
  const [state, setState] = useState<DojoState>(loadDojoState);
  const [tab, setTab] = useState<NavTab>('today');
  const [labPatch, setLabPatch] = useState<SynthPatch>({ ...INIT_PATCH });
  const [pendingExerciseId, setPendingExerciseId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    saveDojoState(state);
  }, [state]);

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const openExercise = (exerciseId: string) => {
    setPendingExerciseId(exerciseId);
    setTab('replica');
  };

  const tryPatchInLab = (patch: SynthPatch) => {
    setLabPatch({ ...patch });
    setTab('lab');
  };

  return (
    <div className="shell">
      {/* Barra lateral de escritorio (estilo BassDojo) */}
      <aside className="sidebar" aria-label="Navegación principal">
        <div className="brand">
          <div className="brand-mark">
            <img src="./logo.svg" alt="" width="30" height="30" />
          </div>
          <div>
            <div className="brand-name">SynthDojo</div>
            <div className="brand-tag">Oído &amp; Síntesis</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="nav-item" onClick={toggleTheme}>
            {state.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            <span>{state.theme === 'dark' ? 'Tema papel claro' : 'Tema estudio oscuro'}</span>
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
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
          <ProgressScreen state={state} onOpenExercise={openExercise} />
        )}

        <footer className="app-footer">
          <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
            SYNTHDOJO · OÍDO &amp; SÍNTESIS
          </span>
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

      {/* Navegación inferior en móvil */}
      <nav className="mobile-nav" aria-label="Navegación móvil">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
