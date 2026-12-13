import 'dart:math' as math;

import 'package:flutter/foundation.dart';

/// The hit row every slot fills (nav-pill.md, Sizes / Dimensions: `navHeight`).
const double navHeight = 64;

/// The capsule's height and the satellite's side: `navHeight` less `s1` (nav-pill.md, Sizes /
/// Dimensions: `navBarExtent`).
const double navBarExtent = 60;

/// Between the satellite and the capsule (nav-pill.md, Sizes / Dimensions: `navSatelliteGap`).
const double navSatelliteGap = 9;

/// The outer inset at start, end, top and bottom of the 64 row (nav-pill.md, Sizes / Dimensions:
/// `navHorizontalInset`).
const double navHorizontalInset = 12;

/// A slot's preferred width (nav-pill.md, Sizes / Dimensions: `navItemTarget`).
const double navItemTarget = 70;

/// The narrowest a slot may get (nav-pill.md, Sizes / Dimensions: `navItemMinTarget`).
const double navItemMinTarget = 44;

/// How far the scrim reaches above the bar region (nav-pill.md, Sizes / Dimensions: `navScrimRise`).
const double navScrimRise = 24;

/// The badge dot (nav-pill.md, Sizes / Dimensions: `navBadgeDot`).
const double navBadgeDot = 6;

/// A destination's glyph (nav-pill.md, Sizes / Dimensions: `navIcon`).
const double navIcon = 24;

/// The satellite's glyph (nav-pill.md, Sizes / Dimensions: `navSatelliteIcon`).
const double navSatelliteIcon = 22;

/// The most destinations a bar holds (nav-pill.md, Layout & behaviour).
const int navMaxDestinations = 5;

/// The bar region: the 64 row with the outer inset above and below it (nav-pill.md, Sizes /
/// Dimensions: Dock region height).
const double navBarRegion = navHeight + 2 * navHorizontalInset;

/// How far the bar sits above the region's own bottom inset: the safe area beyond the inset
/// (nav-pill.md, Sizes / Dimensions: `barBottom = max(safeBottom, 12) - 12`).
double navBarBottom(double safeBottom) => math.max(safeBottom, navHorizontalInset) - navHorizontalInset;

/// The whole dock region's height: `barBottom + 88 + 24` (nav-pill.md, Sizes / Dimensions).
double navDockHeight(double safeBottom) => navBarBottom(safeBottom) + navBarRegion + navScrimRise;

/// Where the satellite and the capsule sit across the bar (nav-pill.md, Horizontal geometry).
///
/// Every value is in a left-to-right box `maxWidth` wide: a right-to-left bar reverses the
/// destinations and puts the satellite on the right ([satelliteLeft], [capsuleLeft]).
@immutable
class NavPillGeometry {
  const NavPillGeometry({
    required this.inner,
    required this.satelliteExtent,
    required this.gap,
    required this.available,
    required this.destinationWidth,
    required this.slotWidth,
    required this.groupStart,
  });

  /// `maxWidth` less the outer inset on both sides.
  final double inner;

  /// The satellite's width: 60 with one, 0 without.
  final double satelliteExtent;

  /// Satellite to capsule: 9 with a satellite, 0 without.
  final double gap;

  /// What the capsule may take.
  final double available;

  /// The capsule's width.
  final double destinationWidth;

  /// One slot's width: the capsule's, shared equally.
  final double slotWidth;

  /// The left edge of the group (satellite, gap and capsule), centred in [inner].
  final double groupStart;

  /// Satellite, gap and capsule.
  double get groupWidth => satelliteExtent + gap + destinationWidth;

  /// The satellite's left edge: the group's start in left to right, its end in right to left.
  double satelliteLeft({required bool rtl}) => rtl ? groupStart + destinationWidth + gap : groupStart;

  /// The capsule's left edge.
  double capsuleLeft({required bool rtl}) => rtl ? groupStart : groupStart + satelliteExtent + gap;

  @override
  bool operator ==(Object other) =>
      other is NavPillGeometry &&
      other.inner == inner &&
      other.satelliteExtent == satelliteExtent &&
      other.gap == gap &&
      other.available == available &&
      other.destinationWidth == destinationWidth &&
      other.slotWidth == slotWidth &&
      other.groupStart == groupStart;

  @override
  int get hashCode =>
      Object.hash(inner, satelliteExtent, gap, available, destinationWidth, slotWidth, groupStart);

  @override
  String toString() =>
      'NavPillGeometry(capsule $destinationWidth, slot $slotWidth, group from $groupStart, '
      'available $available)';
}

/// `resolveGeometry` (nav-pill.md, Horizontal geometry).
///
/// Slots fill what is available unless [fluid]; a fluid bar hugs `count x 70` and is centred.
/// Slots contract toward 44 before anything overflows; narrower than that is a caller's error.
NavPillGeometry resolveNavPillGeometry({
  required double maxWidth,
  required int destinationCount,
  required bool hasSatellite,
  required bool fluid,
}) {
  assert(
    destinationCount >= 1 && destinationCount <= navMaxDestinations,
    'a nav pill holds one to five destinations',
  );
  final double inner = maxWidth - 2 * navHorizontalInset;
  final double satelliteExtent = hasSatellite ? navBarExtent : 0;
  final double gap = hasSatellite ? navSatelliteGap : 0;
  final double available = inner - satelliteExtent - gap;
  assert(
    available >= destinationCount * navItemMinTarget,
    'a nav pill $maxWidth wide has no room for $destinationCount slots of $navItemMinTarget',
  );
  final double natural = math.max(destinationCount * navItemTarget, navBarExtent);
  final bool fill =
      !fluid || (hasSatellite && natural <= available && available <= destinationCount * navItemTarget);
  final double destinationWidth = fill ? available : math.min(natural, available);
  final double groupWidth = satelliteExtent + gap + destinationWidth;
  return NavPillGeometry(
    inner: inner,
    satelliteExtent: satelliteExtent,
    gap: gap,
    available: available,
    destinationWidth: destinationWidth,
    slotWidth: destinationWidth / destinationCount,
    groupStart: navHorizontalInset + (inner - groupWidth) / 2,
  );
}

/// The visual slot (0 at the capsule's left) under [x], measured from the capsule's left edge.
int navSlotAt(double x, {required double slotWidth, required int count}) =>
    (x / slotWidth).floor().clamp(0, count - 1);

/// Where the selector sits, in visual slots, for a finger at [x]: centred under the finger and
/// kept between the first slot and the last (nav-pill.md, States: Dragging).
double navSelectorAt(double x, {required double slotWidth, required int count}) =>
    (x / slotWidth - 0.5).clamp(0, count - 1).toDouble();

/// The slot a selector at [position] snaps to on release.
int navSnap(double position, {required int count}) => position.round().clamp(0, count - 1);
