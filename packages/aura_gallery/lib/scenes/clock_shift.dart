import 'dart:async';
import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The Clock feature's own screen through a shift: where the day stands on the clock, how long
/// so far, the day's punches, and at its foot the punches that can come next, with the way
/// back. It opens under the status bar with no top bar of its own.
///
/// Shown plain, it answers, from off the clock at the start of the persona's shift. Every punch
/// is taken by a slide, and a toast says it was. Where one punch can come next its slide stands
/// ready: clock in when off the clock, and the return when out for a meal or a break. On the
/// clock there are three to choose from, clock out, meal out and break out: choosing one brings
/// its slide, and Close takes it away again. Each punch is added to the day's list with its
/// time, and the status, the time so far and the last punch follow it.
///
/// The clock runs from the first punch on, and the day is told fast: a punch moves the clock on
/// to the time the persona's day plans it for, so a few punches read as a shift.
///
/// The punches never lie under the buttons: their list ends above them and stays on the newest,
/// and the earlier ones can be scrolled back to.
final Scene scene = Scene(
  id: 'clock-shift',
  name: 'Clock, a shift',
  slots: const <SceneSlotInfo>[
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'heading', component: 'section-header'),
    (id: 'today', component: 'list'),
    (id: 'punches', component: 'list-row'),
    (id: 'slide', component: 'slide-confirm'),
    (id: 'next', component: 'fab'),
    (id: 'close', component: 'button'),
  ],
  live: const <String>['punches', 'slide', 'next', 'close'],
  // On a navigator of its own, so the toast shows inside the phone.
  builder: (BuildContext context) => LocalOverlay(
    page: (BuildContext context) {
      // The punch list and the next actions only exist after clocking in. Show a
      // still of that state for inspection, without starting a background timer.
      final String? target = Scene.targetOf(context);
      if (target == 'punches' || target == 'next') {
        return ClockPage(
          punches: <Punched>[(punch: ClockPunch.clockIn, at: Persona.shiftStart)],
          now: Persona.shiftStart.add(const Duration(minutes: 42)),
        );
      }
      return const ClockShift();
    },
  ),
);

/// What the clock records.
enum ClockPunch {
  clockIn('Clock in', AuraIconName.clock),
  mealOut('Meal out', AuraIconName.coffee),
  mealReturn('Meal return', AuraIconName.coffee),
  breakOut('Break out', AuraIconName.hand),
  breakReturn('Break return', AuraIconName.hand),
  clockOut('Clock out', AuraIconName.clock);

  const ClockPunch(this.label, this.icon);

  final String label;
  final AuraIconName icon;

  /// What a toast says of it once taken, before the time: `Clocked in`, `Meal out`.
  String get taken => switch (this) {
    clockIn => 'Clocked in',
    clockOut => 'Clocked out',
    _ => label,
  };

  /// Whether time on the clock starts with it. With the others it stops.
  bool get starts => this == clockIn || this == mealReturn || this == breakReturn;
}

/// Where a day stands on the clock: where its last punch left it.
enum ClockStanding {
  off('Off the clock', AuraBadgeTone.neutral, <ClockPunch>[ClockPunch.clockIn]),
  on('On the clock', AuraBadgeTone.success, <ClockPunch>[
    ClockPunch.clockOut,
    ClockPunch.mealOut,
    ClockPunch.breakOut,
  ]),
  meal('On meal', AuraBadgeTone.warning, <ClockPunch>[ClockPunch.mealReturn]),
  rest('On break', AuraBadgeTone.warning, <ClockPunch>[ClockPunch.breakReturn]);

  const ClockStanding(this.label, this.tone, this.next);

  final String label;
  final AuraBadgeTone tone;

  /// The punches that can come next, the first the likeliest.
  final List<ClockPunch> next;

  /// Where [last] leaves the day; none is a day not started.
  static ClockStanding after(ClockPunch? last) => switch (last) {
    null || ClockPunch.clockOut => off,
    ClockPunch.mealOut => meal,
    ClockPunch.breakOut => rest,
    ClockPunch.clockIn || ClockPunch.mealReturn || ClockPunch.breakReturn => on,
  };
}

/// A punch and when it was made.
typedef Punched = ({ClockPunch punch, DateTime at});

/// The time on the clock in [punches] by [now]: from each in or return to the out after it, the
/// last still running.
Duration clockWorked(List<Punched> punches, DateTime now) {
  Duration sum = Duration.zero;
  DateTime? since;
  for (final Punched each in punches) {
    if (each.punch.starts) {
      since = each.at;
    } else if (since != null) {
      sum += each.at.difference(since);
      since = null;
    }
  }
  return since == null ? sum : sum + now.difference(since);
}

/// The clock's screen with someone holding the day's punches and its clock: the scene, and any
/// film of it. It opens on the day as it stands after [punches], none for a day not started,
/// and at the time [at], which is the last punch's when none is given. Outside the scene it
/// stands in no scene's places ([slotted] false).
class ClockShift extends StatefulWidget {
  const ClockShift({super.key, this.slotted = true, this.punches = const <Punched>[], this.at});

  final bool slotted;
  final List<Punched> punches;
  final DateTime? at;

  @override
  State<ClockShift> createState() => _ClockShiftState();
}

class _ClockShiftState extends State<ClockShift> {
  late final List<Punched> _punches = List<Punched>.of(widget.punches);

  /// The time it was at the last punch, and the seconds counted since. The clock stands at the
  /// start of the shift until the first punch, then runs.
  late DateTime _from = widget.at ?? _punches.lastOrNull?.at ?? Persona.shiftStart;
  int _seconds = 0;
  Timer? _tick;

  /// What the last punch said: the next one says its own in its place.
  AuraToastHandle? _said;

  DateTime get _now => _from.add(Duration(seconds: _seconds));

  @override
  void initState() {
    super.initState();
    if (_punches.isNotEmpty) _run();
  }

  /// Counts the seconds from now. A second of the clock, not a motion: the time so far is
  /// redrawn as it turns.
  void _run() {
    _tick?.cancel();
    _tick = Timer.periodic(const Duration(seconds: 1), (Timer _) => setState(() => _seconds++));
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }

  /// When [punch] lands: at the time the day plans it for, or now once that has passed. A
  /// return is planned the length of the meal or the break after its out.
  DateTime _when(ClockPunch punch) {
    final DateTime now = _now;
    final DateTime planned = switch (punch) {
      ClockPunch.clockIn => Persona.shiftStart,
      ClockPunch.mealOut => Persona.mealStart,
      ClockPunch.mealReturn => _punches.last.at.add(Persona.mealLength),
      ClockPunch.breakOut => Persona.restStart,
      ClockPunch.breakReturn => _punches.last.at.add(Persona.restLength),
      ClockPunch.clockOut => Persona.shiftEnd,
    };
    return planned.isAfter(now) ? planned : now;
  }

  void _punch(ClockPunch punch) {
    // Only a punch the day can take: a second tap on a button on its way out is not one.
    if (!ClockStanding.after(_punches.lastOrNull?.punch).next.contains(punch)) return;
    final DateTime at = _when(punch);
    setState(() {
      _punches.add((punch: punch, at: at));
      _from = at;
      _seconds = 0;
    });
    _run();
    _said?.dismiss();
    _said = showPunched(context, punch, at);
  }

  @override
  Widget build(BuildContext context) => ClockPage(
    slotted: widget.slotted,
    punches: List<Punched>.of(_punches),
    now: _now,
    records: _when,
    onPunch: _punch,
  );
}

/// Says a punch was taken, and when: a toast. Whoever takes the punch calls it.
AuraToastHandle showPunched(BuildContext context, ClockPunch punch, DateTime at) =>
    showAuraToast(context, message: '${punch.taken} at ${Persona.time(at)}', tone: AuraBannerTone.success);

void _none() {}

/// The clock's screen by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places). Of the day it holds nothing: whoever shows it
/// hands in the day's [punches] and the time it is, and hears of the next punch once its slide
/// is made. Which punch has been chosen, and waits for its slide, is the page's own.
class ClockPage extends StatefulWidget {
  const ClockPage({
    super.key,
    this.slotted = true,
    this.punches = const <Punched>[],
    required this.now,
    this.records,
    this.onPunch,
    this.onClose,
  });

  final bool slotted;

  /// The day's punches, the earliest first.
  final List<Punched> punches;

  /// The time it is: what the time so far runs to.
  final DateTime now;

  /// The time a punch would record if taken now; none is [now].
  final DateTime Function(ClockPunch punch)? records;

  /// A punch, its slide made.
  final ValueChanged<ClockPunch>? onPunch;
  final VoidCallback? onClose;

  @override
  State<ClockPage> createState() => _ClockPageState();
}

class _ClockPageState extends State<ClockPage> {
  /// Where the day's punches start, and what can come next as it stands after the last punch: a
  /// new key with each, since the buttons on their way out are still on the page for a moment.
  final GlobalKey _list = GlobalKey();
  GlobalKey _foot = GlobalKey();

  /// The height the punches have, from where they start down to what can come next. It is read
  /// off the page after each frame, so it is none on the first.
  double? _room;

  /// The punches the page opened with: they are there already, and the ones after them arrive.
  late final int _there = widget.punches.length;

  /// On the clock, the punch chosen of the three: its slide stands in their place.
  ClockPunch? _chosen;

  void _choose(ClockPunch? punch) => setState(() {
    _chosen = punch;
    _foot = GlobalKey();
  });

  final ScrollController _scroll = ScrollController();

  @override
  void didUpdateWidget(ClockPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.punches.length == oldWidget.punches.length) return;
    _foot = GlobalKey();
    _chosen = null;
    // Back on the newest punch, if the earlier ones had been scrolled to.
    if (_scroll.hasClients && _scroll.offset != 0) {
      final AuraMotion motion = context.aura.motion;
      final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
      still ? _scroll.jumpTo(0) : unawaited(_scroll.animateTo(0, duration: motion.durMedium, curve: motion.standard));
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _measure(Duration _) {
    if (!mounted) return;
    final RenderObject? page = context.findRenderObject();
    final RenderObject? list = _list.currentContext?.findRenderObject();
    final RenderObject? foot = _foot.currentContext?.findRenderObject();
    if (page is! RenderBox || list is! RenderBox || foot is! RenderBox || !list.hasSize || !foot.hasSize) return;
    double top(RenderBox box) => box.localToGlobal(Offset.zero, ancestor: page).dy;
    final double room = math.max(0, top(foot) - top(list) - context.aura.spacing.s3);
    final double? was = _room;
    if (was == null || (room - was).abs() > 0.5) setState(() => _room = room);
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final bool slotted = widget.slotted;
    final List<Punched> punches = widget.punches;
    final DateTime now = widget.now;
    final Punched? last = punches.isEmpty ? null : punches.last;
    final ClockStanding standing = ClockStanding.after(last?.punch);
    // Its seconds run only where motion may: without them the time turns once a minute.
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    WidgetsBinding.instance.addPostFrameCallback(_measure);

    final Widget status = AuraBadge(label: standing.label, tone: standing.tone, dot: true, size: AuraBadgeSize.md);
    // On the clock, or clocked out, the time worked; out for a meal or a break, how long it has run.
    final Duration? span = switch (standing) {
      ClockStanding.off when last == null => null,
      ClockStanding.off || ClockStanding.on => clockWorked(punches, now),
      ClockStanding.meal || ClockStanding.rest => now.difference(last!.at),
    };
    final Widget big = AuraBigValue(
      value: span == null
          ? const AuraSemanticValue(
              visibleText: '—',
              spokenText: 'No time yet',
              direction: AuraSemanticValueDirection.isolated,
              kind: AuraSemanticValueKind.absence,
              isolatedTextDirection: TextDirection.ltr,
            )
          : _span(span),
    );
    const Widget heading = AuraSectionHeader(label: 'Today', level: AuraSectionHeaderLevel.h3);
    const Widget none = AuraList(groups: <AuraListGroup>[], emptyLabel: 'No punches yet');
    // The punches, in a height of their own that ends above what can come next. The list stands
    // on its newest punch, and the height follows the buttons as they change.
    final Widget made = TweenAnimationBuilder<double>(
      tween: Tween<double>(end: _room ?? MediaQuery.sizeOf(context).height),
      duration: still ? Duration.zero : aura.motion.durSlow,
      curve: aura.motion.standard,
      builder: (BuildContext context, double room, Widget? child) =>
          ConstrainedBox(constraints: BoxConstraints(maxHeight: room), child: child),
      child: SingleChildScrollView(
        controller: _scroll,
        reverse: true,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            for (final (int i, Punched each) in punches.indexed)
              _Arrive(
                key: ValueKey<int>(i),
                there: i < _there,
                child: AuraListRow(
                  title: each.punch.label,
                  right: Persona.time(each.at),
                  icon: each.punch.icon,
                  bareIcon: true,
                  last: i == punches.length - 1,
                ),
              ),
          ],
        ),
      ),
    );
    final Widget today = KeyedSubtree(
      key: _list,
      child: punches.isEmpty
          ? (slotted ? const SceneSlot(id: 'today', child: none) : none)
          : (slotted ? SceneSlot(id: 'punches', child: made) : made),
    );
    // The one punch that can come next, or the one chosen of several: its slide stands ready.
    final ClockPunch? sliding = standing.next.length == 1 ? standing.next.single : _chosen;
    final bool chosen = sliding != null && standing.next.length > 1;
    final Widget close = AuraButton.iconOnly(
      icon: AuraIconName.close,
      // With a punch chosen it takes the choice back.
      semanticsLabel: chosen ? 'Cancel' : 'Close',
      onPressed: chosen ? () => _choose(null) : widget.onClose ?? _none,
    );
    final Widget slide = sliding == null
        ? const SizedBox.shrink()
        : _Slide(
            punch: sliding,
            records: widget.records?.call(sliding) ?? now,
            count: punches.length,
            onPunch: widget.onPunch,
          );
    final Widget actions = _Next(standing: standing, onPunch: _choose);
    // What can come next: a slide, or the punches to choose from.
    final Widget next = _Turn(
      turn: (punches.length, sliding),
      child: KeyedSubtree(
        key: _foot,
        child: sliding != null
            ? (slotted ? SceneSlot(id: 'slide', child: slide) : slide)
            : (slotted ? SceneSlot(id: 'next', child: actions) : actions),
      ),
    );
    return ScenePage(
      page: AuraScreen(
        // No top bar: the page opens under the phone's status bar.
        padTop: MediaQuery.paddingOf(context).top + s.s7,
        fab: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          // Each circle stands in its tap padding: the circles themselves are `s3` apart.
          spacing: s.s3 - 2 * AuraFab.hitInsetOf(context),
          children: <Widget>[
            next,
            _Close(button: slotted ? SceneSlot(id: 'close', child: close) : close),
          ],
        ),
        children: <Widget>[
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: slotted ? SceneSlot(id: 'status', child: status) : status,
          ),
          _Time(
            big: slotted ? SceneSlot(id: 'big', child: big) : big,
            // Seconds are for a time that is running: clocked out, the day's total stands without.
            seconds: span == null || still || standing == ClockStanding.off
                ? null
                : '${(span.inSeconds % 60).toString().padLeft(2, '0')}s',
            note: last == null
                ? 'Start your shift when you are ready.'
                : 'Last punch · ${last.punch.label} · ${Persona.time(last.at)}',
          ),
          if (slotted) const SceneSlot(id: 'heading', child: heading) else heading,
          today.fullBleed(),
        ],
      ),
    );
  }
}

/// A punch coming onto the list: it opens from nothing to its own height and fades in over
/// `durSlow`, so the punches before it make room without a jump. One that is [there] already,
/// and any under reduced motion, stands at once.
class _Arrive extends StatefulWidget {
  const _Arrive({super.key, required this.there, required this.child});

  final bool there;
  final Widget child;

  @override
  State<_Arrive> createState() => _ArriveState();
}

class _ArriveState extends State<_Arrive> with SingleTickerProviderStateMixin {
  late final AnimationController _in = AnimationController(vsync: this);
  bool _begun = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_begun) return;
    _begun = true;
    if (widget.there || (MediaQuery.maybeDisableAnimationsOf(context) ?? false)) {
      _in.value = 1;
    } else {
      _in
        ..duration = context.aura.motion.durSlow
        ..forward();
    }
  }

  @override
  void dispose() {
    _in.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final Animation<double> shown = _in.drive(CurveTween(curve: context.aura.motion.decelerate));
    return SizeTransition(
      sizeFactor: shown,
      // It opens downward from its top edge.
      alignment: Alignment.topCenter,
      child: FadeTransition(opacity: shown, child: widget.child),
    );
  }
}

/// A span of time in hours and minutes, drawn left to right in either reading direction and
/// spoken in words.
AuraSemanticValue _span(Duration span) {
  final int hours = span.inHours, minutes = span.inMinutes % 60;
  String count(int n, String unit) => n == 1 ? '1 $unit' : '$n ${unit}s';
  return AuraSemanticValue(
    visibleText: hours > 0 ? '${hours}h ${minutes}m' : '${minutes}m',
    spokenText: hours > 0 ? '${count(hours, 'hour')} ${count(minutes, 'minute')}' : count(minutes, 'minute'),
    direction: AuraSemanticValueDirection.isolated,
    kind: AuraSemanticValueKind.temporal,
    isolatedTextDirection: TextDirection.ltr,
  );
}

/// The time so far, its running seconds drawn small beside it, and a line under it.
class _Time extends StatelessWidget {
  const _Time({required this.big, this.seconds, required this.note});

  /// The big value, in its slot.
  final Widget big;

  /// The seconds, drawn as a unit beside a figure is.
  final String? seconds;

  final String note;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: aura.spacing.s2,
      children: <Widget>[
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          spacing: aura.spacing.s2,
          children: <Widget>[
            Flexible(child: big),
            if (seconds != null)
              Text(
                seconds!,
                style: aura.typography.tabular(aura.typography.heroUnit).copyWith(color: aura.colors.ink.secondary),
              ),
          ],
        ),
        Text(note, style: aura.typography.note(color: aura.colors.ink.secondary)),
      ],
    );
  }
}

/// What can come next, changing with each punch: what was there fades out over the first half of
/// `durSlow` and what follows fades in over the second, so the two never show at once. Both stand
/// on the foot's bottom end corner, where the page keeps them, so neither moves as the other
/// goes. Under reduced motion the change is at once.
class _Turn extends StatelessWidget {
  const _Turn({required this.turn, required this.child});

  /// How many punches the day has, and the punch whose slide stands: what can come next is new
  /// with either.
  final (int, ClockPunch?) turn;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final AuraMotion motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return AnimatedSwitcher(
      duration: still ? Duration.zero : motion.durSlow,
      switchInCurve: Interval(0.5, 1, curve: motion.decelerate),
      // Leaving, the clock runs back from 1: the curve is read from its far end.
      switchOutCurve: Interval(0.5, 1, curve: motion.accelerate.flipped),
      layoutBuilder: (Widget? current, List<Widget> previous) =>
          Stack(alignment: AlignmentDirectional.bottomEnd, children: <Widget>[...previous, ?current]),
      child: KeyedSubtree(key: ValueKey<(int, ClockPunch?)>(turn), child: child),
    );
  }
}

/// A slide that takes a [punch], with the time it will record.
class _Slide extends StatelessWidget {
  const _Slide({required this.punch, required this.records, required this.count, required this.onPunch});

  final ClockPunch punch;
  final DateTime records;

  /// How many punches the day has: a new slide for each time one comes back.
  final int count;
  final ValueChanged<ClockPunch>? onPunch;

  @override
  Widget build(BuildContext context) {
    final ValueChanged<ClockPunch>? take = onPunch;
    // The foot stands at the end edge and sizes itself: the slide takes the page's width less
    // its gutters, and the tap padding its round neighbours have, so its end lines up with theirs.
    return Padding(
      padding: EdgeInsets.all(AuraFab.hitInsetOf(context)),
      child: SizedBox(
        width: MediaQuery.sizeOf(context).width - 2 * context.aura.spacing.padScreen,
        child: AuraSlideConfirm<int>(
          model: AuraSlideConfirmModel<int>(
            value: count * ClockPunch.values.length + punch.index,
            slideLabel: 'Slide to ${punch.label.toLowerCase()}',
            recordLabel: 'Records ${Persona.time(records)}',
            semanticLabel: punch.label,
          ),
          onConfirm: (int _) => take?.call(punch),
        ),
      ),
    );
  }
}

/// On the clock: a round button for each punch that can come next, one under another at the end
/// edge, the likeliest the page's floating button. A button chooses its punch; the slide takes it.
class _Next extends StatelessWidget {
  const _Next({required this.standing, required this.onPunch});

  final ClockStanding standing;
  final ValueChanged<ClockPunch>? onPunch;

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    final double hit = AuraFab.hitInsetOf(context);
    final ValueChanged<ClockPunch>? take = onPunch;
    VoidCallback tap(ClockPunch punch) => take == null ? _none : () => take(punch);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      spacing: s.s3 - 2 * hit,
      children: <Widget>[
        for (final (int i, ClockPunch punch) in standing.next.indexed)
          _Action(
            label: punch.label,
            floating: i == 0,
            button: i == 0
                ? AuraFab.circle(icon: punch.icon, semanticLabel: punch.label, onPressed: tap(punch))
                : AuraButton.iconOnly(
                    icon: punch.icon,
                    semanticsLabel: punch.label,
                    size: AuraButtonSize.lg,
                    onPressed: tap(punch),
                  ),
          ),
      ],
    );
  }
}

/// One punch that can come next: its name, then its round button.
class _Action extends StatelessWidget {
  const _Action({required this.label, required this.button, this.floating = false});

  final String label;

  /// A circle as wide as a floating button.
  final Widget button;

  /// [button] is the page's floating button, which carries its own tap padding round it; any
  /// other circle is given the same, so the circles stand on one line.
  final bool floating;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double hit = AuraFab.hitInsetOf(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: aura.spacing.s3 - hit,
      children: <Widget>[
        // The button speaks the name; the words are for the eye.
        ExcludeSemantics(child: Text(label, style: aura.typography.bodyStrong(color: aura.colors.ink.primary))),
        if (floating) button else Padding(padding: EdgeInsets.all(hit), child: button),
      ],
    );
  }
}

/// Close, centred under the round buttons above it.
class _Close extends StatelessWidget {
  const _Close({required this.button});

  final Widget button;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: AuraFab.extentOf(context) + 2 * AuraFab.hitInsetOf(context),
    child: Center(child: button),
  );
}
