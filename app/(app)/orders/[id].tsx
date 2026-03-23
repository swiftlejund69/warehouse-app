import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import {
  getStatusLabel,
  getStatusVariant,
  formatDate,
  canApproveOrders,
  canPickOrders,
} from '../../../lib/helpers';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { colors, fontSize, spacing } from '../../../lib/theme';
import { Order, OrderStatus } from '../../../types/database';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchOrder = async () => {
    const { data } = await supabase
      .from('orders')
      .select(
        `*, ordered_by_profile:profiles!orders_ordered_by_fkey(*),
         approved_by_profile:profiles!orders_approved_by_fkey(*),
         picked_by_profile:profiles!orders_picked_by_fkey(*),
         location:locations(*),
         order_items(*, item:items(*))`
      )
      .eq('id', id)
      .single();
    setOrder(data as any);
  };

  useEffect(() => {
    fetchOrder();
  }, [id]);

  const updateStatus = async (status: OrderStatus, extra: Record<string, any> = {}) => {
    setLoading(true);
    const { error } = await supabase
      .from('orders')
      .update({ status, ...extra })
      .eq('id', id);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      await supabase.from('activity_logs').insert({
        user_id: user!.id,
        action: `order_${status}`,
        entity_type: 'order',
        entity_id: id,
        details: { previous_status: order?.status },
      });

      // If collected, deduct stock
      if (status === 'collected' && order?.order_items) {
        for (const oi of order.order_items) {
          const qty = oi.quantity_picked || oi.quantity_requested;
          await supabase.rpc('', {}).then(() => {}); // fallback to manual update
          const { data: currentItem } = await supabase
            .from('items')
            .select('quantity')
            .eq('id', oi.item_id)
            .single();
          if (currentItem) {
            await supabase
              .from('items')
              .update({ quantity: Math.max(0, currentItem.quantity - qty) })
              .eq('id', oi.item_id);
          }
        }
      }

      fetchOrder();
    }
    setLoading(false);
  };

  if (!order) {
    return (
      <View style={styles.loading}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const isApprover = canApproveOrders(user?.role || 'maintenance_staff');
  const isPicker = canPickOrders(user?.role || 'maintenance_staff');

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.orderNumber}>{order.order_number}</Text>
          <Badge
            text={getStatusLabel(order.status)}
            variant={getStatusVariant(order.status)}
          />
        </View>

        <Card style={styles.infoCard}>
          <InfoRow icon="person-outline" label="Ordered by" value={(order as any).ordered_by_profile?.full_name || 'Unknown'} />
          <InfoRow icon="location-outline" label="Location" value={(order as any).location?.name || 'Unknown'} />
          <InfoRow icon="time-outline" label="Created" value={formatDate(order.created_at)} />
          {order.approved_by && (
            <InfoRow icon="checkmark-circle-outline" label="Approved by" value={(order as any).approved_by_profile?.full_name || 'Unknown'} />
          )}
          {order.approved_at && (
            <InfoRow icon="calendar-outline" label="Approved at" value={formatDate(order.approved_at)} />
          )}
          {order.collected_at && (
            <InfoRow icon="bag-check-outline" label="Collected" value={formatDate(order.collected_at)} />
          )}
          {order.notes && (
            <InfoRow icon="document-text-outline" label="Notes" value={order.notes} />
          )}
        </Card>

        <Text style={styles.sectionTitle}>Items</Text>
        {order.order_items?.map((oi) => (
          <Card key={oi.id} style={styles.itemCard}>
            <Text style={styles.itemName}>{oi.item?.name || 'Unknown'}</Text>
            <View style={styles.itemQtyRow}>
              <Text style={styles.itemQty}>
                Requested: {oi.quantity_requested} {oi.item?.unit_type}
              </Text>
              {oi.quantity_picked != null && (
                <Text style={styles.itemPicked}>
                  Picked: {oi.quantity_picked} {oi.item?.unit_type}
                </Text>
              )}
            </View>
          </Card>
        ))}

        {/* Action buttons based on status and role */}
        <View style={styles.actions}>
          {order.status === 'pending_approval' && isApprover && (
            <>
              <Button
                title="Approve"
                onPress={() =>
                  updateStatus('approved', {
                    approved_by: user!.id,
                    approved_at: new Date().toISOString(),
                  })
                }
                loading={loading}
                icon={<Ionicons name="checkmark" size={18} color={colors.white} />}
              />
              <Button
                title="Reject"
                onPress={() => updateStatus('rejected')}
                variant="danger"
                loading={loading}
                icon={<Ionicons name="close" size={18} color={colors.white} />}
              />
            </>
          )}

          {order.status === 'approved' && isPicker && (
            <Button
              title="Start Picking"
              onPress={() => updateStatus('picking', { picked_by: user!.id })}
              loading={loading}
            />
          )}

          {order.status === 'picking' && isPicker && (
            <Button
              title="Mark Ready"
              onPress={() => updateStatus('ready')}
              loading={loading}
            />
          )}

          {order.status === 'ready' && (isPicker || order.ordered_by === user?.id) && (
            <Button
              title="Mark Collected"
              onPress={() =>
                updateStatus('collected', { collected_at: new Date().toISOString() })
              }
              loading={loading}
              icon={<Ionicons name="bag-check" size={18} color={colors.white} />}
            />
          )}

          {['pending_approval', 'approved'].includes(order.status) &&
            (order.ordered_by === user?.id || user?.role === 'admin') && (
              <Button
                title="Cancel Order"
                onPress={() =>
                  Alert.alert('Cancel Order', 'Are you sure?', [
                    { text: 'No', style: 'cancel' },
                    { text: 'Yes', onPress: () => updateStatus('cancelled') },
                  ])
                }
                variant="outline"
                loading={loading}
              />
            )}
        </View>
      </View>
    </ScrollView>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={16} color={colors.textSecondary} />
      <Text style={styles.infoLabel}>{label}:</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.md },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: spacing.md,
  },
  orderNumber: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.primary },
  infoCard: { marginBottom: spacing.md },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  infoLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
  infoValue: { fontSize: fontSize.sm, color: colors.text, flex: 1 },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  itemCard: { marginBottom: spacing.sm },
  itemName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  itemQtyRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  itemQty: { fontSize: fontSize.sm, color: colors.textSecondary },
  itemPicked: { fontSize: fontSize.sm, color: colors.success, fontWeight: '500' },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
});
