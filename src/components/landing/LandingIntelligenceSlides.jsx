import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Users,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

// Property label and person names stay in English (addresses/illustrative content),
// only the surrounding UI words + example content text are translated.
const MOCK = {
  property: 'Family of 4 — 123 Maple St.',
  decisionMakers: [
    { id: '1', name: 'Sarah Thompson', readinessKey: 'viz.readiness.ready', influencePercent: 54, isPrimary: true },
    { id: '2', name: 'Mike Thompson', readinessKey: 'viz.readiness.evaluating', influencePercent: 46, isPrimary: false },
  ],
  unresolvedTopics: [
    { id: '1', titleKey: 'viz.title.unresolved1', daysPending: 5, ballHolder: 'Mike', nextResponder: 'Mike' },
    { id: '2', titleKey: 'viz.title.unresolved2', daysPending: 3, ballHolder: 'Mike', nextResponderKey: 'viz.mikeOrRealtor' },
  ],
  obstacles: [
    { id: '1', titleKey: 'viz.obstacle1.title', descKey: 'viz.obstacle1.desc' },
    { id: '2', titleKey: 'viz.obstacle2.title', descKey: 'viz.obstacle2.desc' },
  ],
  decisionsMade: [
    { id: '1', titleKey: 'viz.decision1.title', conclusionKey: 'viz.decision1.conclusion', compromiseKey: 'viz.decision1.compromise' },
    { id: '2', titleKey: 'viz.decision2.title', conclusionKey: 'viz.decision2.conclusion', compromiseKey: null },
  ],
  ballHolder: { name: 'Mike', actionKey: 'viz.ballHolder.action', daysPending: 5 },
  realtorActionKey: 'viz.realtorAction',
};

function SlideFrame({ label, children, accent = '#1A1A2E' }) {
  return (
    <div className="rounded-3xl overflow-hidden border border-black/5 shadow-xl bg-[#F5F0E8]">
      <div className="px-6 pt-5 pb-4 border-b border-black/5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
          <p className="font-semibold text-gray-700 text-sm mt-0.5">{MOCK.property}</p>
        </div>
        <span
          className="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold text-white"
          style={{ background: accent }}
        >
          <LiveBadge accent={accent} />
        </span>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function LiveBadge({ accent }) {
  const { t } = useI18n();
  void accent;
  return <>{t('viz.live')}</>;
}

export function DecisionMakersVisual() {
  const { t } = useI18n();
  return (
    <SlideFrame label={t('viz.frame.decisionMakers')} accent="#6b3fa0">
      <div className="space-y-3">
        {MOCK.decisionMakers.map((maker) => (
          <div
            key={maker.id}
            className={`rounded-2xl p-4 ${maker.isPrimary ? 'bg-white border-2 border-purple-200' : 'bg-white/70 border border-black/5'}`}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-purple-100 flex items-center justify-center">
                  <Users className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{maker.name}</p>
                  <p className="text-xs text-gray-500">{t(maker.readinessKey)}</p>
                </div>
              </div>
              <span className="text-lg font-bold text-purple-600">{maker.influencePercent}%</span>
            </div>
            <div className="h-2 rounded-full bg-purple-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-purple-500"
                style={{ width: `${maker.influencePercent}%` }}
              />
            </div>
            {maker.isPrimary && (
              <p className="text-[10px] font-bold uppercase tracking-wider text-purple-500 mt-2">
                {t('viz.primaryInfluence')}
              </p>
            )}
          </div>
        ))}
      </div>
    </SlideFrame>
  );
}

export function UnresolvedTopicsVisual() {
  const { t } = useI18n();
  return (
    <SlideFrame label={t('viz.frame.unresolved')} accent="#D97706">
      <div className="space-y-3">
        {MOCK.unresolvedTopics.map((topic) => (
          <div key={topic.id} className="rounded-2xl bg-white border border-amber-200/80 p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-gray-800">{t(topic.titleKey)}</p>
              <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-1 rounded-full">
                <Clock className="w-3 h-3" />
                {topic.daysPending}{t('viz.daySuffix')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
              <div className="rounded-lg bg-amber-50/80 px-3 py-2">
                <p className="text-gray-400">{t('viz.ballWith')}</p>
                <p className="font-semibold text-gray-700 mt-0.5">{topic.ballHolder}</p>
              </div>
              <div className="rounded-lg bg-amber-50/80 px-3 py-2">
                <p className="text-gray-400">{t('viz.nextToRespond')}</p>
                <p className="font-semibold text-gray-700 mt-0.5">
                  {topic.nextResponderKey ? t(topic.nextResponderKey) : topic.nextResponder}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </SlideFrame>
  );
}

export function ObstaclesVisual() {
  const { t } = useI18n();
  return (
    <SlideFrame label={t('viz.frame.obstacles')} accent="#EA580C">
      <div className="space-y-3">
        {MOCK.obstacles.map((obstacle) => (
          <div key={obstacle.id} className="rounded-2xl bg-white border border-orange-200 p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-orange-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-800 text-sm">{t(obstacle.titleKey)}</p>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">{t(obstacle.descKey)}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </SlideFrame>
  );
}

export function DecisionsMadeVisual() {
  const { t } = useI18n();
  return (
    <SlideFrame label={t('viz.frame.decisions')} accent="#059669">
      <div className="space-y-3">
        {MOCK.decisionsMade.map((decision) => (
          <div key={decision.id} className="rounded-2xl bg-white border border-emerald-200 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-gray-800 text-sm">{t(decision.titleKey)}</p>
                <p className="text-xs text-gray-600 mt-1">{t(decision.conclusionKey)}</p>
                {decision.compromiseKey && (
                  <p className="text-xs text-emerald-700/80 mt-2 italic">{t(decision.compromiseKey)}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </SlideFrame>
  );
}

export function BallHolderVisual() {
  const { t } = useI18n();
  return (
    <SlideFrame label={t('viz.frame.ball')} accent="#1A1A2E">
      <div className="space-y-4">
        <div className="rounded-2xl border-2 border-pink-300 bg-pink-50 p-6 text-center">
          <CircleDot className="w-8 h-8 text-pink-500 mx-auto mb-3" />
          <p className="text-3xl font-bold text-gray-800">{MOCK.ballHolder.name}</p>
          <p className="text-sm text-gray-600 mt-2">{t(MOCK.ballHolder.actionKey)}</p>
          <div className="mt-4 inline-flex px-4 py-2 rounded-full text-white text-sm font-bold bg-pink-500">
            {t('viz.actionNeeded')} · {MOCK.ballHolder.daysPending}{t('viz.daySuffix')} {t('viz.pending')}
          </div>
        </div>
        <div className="rounded-xl border border-pink-200 bg-white/80 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-pink-500 mb-1">{t('viz.suggestedMove')}</p>
          <p className="text-sm text-gray-700">{t(MOCK.realtorActionKey)}</p>
        </div>
      </div>
    </SlideFrame>
  );
}