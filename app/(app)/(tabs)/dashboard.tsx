import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../lib/auth';
import { supabase } from '../../../lib/supabase';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { getRoleLabel, getStatusLabel, getStatusVariant, formatDate } from '../../../lib/helpers';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Order, StockAlert } from '../../../types/database';

interface DashboardStats {
  totalItems: number;
  lowStockCount: number;
  pendingOrders: number;
  todayOrders: number;
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    totalItems: 0,
    lowStockCount: 0,
    pendingOrders: 0,
    todayOrders: 0,
  });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [itemsRes, lowStockRes, pendingRes, todayRes, ordersRes, alertsRes] =
      await Promise.all([
        supabase.from('items').select('id', { count: 'exact', head: true }),
        supabase
          .from('items')
          .select('id', { count: 'exact', head: true })
          .filter('quantity', 'lte', 'low_stock_threshold'),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending_approval'),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', today.toISOString()),
        supabase
          .from('orders')
          .select('*, ordered_by_profile:profiles!orders_ordered_by_fkey(*), location:locations(*)')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('stock_alerts')
          .select('*, item:items(*)')
          .eq('acknowledged', false)
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

    setStats({
      totalItems: itemsRes.count || 0,
      lowStockCount: lowStockRes.count || 0,
      pendingOrders: pendingRes.count || 0,
      todayOrders: todayRes.count || 0,
    });
    setRecentOrders((ordersRes.data as any) || []);
    setAlerts((alertsRes.data as any) || []);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const statCards = [
    {
      label: 'Total Items',
      value: stats.totalItems,
      icon: 'cube' as const,
      color: colors.primary,
      bg: '#EBF5FF',
    },
    {
      label: 'Low Stock',
      value: stats.lowStockCount,
      icon: 'warning' as const,
      color: colors.warning,
      bg: '#FEF3C7',
    },
    {
      label: 'Pending Orders',
      value: stats.pendingOrders,
      icon: 'time' as const,
      color: colors.info,
      bg: '#DBEAFE',
    },
    {
      label: "Today's Orders",
      value: stats.todayOrders,
      icon: 'today' as const,
      color: colors.success,
      bg: '#D1FAE5',
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.full_name || 'User'}</Text>
        </View>
        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>{getRoleLabel(user?.role || 'maintenance_staff')}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsGrid}>
          {statCards.map((stat) => (
            <Card key={stat.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: stat.bg }]}>
                <Ionicons name={stat.icon} size={22} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </Card>
          ))}
        </View>

        {alerts.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Stock Alerts</Text>
            {alerts.map((alert) => (
              <Card key={alert.id} style={styles.alertCard}>
                <Ionicons name="alert-circle" size={20} color={colors.danger} />
                <View style={styles.alertContent}>
                  <Text style={styles.alertText}>{alert.item?.name || 'Unknown item'}</Text>
                  <Text style={styles.alertSub}>
                    Stock: {alert.item?.quantity} {alert.item?.unit_type}
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          {recentOrders.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyText}>No recent orders</Text>
            </Card>
          ) : (
            recentOrders.map((order) => (
              <TouchableOpacity
                key={order.id}
                onPress={() => router.push(`/(app)/orders/${order.id}`)}
              >
                <Card style={styles.orderCard}>
                  <View style={styles.orderHeader}>
                    <Text style={styles.orderNumber}>{order.order_number}</Text>
                    <Badge
                      text={getStatusLabel(order.status)}
                      variant={getStatusVariant(order.status)}
                    />
                  </View>
                  <Text style={styles.orderDetail}>
                    By: {(order as any).ordered_by_profile?.full_name || 'Unknown'}
                  </Text>
                  <Text style={styles.orderDetail}>
                    Location: {(order as any).location?.name || 'Unknown'}
                  </Text>
                  <Text style={styles.orderDate}>{formatDate(order.created_at)}</Text>
                </Card>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  greeting: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  userName: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
  },
  roleBadge: {
    backgroundColor: colors.primaryLight + '20',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
  },
  roleText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.primary,
  },
  content: {
    flex: 1,
    padding: spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    width: '48%' as any,
    flexGrow: 1,
    flexBasis: '45%',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: fontSize.xxl,
    fontWeight: '700',
    color: colors.text,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  alertContent: {
    flex: 1,
  },
  alertText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.text,
  },
  alertSub: {
    fontSize: fontSize.xs,
    color: colors.danger,
  },
  orderCard: {
    marginBottom: spacing.sm,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  orderNumber: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.primary,
  },
  orderDetail: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  orderDate: {
    fontSize: fontSize.xs,
    color: colors.textLight,
    marginTop: spacing.xs,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.textLight,
  },
});
