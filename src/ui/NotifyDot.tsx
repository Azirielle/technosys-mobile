// NotifyDot: a small red dot in the top-right corner that says "something here needs you" (same part as the admin's).
// ON while work is waiting, OFF once it is done (read-only things count as done once opened).
// Without children it is only the dot, placed on its parent's top-right corner; with children it wraps them.
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTokens } from './useTokens';

export default function NotifyDot({ show = true, label, style, children }: {
  show?: boolean;
  /** What is waiting, in plain words (read by screen readers) */
  label: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const { c } = useTokens();
  const dot = show ? (
    <View
      accessible
      accessibilityLabel={label}
      pointerEvents="none"
      style={{ position: 'absolute', top: -3, right: -5, width: 10, height: 10, borderRadius: 5, backgroundColor: c.error, borderWidth: 2, borderColor: c.card }}
    />
  ) : null;
  if (children === undefined) return dot;
  return <View style={[{ alignSelf: 'flex-start' }, style]}>{children}{dot}</View>;
}
