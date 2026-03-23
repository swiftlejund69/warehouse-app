import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import {
  getStatusLabel,
  getStatusVariant,
  formatDate,
  canApproveOrders,
  canPickOrders,
} from '../../../lib/helpers';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Order, OrderStatus } from '../../../types/database';

const statusFilters: { label: string; value: OrderStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending_approval' },
  { label: 'Approved', value: 'approved' },
  { label: 'Picking', value: 'picking' },
  { label: 'Ready', value: 'ready' },
  { label: 'Collected', value: 'collected' },
];

export default function OrdersScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    let query = supabase
      .from('orders')
      .select(
        '*, ordered_by_profile:profiles!orders_ordered_by_fkey(*), location:locations(*), order_items(*, item:items(*))'
      )
      .order('created_at', { ascending: false });

    if (filter !== 'all') {
      query = query.eq('status', filter);
    }

    // Maintenance staff only see their own orders
    if (
      user?.role === 'maintenance_staff' ||
      user?.role === 'maintenance_trusted'
    ) {
      query = query.eq('ordered_by', user.id);
    }

    const { data } = await query;
    setOrders((data as any) || []);
    setLoading(false);
  }, [filter, user]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  const renderOrder = ({ item: order }: { item: Order }) => {
    const itemCount = order.order_items?.length || 0;
    return (
      <TouchableOpacity onPress={() => router.push(`/(app)/orders/${order.id}`)}>
        <Card style={styles.orderCard}>
          <View style={styles.orderHeader}>
            <View>
              <Text style={styles.orderNumber}>{order.order_number}</Text>
              <Text style={styles.orderBy}>
                {(order as any).ordered_by_profile?.full_name || 'Unknown'}
              </Text>
            </View>
            <Badge
              text={getStatusLabel(order.status)}
              variant={getStatusVariant(order.status)}
            />
          </View>
          <View style={styles.orderDetails}>
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.detailText}>
                {(order as any).location?.name || 'Unknown'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="cube-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.detailText}>{itemCount} item(s)</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.detailText}>{formatDate(order.created_at)}</Text>
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Orders</Text>
        <Button
          title="New Order"
          onPress={() => router.push('/(app)/orders/create')}
          size="sm"
          icon={<Ionicons name="add" size={18} color={colors.white} />}
        />
      </View>

      <FlatList
        horizontal
        data={statusFilters}
        keyExtractor={(item) => item.value}
        renderItem={({ item: f }) => (
          <TouchableOpacity
            style={[styles.filterChip, filter === f.value && styles.filterChipActive]}
            onPress={() => setFilter(f.value)}
          >
            <Text
              style={[
                styles.filterChipText,
                filter === f.value && styles.filterChipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        )}
        style={styles.filterList}
        contentContainerStyle={styles.filterListContent}
        showsHorizontalScrollIndicator={false}
      />

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={renderOrder}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon="cart-outline"
              title="No orders found"
              message="Create a new order to request materials"
            />
          ) : null
        }
      />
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
  title: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
  },
  filterList: {
    maxHeight: 50,
    marginTop: spacing.sm,
  },
  filterListContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: colors.white,
  },
  listContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  orderCard: {
    marginBottom: spacing.sm,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  orderNumber: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.primary,
  },
  orderBy: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  orderDetails: {
    gap: spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
});
