import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { colors, fontSize, spacing } from '../../../lib/theme';
import { StockAlert } from '../../../types/database';

export default function StockAlertsScreen() {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAlerts = async () => {
    const { data } = await supabase
      .from('stock_alerts')
      .select('*, item:items(*)')
      .eq('acknowledged', false)
      .order('created_at', { ascending: false });
    setAlerts((data as any) || []);
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const acknowledgeAlert = async (alertId: string) => {
    await supabase.from('stock_alerts').update({ acknowledged: true }).eq('id', alertId);
    fetchAlerts();
  };

  return (
    <FlatList
      data={alerts}
      keyExtractor={(item) => item.id}
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => {
        setRefreshing(true);
        await fetchAlerts();
        setRefreshing(false);
      }} />}
      renderItem={({ item: alert }) => (
        <Card style={styles.alertCard}>
          <View style={styles.alertHeader}>
            <Ionicons name="alert-circle" size={24} color={colors.danger} />
            <View style={styles.alertInfo}>
              <Text style={styles.alertName}>{alert.item?.name || 'Unknown'}</Text>
              <Text style={styles.alertStock}>
                Stock: {alert.item?.quantity} / Threshold: {alert.item?.low_stock_threshold}
              </Text>
            </View>
          </View>
          <Button
            title="Acknowledge"
            onPress={() => acknowledgeAlert(alert.id)}
            variant="outline"
            size="sm"
          />
        </Card>
      )}
      ListEmptyComponent={
        <EmptyState icon="checkmark-circle" title="No alerts" message="All stock levels are healthy" />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, flexGrow: 1 },
  alertCard: { marginBottom: spacing.sm },
  alertHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  alertInfo: { flex: 1 },
  alertName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  alertStock: { fontSize: fontSize.sm, color: colors.danger },
});
