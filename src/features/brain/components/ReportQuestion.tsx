import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { reportQuestion, type ReportReason } from '@/features/questions/report';
import { colors, depth, space } from '@/theme/tokens';

const REASONS: { reason: ReportReason; label: string }[] = [
  { reason: 'wrong', label: 'Wrong answer' },
  { reason: 'unclear', label: 'Unclear' },
  { reason: 'offensive', label: 'Offensive' },
];

/**
 * "Report a problem" under a question's feedback. Remount it per question (key={q.id}).
 * Works offline: the report is queued and uploaded later.
 */
export function ReportQuestion({ questionId }: { questionId: string }) {
  const [state, setState] = useState<'closed' | 'open' | 'sent'>('closed');

  if (state === 'sent') {
    return (
      <View style={styles.row}>
        <Ionicons name="checkmark-circle" size={18} color={colors.textMuted} />
        <AppText variant="caption" color={colors.textMuted}>
          Thanks! We&apos;ll check this question.
        </AppText>
      </View>
    );
  }

  if (state === 'open') {
    return (
      <View style={styles.open}>
        <AppText variant="micro" uppercase color={colors.textMuted}>
          What&apos;s wrong with it?
        </AppText>
        <View style={styles.reasons}>
          {REASONS.map((r) => (
            <ChunkyButton
              key={r.reason}
              label={r.label}
              tone="neutral"
              size="sm"
              style={styles.reason}
              onPress={() => {
                reportQuestion(questionId, r.reason);
                setState('sent');
              }}
            />
          ))}
        </View>
        <Pressable onPress={() => setState('closed')} style={styles.row} accessibilityRole="button">
          <AppText variant="caption" color={colors.textMuted}>
            Cancel
          </AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable onPress={() => setState('open')} style={styles.row} accessibilityRole="button" accessibilityLabel="Report a problem with this question">
      <Ionicons name="flag-outline" size={16} color={colors.textMuted} />
      <AppText variant="caption" color={colors.textMuted}>
        Report a problem
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: depth.minTap,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  open: { gap: space.sm, alignItems: 'center' },
  reasons: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
  reason: { flex: 1 },
});
