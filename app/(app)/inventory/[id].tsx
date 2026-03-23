import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { canManageInventory } from '../../../lib/helpers';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Item } from '../../../types/database';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitType, setUnitType] = useState('');
  const [threshold, setThreshold] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchItem();
  }, [id]);

  const fetchItem = async () => {
    const { data } = await supabase
      .from('items')
      .select('*, category:categories(*)')
      .eq('id', id)
      .single();
    if (data) {
      const itemData = data as any;
      setItem(itemData);
      setName(itemData.name);
      setDescription(itemData.description || '');
      setQuantity(String(itemData.quantity));
      setUnitType(itemData.unit_type);
      setThreshold(String(itemData.low_stock_threshold));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('items')
      .update({
        name,
        description: description || null,
        quantity: parseInt(quantity) || 0,
        unit_type: unitType,
        low_stock_threshold: parseInt(threshold) || 5,
      })
      .eq('id', id);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      await supabase.from('activity_logs').insert({
        user_id: user!.id,
        action: 'update_item',
        entity_type: 'item',
        entity_id: id,
        details: { name, quantity: parseInt(quantity) },
      });
      setEditing(false);
      fetchItem();
    }
    setSaving(false);
  };

  const handleDelete = () => {
    Alert.alert('Delete Item', 'Are you sure you want to delete this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('items').delete().eq('id', id);
          router.back();
        },
      },
    ]);
  };

  if (!item) {
    return (
      <View style={styles.loading}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const isLowStock = item.quantity <= item.low_stock_threshold;
  const isManager = canManageInventory(user?.role || 'maintenance_staff');

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.image} />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Ionicons name="cube-outline" size={64} color={colors.textLight} />
        </View>
      )}

      <View style={styles.content}>
        {editing ? (
          <>
            <Input label="Name" value={name} onChangeText={setName} />
            <Input
              label="Description"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />
            <View style={styles.row}>
              <Input
                label="Quantity"
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="number-pad"
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Unit Type"
                value={unitType}
                onChangeText={setUnitType}
                containerStyle={{ flex: 1 }}
              />
            </View>
            <Input
              label="Low Stock Threshold"
              value={threshold}
              onChangeText={setThreshold}
              keyboardType="number-pad"
            />
            <View style={styles.btnRow}>
              <Button title="Cancel" onPress={() => setEditing(false)} variant="outline" />
              <Button title="Save" onPress={handleSave} loading={saving} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.titleRow}>
              <Text style={styles.itemName}>{item.name}</Text>
              {isLowStock && <Badge text="Low Stock" variant="danger" />}
            </View>

            <Text style={styles.category}>
              {(item as any).category?.name || 'Uncategorized'}
            </Text>

            {item.description && (
              <Text style={styles.description}>{item.description}</Text>
            )}

            <Card style={styles.statsCard}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>In Stock</Text>
                <Text style={[styles.statValue, isLowStock && { color: colors.danger }]}>
                  {item.quantity}
                </Text>
                <Text style={styles.statUnit}>{item.unit_type}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Low Threshold</Text>
                <Text style={styles.statValue}>{item.low_stock_threshold}</Text>
                <Text style={styles.statUnit}>{item.unit_type}</Text>
              </View>
            </Card>

            {isManager && (
              <View style={styles.btnRow}>
                <Button
                  title="Edit"
                  onPress={() => setEditing(true)}
                  variant="outline"
                  icon={<Ionicons name="create-outline" size={18} color={colors.primary} />}
                />
                <Button
                  title="Delete"
                  onPress={handleDelete}
                  variant="danger"
                  icon={<Ionicons name="trash-outline" size={18} color={colors.white} />}
                />
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: 250,
  },
  imagePlaceholder: {
    width: '100%',
    height: 200,
    backgroundColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  itemName: {
    fontSize: fontSize.xxl,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  category: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  description: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  statsCard: {
    flexDirection: 'row',
    marginBottom: spacing.lg,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  statValue: {
    fontSize: fontSize.xxl,
    fontWeight: '700',
    color: colors.text,
  },
  statUnit: {
    fontSize: fontSize.xs,
    color: colors.textLight,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  btnRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
