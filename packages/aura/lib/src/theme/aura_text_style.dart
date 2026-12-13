import 'package:flutter/widgets.dart';

/// Lets a role or slot style take its ink where it is used, as the component specs write it:
/// `aura.typography.title(color: aura.colors.ink.primary)`. The theme leaves text colour unset.
extension AuraTextStyleInk on TextStyle {
  TextStyle call({Color? color}) => copyWith(color: color);
}
