import type { DecisionRecord, TimelineEntry } from './types';

export type ConsequenceFilter = 'all' | TimelineEntry['tone'];

export interface DecisionMapNode {
  id: string;
  turn: number;
  monthLabel: string;
  title: string;
  choiceLabel: string;
  summary: string;
  tone: TimelineEntry['tone'];
  consequenceTags: string[];
}

export const deriveDecisionMap = (
  history: DecisionRecord[],
  filter: ConsequenceFilter = 'all',
  limit = 10,
): DecisionMapNode[] =>
  history
    .filter((entry) => filter === 'all' || entry.tone === filter)
    .slice(0, limit)
    .map((entry) => ({
      id: `${entry.turn}-${entry.eventId}-${entry.choiceId}`,
      turn: entry.turn,
      monthLabel: entry.monthLabel,
      title: entry.eventTitle,
      choiceLabel: entry.choiceLabel,
      summary: entry.summary,
      tone: entry.tone,
      consequenceTags: entry.consequenceTags,
    }));

