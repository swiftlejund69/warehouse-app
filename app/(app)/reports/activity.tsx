import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { formatDate } from '../../../lib/helpers';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { ActivityLog } from '../../../types/database';

const actionIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
  create_order: 'cart',
  order_approved: 'checkmark-circle',
  order_rejected: 'close-circle',
  order_picking: 'hand-left',
  order_ready: 'bag-check',
  order_collected: 'bag-handle',
  order_cancelled: 'ban',
  create_item: 'add-circle',
  update_item: 'create',
  delete_item: 'trash',
};

export default function ActivityLogScreen() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = async () => {
    const { data } = await supabase
      .from('activity_logs')
      .select('*, user:profiles(*)')
      .order('created_at', { ascending: false })
      .limit(100);
    setLogs((data as any) || []);
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <FlatList
      data={logs}
      keyExtractor={(item) => item.id}
      style={styles.container}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={async () => {
          setRefreshing(true);
          await fetchLogs();
          setRefreshing(false);
        }} />
      }
      renderItem={({ item: log }) => (
        <Card style={styles.logCard}>
          <View style={styles.logRow}>
            <View style={styles.iconWrap}>
              <Ionicons
                name={actionIcons[log.action] || 'ellipsis-horizontal'}
                size={18}
                color={colors.primary}
              />
            </View>
            <View style={styles.logInfo}>
              <Text style={styles.logAction}>
                {log.action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </Text>
              <Text style={styles.logUser}>{log.user?.full_name || 'Unknown'}</Text>
              <Text style={styles.logDate}>{formatDate(log.created_at)}</Text>
            </View>
          </View>
        </Card>
      )}
      ListEmptyComponent={
        <EmptyState icon="document-text-outline" title="No activity" message="Activity will appear here as users interact with the system" />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.md, flexGrow: 1 },
  logCard: { marginBottom: spacing.xs },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconWrap: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center', justifyContent: 'center',
  },
  logInfo: { flex: 1 },
  logAction: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  logUser: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  logDate: { fontSize: fontSize.xs, color: colors.textLight, marginTop: 2 },
});
