/// The seven neutral hues' picking rule (avatar.md, Picking the hue).
///
/// Uppercases the first two UTF-16 units of [initials] (all of it when shorter) and returns the
/// string that is both drawn and hashed.
String avatarKey(String initials) =>
    (initials.length > 2 ? initials.substring(0, 2) : initials).toUpperCase();

/// The index 0..6 into indigo, violet, blueTeal, berry, rose, gold, slate for [initials].
///
/// hash = hash * 31 + unit, wrapped to unsigned 32 bits, over the uppercased key; then mod 7.
int avatarHueIndex(String initials) {
  int hash = 0;
  for (final int unit in avatarKey(initials).codeUnits) {
    hash = (hash * 31 + unit) & 0xFFFFFFFF;
  }
  return hash % 7;
}
