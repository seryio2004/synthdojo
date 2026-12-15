import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Ear, RotateCcw } from 'lucide-react';
import { synthEngine } from '../../audio/synthEngine';
import { createEarTrainingRound } from '../../core/earTraining';
import { useI18n } from '../../core/i18n';

export function EarTraining({ onBack }: { onBack: () => void }) {
  const { locale, t } = useI18n();
  const [questions, setQuestions] = useState(createEarTrainingRound);
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [heard, setHeard] = useState(false);
  // Ref guards rapid repeated clicks before React commits the answer.
  const answered = useRef(false);
  useEffect(() => () => synthEngine.stopPhrase(), []);
  const question = questions[index];
  const score = answers.filter((answer, i) => answer === questions[i].answer).length;
  const prompts = {
    wave: t('¿Qué forma de onda escuchas?', 'Which waveform do you hear?'),
    filter: t('¿Qué tipo de filtro escuchas?', 'Which filter type do you hear?'),
    resonance: t('¿Qué nivel de resonancia escuchas?', 'What resonance level do you hear?'),
    lfo: t('¿A qué velocidad se mueve el LFO?', 'How fast is the LFO?'),
  };
  const restart = () => {
    synthEngine.stopPhrase();
    setQuestions(createEarTrainingRound());
    setAnswers([]);
    setIndex(0);
    setHeard(false);
    answered.current = false;
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div><button type="button" className="btn btn-sm" onClick={onBack}><ArrowLeft size={15} /> {t('Todos los retos', 'All challenges')}</button></div>
      <h1 className="title">{t('Ear Training rápido', 'Quick ear training')}</h1>
      {index === questions.length ? (
        <section className="panel" aria-live="polite">
          <h2 className="h2">{t('Ronda completada', 'Round complete')}</h2>
          <p className="mono" style={{ fontSize: 30 }}>{score} / {questions.length} · {score * 10}%</p>
          <p className="subtitle">{t('Cada escucha afina tu oído. Prueba otra ronda para seguir practicando.', 'Every listen trains your ear. Try another round to keep practicing.')}</p>
          <button type="button" className="btn btn-primary" onClick={restart}><RotateCcw size={16} /> {t('Nueva ronda', 'New round')}</button>
        </section>
      ) : (
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span className="legend">{t('Pregunta', 'Question')} {index + 1} / {questions.length} · {score} {t('aciertos', 'correct')}</span>
          <progress value={index} max={questions.length} aria-label={t('Progreso de la ronda', 'Round progress')} style={{ width: '100%', accentColor: 'var(--accent)' }} />
          <h2 className="h2">{prompts[question.category]}</h2>
          <div><button type="button" className="btn btn-primary" onClick={() => {
            synthEngine.playPhrase(question.phrase, question.patch);
            setHeard(true);
          }}><Ear size={16} /> {heard ? t('Volver a escuchar', 'Listen again') : t('Escuchar tono', 'Listen to tone')}</button></div>
          <div className="chip-row">
            {question.options.map((option) => (
              <button key={option.id} type="button" className="btn" disabled={!heard || answers[index] !== undefined}
                style={{ borderColor: answers[index] !== undefined && option.id === question.answer ? 'var(--success)' : undefined }}
                onClick={() => {
                  if (answered.current) return;
                  answered.current = true;
                  setAnswers((previous) => [...previous, option.id]);
                }}>{option[locale]}</button>
            ))}
          </div>
          {answers[index] !== undefined && (
            <div role="status">
              <p>{answers[index] === question.answer ? t('¡Correcto!', 'Correct!') : t('Sigue practicando. Respuesta correcta: ', 'Keep practicing. Correct answer: ')}
                {answers[index] !== question.answer && question.options.find((option) => option.id === question.answer)?.[locale]}</p>
              <button type="button" className="btn btn-soft" onClick={() => {
                synthEngine.stopPhrase();
                setIndex((previous) => previous + 1);
                setHeard(false);
                answered.current = false;
              }}>{index === questions.length - 1 ? t('Ver resultado', 'See results') : t('Siguiente pregunta', 'Next question')}</button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
