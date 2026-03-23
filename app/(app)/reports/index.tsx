import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { Card } from '../../../components/ui/Card';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';

interface ReportStats {
  todayOrders: number;
  todayCompleted: number;
  todayItemsUsed: number;
  lowStockItems: number;
  weekOrders: number;
  weekCompleted: number;
  weekItemsUsed: number;
}

export default function ReportsScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<ReportStats>({
    todayOrders: 0,
    todayCompleted: 0,
    todayItemsUsed: 0,
    lowStockItems: 0,
    weekOrders: 0,
    weekCompleted: 0,
    weekItemsUsed: 0,
  });
  const [topItems, setTopItems] = useState<{ name: string; total: number }[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    weekAgo.setHours(0, 0, 0, 0);

    const [todayOrdersRes, todayCompletedRes, weekOrdersRes, weekCompletedRes, lowStockRes] =
      await Promise.all([
        supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', today.toISOString()),
        supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', today.toISOString()).eq('status', 'collected'),
        supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', weekAgo.toISOString()),
        supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', weekAgo.toISOString()).eq('status', 'collected'),
        supabase.from('items').select('id', { count: 'exact', head: true }).filter('quantity', 'lte', 'low_stock_threshold'),
      ]);

    setStats({
      todayOrders: todayOrdersRes.count || 0,
      todayCompleted: todayCompletedRes.count || 0,
      todayItemsUsed: 0,
      lowStockItems: lowStockRes.count || 0,
      weekOrders: weekOrdersRes.count || 0,
      weekCompleted: weekCompletedRes.count || 0,
      weekItemsUsed: 0,
    });

    // Top items this week
    const { data: recentItems } = await supabase
      .from('order_items')
      .select('quantity_requested, item:items(name)')
      .gte('order_id', weekAgo.toISOString());
    // Simple aggregation
    const itemMap: Record<string, number> = {};
    (recentItems || []).forEach((oi: any) => {
      const name = oi.item?.name || 'Unknown';
      itemMap[name] = (itemMap[name] || 0) + oi.quantity_requested;
    });
    const sorted = Object.entries(itemMap)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    setTopItems(sorted);
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => {
        setRefreshing(true);
        await fetchStats();
        setRefreshing(false);
      }} />}
    >
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Daily Summary</Text>
        <View style={styles.statsRow}>
          <Card style={styles.statCard}>
            <Ionicons name="cart" size={24} color={colors.info} />
            <Text style={styles.statValue}>{stats.todayOrders}</Text>
            <Text style={styles.statLabel}>Orders Placed</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            <Text style={styles.statValue}>{stats.todayCompleted}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="warning" size={24} color={colors.danger} />
            <Text style={styles.statValue}>{stats.lowStockItems}</Text>
            <Text style={styles.statLabel}>Low Stock</Text>
          </Card>
        </View>

        <Text style={styles.sectionTitle}>Weekly Summary</Text>
        <Card style={styles.weekCard}>
          <View style={styles.weekRow}>
            <View style={styles.weekStat}>
              <Text style={styles.weekValue}>{stats.weekOrders}</Text>
              <Text style={styles.weekLabel}>Total Orders</Text>
            </View>
            <View style={styles.weekStat}>
              <Text style={styles.weekValue}>{stats.weekCompleted}</Text>
              <Text style={styles.weekLabel}>Completed</Text>
            </View>
          </View>
        </Card>

        {topItems.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Most Used Items (This Week)</Text>
            {topItems.map((item, i) => (
              <Card key={item.name} style={styles.topItemCard}>
                <View style={styles.topItemRow}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.topItemName}>{item.name}</Text>
                  <Text style={styles.topItemQty}>{item.total} units</Text>
                </View>
              </Card>
            ))}
          </>
        )}

        <TouchableOpacity
          style={styles.activityLink}
          onPress={() => router.push('/(app)/reports/activity')}
        >
          <Ionicons name="list" size={20} color={colors.primary} />
          <Text style={styles.activityLinkText}>View Activity Log</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.md },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  statValue: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.text, marginTop: spacing.xs },
  statLabel: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, textAlign: 'center' },
  weekCard: { marginBottom: spacing.sm },
  weekRow: { flexDirection: 'row' },
  weekStat: { flex: 1, alignItems: 'center' },
  weekValue: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.primary },
  weekLabel: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  topItemCard: { marginBottom: spacing.xs },
  topItemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rankBadge: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center', justifyContent: 'center',
  },
  rankText: { fontSize: fontSize.sm, fontWeight: '700', color: colors.primary },
  topItemName: { flex: 1, fontSize: fontSize.md, fontWeight: '500', color: colors.text },
  topItemQty: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textSecondary },
  activityLink: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface, borderRadius: borderRadius.lg,
    padding: spacing.md, marginTop: spacing.lg,
  },
  activityLinkText: { flex: 1, fontSize: fontSize.md, fontWeight: '500', color: colors.primary },
});
