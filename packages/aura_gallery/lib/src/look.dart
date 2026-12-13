import 'package:flutter/widgets.dart';

import 'environment.dart';

/// Placeholder styling derived from the environment, so a flip on `<html>`
/// shows on screen. The real values come from Aura's tokens later.
@immutable
class Look {
  factory Look.of(AuraEnvironment env) {
    final bool dark = env.brightness == Brightness.dark;
    final bool black = env.palette == 'black';
    return Look._(
      surface: dark ? (black ? const Color(0xFF0B0B0C) : const Color(0xFF1B1D23)) : const Color(0xFFFFFFFF),
      ink: dark ? const Color(0xFFF2F2F5) : const Color(0xFF1C1C1F),
      quiet: dark ? const Color(0x99F2F2F5) : const Color(0x991C1C1F),
      rim: dark ? const Color(0x1FFFFFFF) : const Color(0x14000000),
      accent: black ? const Color(0xFFFF9F0A) : const Color(0xFF5856D6),
      onAccent: const Color(0xFFFFFFFF),
      radius: switch (env.radius) {
        'sharp' => 4,
        'pill' => 28,
        _ => 16,
      },
      gap: switch (env.density) {
        'compact' => 6,
        'spacious' => 16,
        _ => 10,
      },
      shadows: switch (env.card) {
        'flat' => const <BoxShadow>[],
        'elevated' => <BoxShadow>[
          BoxShadow(
            color: Color(dark ? 0x99000000 : 0x2E000000),
            blurRadius: 24,
            offset: const Offset(0, 10),
          ),
        ],
        _ => <BoxShadow>[
          BoxShadow(color: Color(dark ? 0x66000000 : 0x14000000), blurRadius: 10, offset: const Offset(0, 3)),
        ],
      },
    );
  }

  const Look._({
    required this.surface,
    required this.ink,
    required this.quiet,
    required this.rim,
    required this.accent,
    required this.onAccent,
    required this.radius,
    required this.gap,
    required this.shadows,
  });

  final Color surface;
  final Color ink;
  final Color quiet;
  final Color rim;
  final Color accent;
  final Color onAccent;
  final double radius;
  final double gap;
  final List<BoxShadow> shadows;

  BoxDecoration card() => BoxDecoration(
    color: surface,
    borderRadius: BorderRadius.circular(radius),
    border: Border.all(color: rim),
    boxShadow: shadows,
  );
}
