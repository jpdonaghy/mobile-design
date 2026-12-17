/**
 * What the owner has to decide before this design becomes a spec. Each has what is known, the
 * ways to go, and the way the design is drawn (`drawn`), which is a suggestion and nothing
 * more. `picked` is the owner's, and is empty until he says.
 */
import type { GapId } from './catalog.ts';

export interface Decision {
  readonly id: string;
  readonly asks: string;
  readonly known: string;
  readonly options: readonly { readonly key: string; readonly text: string }[];
  /** The option the screens are drawn with. */
  readonly drawn: string;
  readonly why: string;
  /** Where on the bench it can be tried. */
  readonly tryIt?: string;
  readonly gaps?: readonly GapId[];
  /** Its card on the Decide page, by the id it has in specs/decisions.json. */
  readonly card?: string;
  readonly picked: string | null;
}

export const decisions: readonly Decision[] = [
  {
    id: 'D1',
    asks: 'Which lane, when a worker holds only some of a generation\'s operations?',
    known: 'The existing web app takes the new lane on any one of its operations. The domain wants all four. Nobody with only some has been seen.',
    options: [
      { key: 'a', text: 'All four, or the feature is off' },
      { key: 'b', text: 'Any one, as the existing web app' },
      { key: 'c', text: 'Read the lane, then let each action stand on its own operation' },
    ],
    drawn: 'a',
    why: 'It fails closed, and no real worker shows the other case. The screens already gate each action by its own permission, so moving to the third way later changes no screen.',
    gaps: [8],
    picked: null,
  },
  {
    id: 'D2',
    asks: 'How many coworkers may one request ask?',
    known: 'The server said from 1 to 50, for swap and for cover. The existing web app assumes 1 when it has not asked, and checks only on sending.',
    options: [
      { key: 'a', text: 'As many as the server says' },
      { key: 'b', text: 'One, for a first version' },
    ],
    drawn: 'a',
    why: 'The owner\'s ruling: many eligible coworkers at once, for cover and for swap, and who is eligible is the list the server gives. The first to accept takes it. The limit is held as people are added.',
    tryIt: 'Server, The most that may be asked',
    gaps: [1],
    picked: 'a',
  },
  {
    id: 'D3',
    asks: 'Is there a "reply by", and must it be given?',
    known: 'The existing web app shows a field for it. The real rules hold a window for it and mark the field hidden. The owner\'s ruling: the system sets the reply-by, a date and a time, from the employer\'s configuration and in some places from regulation. Whoever asks does not set it. The system works it out when it processes the request, so it cannot be read before sending.',
    options: [
      { key: 'a', text: 'Optional, held to the server\'s window' },
      { key: 'b', text: 'Not shown; the server\'s own default stands' },
      { key: 'c', text: 'Always required' },
      { key: 'd', text: 'The system sets it. Nobody asking chooses it, and the request shows it' },
    ],
    drawn: 'd',
    why: 'The owner\'s ruling: none of the three first shown was right. Nothing is asked or shown before sending. Once the request has been processed it carries its reply-by, and every place that shows the request reads it from there, as a date and a time.',
    gaps: [1],
    picked: 'd',
  },
  {
    id: 'D4',
    asks: 'What can a swap be searched by?',
    known: 'The server offers a range of dates up to 90 days, another supervisor\'s team, and five labor filters the existing web app ignores.',
    options: [
      { key: 'a', text: 'A name, dates and another team' },
      { key: 'b', text: 'Those, and the labor filters' },
    ],
    drawn: 'a',
    why: 'Two weeks at a time keeps a search short: the one real search that ran long timed out. The labor filters can follow when someone asks for them.',
    gaps: [2, 3],
    picked: null,
  },
  {
    id: 'D5',
    asks: 'Can a worker on the old lane ask for a swap or a cover?',
    known: 'The real cover on the old lane names coworkers by work assignment. What the domain sends there is malformed, and finding who can cover fails closed.',
    options: [
      { key: 'a', text: 'The new lane only for asking; the old lane can read, cancel and reply' },
      { key: 'b', text: 'Build the old lane\'s plumbing too' },
    ],
    drawn: 'a',
    why: 'Nothing is offered that would be refused. A request on the old lane does carry its shifts\' times, so reading one is whole.',
    tryIt: 'Server, Lane',
    gaps: [4],
    picked: null,
  },
  {
    id: 'D6',
    asks: 'What does a coworker see when they can no longer accept?',
    known: 'The owner\'s ruling: a coworker is never left with only Decline. When their eligibility changes after the ask, the system withdraws them from the request at once. If it is open on their phone, Accept fails with the server\'s message. Whoever asked is not told, and a request asked of that coworker alone is cancelled.',
    options: [
      { key: 'a', text: 'The server\'s message in the request\'s sheet, and nothing left to press' },
      { key: 'b', text: 'Their reasons in a list, then Decline, as the existing web app' },
    ],
    drawn: 'a',
    why: 'The owner\'s ruling. The sheet opens again after the failed Accept and says what the server said. The request is no longer theirs, so it has only Close, and the link at the head of their Schedule is gone.',
    tryIt: 'No longer eligible; or Server, A coworker accepts, Refuses',
    picked: 'a',
  },
  {
    id: 'D7',
    asks: 'Is the manager\'s side part of this?',
    known: 'No manager was ever captured. The existing web app lists what waits from the manager\'s schedule tasks.',
    options: [
      { key: 'a', text: 'Yes: designed here' },
      { key: 'b', text: 'Employees first' },
    ],
    drawn: 'b',
    why: 'The owner\'s ruling: keep the manager out for now, the employee roles only. A manager still ends a request, so the two phones say when one is waited for and what was decided.',
    gaps: [6, 9, 10, 11],
    picked: 'b',
  },
  {
    id: 'D8',
    asks: 'What does a shift show when it already has a request?',
    known: 'On three of three real shifts the action that starts a request gave way to one that reads it. The existing web app hides the way in and shows a banner.',
    options: [
      { key: 'a', text: 'The way in is gone, and nothing more' },
      { key: 'b', text: 'The shift says it is asked, and holds the request' },
    ],
    drawn: 'b',
    why: 'The shift is where someone looks first. It needs the shift to say so, or the request joined to it by the shift\'s id. Until then the request is in Requests.',
    tryIt: 'Built, gaps 7 and 14',
    gaps: [7, 14],
    picked: null,
  },
  {
    id: 'D9',
    asks: 'What comes after sending?',
    known: 'The server returns the new request\'s id. The existing web app shows a toast and reads the list again.',
    options: [
      { key: 'a', text: 'Back to the schedule, with a toast' },
      { key: 'b', text: 'The new request, open' },
    ],
    drawn: 'a',
    why: 'Sending ends where it began, on the schedule. The toast says a coworker answers next, the shift is marked, and the request is behind Pending requests. Until the id is kept, the new request is found by reading again and matching the shift.',
    gaps: [5],
    card: 'request-after-sending',
    picked: 'a',
  },
  {
    id: 'D10',
    asks: 'Which habits of the existing web app are kept?',
    known: 'A list of them came with the requirements.',
    options: [
      { key: 'a', text: 'Put right, as drawn' },
      { key: 'b', text: 'One by one' },
    ],
    drawn: 'a',
    why: 'Put right here: a failed search says so; the limit is held on adding; the note stops at its length; the way on shows once someone is chosen; the dialog stays busy; the reply time shows for both kinds. Kept: a coworker cannot accept over the rules.',
    picked: null,
  },
  {
    id: 'D11',
    asks: 'How is a shift over midnight, or longer than a day, shown?',
    known: 'The existing web app says "overnight" or "crosses multiple days" on the shift, and dates its meals and breaks.',
    options: [
      { key: 'a', text: 'The same two notes, on every shift card here' },
      { key: 'b', text: 'Both days in the card\'s date, and no note' },
    ],
    drawn: 'a',
    why: 'Suggested, and not drawn yet: the story has no such shift. It is worked out from the start and the end, which are mapped.',
    picked: null,
  },
  {
    id: 'D12',
    asks: 'Is a reply-by a day, or a day and a time?',
    known: 'It is the system\'s own date and time (D3). When it passes with nothing approved the request ends.',
    options: [
      { key: 'a', text: 'A day, sent as that day\'s end' },
      { key: 'b', text: 'A day and a time' },
      { key: 'c', text: 'A day, and a few times when the shift starts within a day' },
      { key: 'd', text: 'Neither is chosen. The system\'s date and time, shown as read' },
    ],
    drawn: 'd',
    why: 'Settled with D3 by the owner\'s ruling. The same moment reads "Reply by" while a reply is owed and "Ends if not approved by" once someone has accepted.',
    gaps: [1],
    picked: 'd',
  },
  {
    id: 'D13',
    asks: 'What does a shift offered for a swap show?',
    known: 'The list of shifts to swap for gives a coworker, a start, an end and total hours. A shift\'s job, its meal and breaks and where it is charged come one shift at a time, by its link.',
    options: [
      { key: 'a', text: 'Who, when and hours, and nothing more' },
      { key: 'b', text: 'Its place and job too, read for each shift the list shows' },
      { key: 'c', text: 'The rest on a tap, before it is chosen' },
      { key: 'd', text: 'Who, when and hours in the list; place and job of the chosen ones before sending' },
    ],
    drawn: 'd',
    why: 'A swap can land at another place or job, and the list does not say so. Reading only the chosen shifts costs one read each and shows it on the send sheet, before anything is sent. The second way shows it sooner and costs a read for every shift listed.',
    tryIt: 'Maya, Ask to swap, choose one, Continue',
    gaps: [3, 9],
    card: 'swap-shift-shows',
    picked: 'd',
  },
  {
    id: 'D14',
    asks: 'Does Accept ask again?',
    known: 'The owner put the request in a sheet over the schedule, with Accept over Decline at its foot. The existing web app accepts on one press. Nothing seen lets a coworker take an acceptance back. The system confirms what cannot be undone with a dialog, and no dialog may open over a sheet.',
    options: [
      { key: 'a', text: 'One press, with a line at the buttons that it cannot be taken back' },
      { key: 'b', text: 'The sheet closes, then a dialog names the trade' },
    ],
    drawn: 'b',
    why: 'It is the system\'s own way, and how cancelling is confirmed too. The dialog names the days, so the question still says what it is about, and Go back opens the sheet again. The cost is one more press. A line at the buttons is quicker, but a footer\'s line is for a count or for what is still missing.',
    tryIt: 'Asked, Sam, Incoming requests, Accept',
    card: 'request-accept-ask',
    picked: 'b',
  },
  {
    id: 'D15',
    asks: 'How does someone learn how their request ended?',
    known: 'A closed request leaves the list of open ones. Reading closed requests is a permission of its own. Nothing pushes news to the phone here. The owner\'s ruling: when the system withdraws a coworker, whoever asked is not told, and a request asked of that coworker alone is cancelled. Not every system of record gives a receipt for that: the request may simply disappear. And a request can be withdrawn on a desktop, or cancelled by a manager when asked, so a phone that announces a request is gone could confuse more than it helps.',
    options: [
      { key: 'a', text: 'A card at the head of the schedule, once, for both people, only where a receipt says how it ended' },
      { key: 'b', text: 'Only the Closed list, for whoever looks' },
      { key: 'c', text: 'A dot on the Pending requests link, which stays while there is news' },
    ],
    drawn: 'a',
    why: 'Approved, rejected, cancelled or out of time: each changes what someone does next. Where the system of record says how a request ended, the card says it once and opens the request as it closed. Where it says nothing, neither does the app: the request leaves the Schedule, and the Schedule is the answer. A request someone cancelled themselves gets no card either way. The cost: once opened, a closed request is found only in the Closed list, under Pending requests.',
    tryIt: 'No longer eligible; then Server, The system ends a request',
    gaps: [12],
    card: 'request-ended-told',
    picked: 'a',
  },
  {
    id: 'D16',
    asks: 'How is cancelling a request confirmed?',
    known: 'A request is a sheet, and no dialog may open over a sheet. Cancelling ends the request for good.',
    options: [
      { key: 'a', text: 'The sheet closes, then the red dialog asks' },
      { key: 'b', text: 'Cancel at once, and say so in a toast' },
    ],
    drawn: 'a',
    why: 'The owner\'s pick. Cancelling ends the request for good, so a red dialog asks first. The request then became a page for whoever asked: the dialog opens over the page, and Keep request leaves the page as it was.',
    tryIt: 'Asked, Maya, Pending requests, the request, Cancel request',
    card: 'request-cancel-ask',
    picked: 'a',
  },
  {
    id: 'D17',
    asks: 'Is asking two steps on one page, or a list of steps as Time off has?',
    known: 'Time off asks in steps down one page: each opens in place and the last reads the request back. Over a full page the system opens only a picker for one of its fields, so sending cannot be a sheet over the list.',
    options: [
      { key: 'a', text: 'Two steps: choose, then send' },
      { key: 'b', text: 'The step list, as Time off' },
      { key: 'c', text: 'A sheet over the list, against the page\'s spec' },
    ],
    drawn: 'a',
    why: 'Choosing is most of the work and wants the whole page. The second step reads the request back with what it does to the week, and Back keeps what was chosen.',
    tryIt: 'Maya, Ask to swap, choose one, Continue',
    picked: null,
  },
  {
    id: 'D18',
    asks: 'Which quick links stand on the Schedule, and when?',
    known: 'The owner put requests in quick links at the head of the Schedule: pending ones, and incoming ones for a coworker. A quick link with nowhere to go is left out, and its count is what waits there.',
    options: [
      { key: 'a', text: 'Two, each only while something lies behind it' },
      { key: 'b', text: 'Two, always there, with a count when something waits' },
    ],
    drawn: 'a',
    why: 'Most weeks nobody asks anything, and the Schedule stays as it was. Incoming requests counts what waits for the reader\'s answer. Pending requests shows while something asked or accepted is still under way, and carries no count: a count is work waiting, and this waits on someone else. The cost: the Schedule moves down when a link comes and up when the last one goes, and a request someone declined is in neither link.',
    tryIt: 'Asked, then Sam accepts',
    card: 'schedule-links-when',
    picked: 'a',
  },
  {
    id: 'D19',
    asks: 'Is a request a sheet for whoever asked, as it is for the coworker?',
    known: 'The owner made the coworker\'s request a sheet with its buttons at the foot. One layer opens at a time, but for a second sheet over a first. So a page cannot open from the list of pending requests, nor from a shift\'s sheet.',
    options: [
      { key: 'a', text: 'A sheet for both. From the list or the shift it is the second sheet' },
      { key: 'b', text: 'A page for whoever asked. The list closes first, and the page closes to the Schedule' },
    ],
    drawn: 'b',
    why: 'The owner\'s pick, over the sheet that was drawn. Whoever asked reads their request on a page of its own, a closed one too. The coworker\'s stays a sheet with its buttons at the foot. A page cannot open over a sheet, so the list or the shift\'s sheet closes first, and the page closes to the Schedule.',
    tryIt: 'Asked, Maya, Pending requests, the request',
    card: 'request-sheet-or-page',
    picked: 'b',
  },
  {
    id: 'D20',
    asks: 'A request goes while it is open on the phone, and the system gives no reason. What then?',
    known: 'Not every system of record says how a request it ended came to end. The owner\'s ruling: where the system is silent, the app is silent.',
    options: [
      { key: 'a', text: 'It stays open, and says the request has closed' },
      { key: 'b', text: 'It closes, and nothing is said' },
    ],
    drawn: 'b',
    why: 'The owner\'s pick, over the line that was drawn. The page or the sheet closes to the Schedule. Where the system does say how a request ended, it stays and says so, and an Accept pressed too late is still answered with the server\'s message.',
    tryIt: 'No longer eligible, with Maya on her request',
    gaps: [12],
    card: 'request-gone-while-open',
    picked: 'b',
  },
];
