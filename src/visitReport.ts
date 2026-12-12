import { timelineEntries, validWindow, windowLabel, withinWindow } from './records'
import type { DateWindow, Journal, Question, TimelineEntry } from './records'

export interface ReportSelection {
  dates: DateWindow
  includeUnknown: boolean
  excludedEntries: ReadonlySet<string>
  excludedQuestions: ReadonlySet<string>
  demo: boolean
}

export interface VisitReport {
  title: string
  range: string
  dated: TimelineEntry[]
  undated: TimelineEntry[]
  questions: Question[]
}

export function questionsInOrder(questions: Question[]) {
  return [...questions].sort((a, b) => b.editedAt.localeCompare(a.editedAt) || a.id.localeCompare(b.id))
}

export function eligibleEntries(journal: Journal, dates: DateWindow) {
  const entries = timelineEntries(journal)
  return {
    dated: validWindow(dates) ? entries.filter(({ event }) =>
      event.observedDate.precision !== 'unknown' && withinWindow(event.observedDate, dates),
    ) : [],
    undated: entries.filter(({ event }) => event.observedDate.precision === 'unknown'),
  }
}

export function buildVisitReport(
  eligible: ReturnType<typeof eligibleEntries>,
  questions: Question[],
  selection: ReportSelection,
): VisitReport {
  const included = ({ event }: TimelineEntry) => !selection.excludedEntries.has(event.id)
  return {
    title: selection.demo ? 'Fictional demo visit summary' : 'Eczema visit summary',
    range: windowLabel(selection.dates),
    dated: eligible.dated.filter(included),
    undated: selection.includeUnknown ? eligible.undated.filter(included) : [],
    questions: questionsInOrder(questions).filter(({ id }) => !selection.excludedQuestions.has(id)),
  }
}
