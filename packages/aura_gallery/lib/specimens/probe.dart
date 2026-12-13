import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import '../src/gallery_app.dart' show ViewHost;
import '../src/registry.dart';
import '../src/look.dart';

/// Shows what the view knows: the environment, its variant and state, its own
/// logical size and how often it has rebuilt. Its one control counts taps and
/// reports each tap's position to the page as `aura:probe-tap`, so a harness
/// can check pointer mapping.
final Specimen specimen = Specimen(
  id: 'probe',
  variants: const <String>['default', 'accent'],
  captions: const <String, String>{
    'default': 'What the view knows about the page.',
    'accent': 'The same, with its name in the accent colour.',
  },
  states: const <SpecimenState>[
    (id: 'pressed', label: 'Pressed'),
    (id: 'hovered', label: 'Hovered'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => Probe(args: args),
);

class Probe extends StatefulWidget {
  const Probe({super.key, required this.args});

  final SpecimenArgs args;

  @override
  State<Probe> createState() => _ProbeState();
}

class _ProbeState extends State<Probe> {
  int _builds = 0;
  int _taps = 0;
  Offset? _down;

  void _onTap() {
    setState(() => _taps++);
    final Offset at = _down ?? Offset.zero;
    ViewHost.of(context)?.dispatchEvent(
      web.CustomEvent(
        'aura:probe-tap',
        web.CustomEventInit(
          bubbles: true,
          detail: <String, Object?>{'taps': _taps, 'x': at.dx, 'y': at.dy}.jsify(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    _builds++;
    final SpecimenArgs args = widget.args;
    final look = Look.of(args.environment);
    final TextStyle base = DefaultTextStyle.of(context).style.copyWith(color: look.ink);
    final TextStyle quiet = base.copyWith(color: look.quiet, fontSize: 12);
    final Map<String, String> env = args.environment.describe();

    return Listener(
      // Where in the view, wherever the gallery places the probe in it.
      onPointerDown: (PointerDownEvent event) => _down = event.position,
      behavior: HitTestBehavior.translucent,
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          final double width = constraints.maxWidth;
          final String height = constraints.hasBoundedHeight ? '${constraints.maxHeight.round()}' : 'auto';
          final Widget info = Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Row(
                children: <Widget>[
                  Text(
                    'probe',
                    style: base.copyWith(
                      fontWeight: FontWeight.w700,
                      fontSize: 17,
                      color: args.variant == 'accent' ? look.accent : look.ink,
                    ),
                  ),
                  const Spacer(),
                  Text(args.variant, style: base.copyWith(fontWeight: FontWeight.w500)),
                ],
              ),
              const SizedBox(height: 4),
              Text('${width.round()} × $height · ${args.mode.name} · build $_builds', style: base),
              Text('state ${args.state ?? '–'}', style: base),
              const SizedBox(height: 6),
              Text(
                'theme ${env['theme']} · ${env['palette']} · dir ${env['dir']} · '
                'text ${env['text-scale']} · motion ${env['motion']}',
                style: quiet,
              ),
              Text(
                'density ${env['density']} · radius ${env['radius']} · card ${env['card']} · '
                'font ${env['font']}',
                style: quiet,
              ),
              const SizedBox(height: 6),
              Row(
                children: <Widget>[
                  Text('Start', style: quiet),
                  const Spacer(),
                  Text('End', style: quiet),
                ],
              ),
            ],
          );
          final Widget card = Padding(
            padding: EdgeInsets.all(look.gap),
            child: DecoratedBox(
              decoration: look.card(),
              child: Padding(
                padding: EdgeInsets.all(look.gap),
                child: constraints.hasBoundedHeight
                    // A fixed host: scale the text down rather than overflow.
                    ? ClipRect(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: AlignmentDirectional.topStart,
                          child: SizedBox(
                            width: (width - look.gap * 4).clamp(40.0, double.infinity),
                            child: info,
                          ),
                        ),
                      )
                    // Sized to content (inline): take the height the text needs.
                    : info,
              ),
            ),
          );
          return Column(
            mainAxisSize: constraints.hasBoundedHeight ? MainAxisSize.max : MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (constraints.hasBoundedHeight) Expanded(child: card) else card,
              _control(look, base),
            ],
          );
        },
      ),
    );
  }

  /// A full-width band at the bottom, 48 tall.
  Widget _control(Look look, TextStyle base) {
    final bool on = _taps.isOdd;
    return SizedBox(
      height: 48,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _onTap,
        child: Padding(
          padding: EdgeInsets.fromLTRB(look.gap, 0, look.gap, look.gap / 2 + 2),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: on ? look.accent : look.surface,
              borderRadius: BorderRadius.circular(look.radius.clamp(4, 22)),
              border: Border.all(color: on ? look.accent : look.rim),
            ),
            child: Center(
              child: Text(
                _taps == 0 ? 'Tap' : 'Tapped $_taps',
                style: base.copyWith(fontWeight: FontWeight.w500, color: on ? look.onAccent : look.ink),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
