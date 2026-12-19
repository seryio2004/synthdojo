import { AKAI_BANKS, knobCaption, type AkaiBank } from '../core/midiProfiles';
import type { PatchSection } from '../core/scoring';
import { useI18n } from '../core/i18n';

type Props = {
  page: AkaiBank;
  onChange: (page: AkaiBank) => void;
  activeSections?: readonly PatchSection[];
};

/**
 * The one place to choose what K1–K8 do. Each page shows its eight knobs laid out like the Akai
 * (K1–K4 on top, K5–K8 below), so you can see what a page does before choosing it.
 */
export function AkaiKnobPages({ page, onChange, activeSections }: Props) {
  const { locale, t } = useI18n();
  return (
    <div className="knob-pages">
      <div className="knob-pages-head">
        <strong>{t('¿Qué hacen las perillas K1–K8?', 'What do knobs K1–K8 do?')}</strong>
        <small>{t('En el Akai: pulsa PROG CHANGE y luego PAD 1, 2 o 3', 'On the Akai: press PROG CHANGE, then PAD 1, 2 or 3')}</small>
      </div>
      <div className="knob-pages-list" role="radiogroup" aria-label={t('Página de perillas', 'Knob page')}>
        {AKAI_BANKS.map((item, index) => {
          const selected = item.id === page;
          return (
            <button key={item.id} type="button" role="radio" aria-checked={selected}
              className={`knob-page ${selected ? 'is-active' : ''}`} onClick={() => onChange(item.id)}>
              <span className="knob-page-title"><b>{index + 1}</b> {t(item.es, item.en)}</span>
              <span className="knob-page-knobs">
                {item.knobs.map((knob, k) => (
                  <span key={k} className={activeSections && !activeSections.includes(knob.section) ? 'is-off' : ''}>
                    {knobCaption(knob, locale)}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
