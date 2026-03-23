import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { needsApproval } from '../../../lib/helpers';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Item, Location } from '../../../types/database';

interface CartItem {
  item: Item;
  quantity: number;
}

export default function CreateOrderScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<'items' | 'review'>('items');

  useEffect(() => {
    supabase
      .from('items')
      .select('*, category:categories(*)')
      .gt('quantity', 0)
      .order('name')
      .then(({ data }) => setItems((data as any) || []));

    supabase
      .from('locations')
      .select('*')
      .order('name')
      .then(({ data }) => setLocations(data || []));
  }, []);

  const addToCart = (item: Item) => {
    const existing = cart.find((c) => c.item.id === item.id);
    if (existing) {
      setCart(
        cart.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        )
      );
    } else {
      setCart([...cart, { item, quantity: 1 }]);
    }
  };

  const updateCartQty = (itemId: string, qty: number) => {
    if (qty <= 0) {
      setCart(cart.filter((c) => c.item.id !== itemId));
    } else {
      setCart(cart.map((c) => (c.item.id === itemId ? { ...c, quantity: qty } : c)));
    }
  };

  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a location');
      return;
    }
    if (cart.length === 0) {
      Alert.alert('Error', 'Please add items to your order');
      return;
    }

    setSubmitting(true);
    try {
      const requiresApproval = needsApproval(user?.role || 'maintenance_staff');
      const status = requiresApproval ? 'pending_approval' : 'approved';

      const { data: order, error } = await supabase
        .from('orders')
        .insert({
          ordered_by: user!.id,
          location_id: selectedLocation,
          status,
          notes: notes.trim() || null,
          approved_by: requiresApproval ? null : user!.id,
          approved_at: requiresApproval ? null : new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      const orderItems = cart.map((c) => ({
        order_id: order.id,
        item_id: c.item.id,
        quantity_requested: c.quantity,
      }));

      const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
      if (itemsError) throw itemsError;

      await supabase.from('activity_logs').insert({
        user_id: user!.id,
        action: 'create_order',
        entity_type: 'order',
        entity_id: order.id,
        details: { status, item_count: cart.length },
      });

      Alert.alert(
        'Order Submitted',
        requiresApproval
          ? 'Your order has been submitted for approval.'
          : 'Your order has been sent to the warehouse.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'review') {
    return (
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <Text style={styles.stepTitle}>Review Order</Text>

          <Text style={styles.sectionLabel}>Location *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.locScroll}>
            {locations.map((loc) => (
              <TouchableOpacity
                key={loc.id}
                style={[styles.locChip, selectedLocation === loc.id && styles.locChipActive]}
                onPress={() => setSelectedLocation(loc.id)}
              >
                <Text style={[styles.locChipText, selectedLocation === loc.id && styles.locChipTextActive]}>
                  {loc.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>Items ({cart.length})</Text>
          {cart.map((c) => (
            <Card key={c.item.id} style={styles.cartCard}>
              <View style={styles.cartRow}>
                <View style={styles.cartInfo}>
                  <Text style={styles.cartItemName}>{c.item.name}</Text>
                  <Text style={styles.cartItemUnit}>
                    Available: {c.item.quantity} {c.item.unit_type}
                  </Text>
                </View>
                <View style={styles.qtyControls}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateCartQty(c.item.id, c.quantity - 1)}
                  >
                    <Ionicons name="remove" size={18} color={colors.primary} />
                  </TouchableOpacity>
                  <Text style={styles.qtyText}>{c.quantity}</Text>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateCartQty(c.item.id, Math.min(c.quantity + 1, c.item.quantity))}
                  >
                    <Ionicons name="add" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))}

          <Input
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Any special instructions..."
            multiline
            numberOfLines={3}
          />

          <View style={styles.btnRow}>
            <Button title="Back" onPress={() => setStep('items')} variant="outline" />
            <Button title="Submit Order" onPress={handleSubmit} loading={submitting} />
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={colors.textLight} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search items..."
            containerStyle={{ flex: 1, marginBottom: 0 }}
          />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} style={styles.itemsList}>
          {filteredItems.map((item) => {
            const inCart = cart.find((c) => c.item.id === item.id);
            return (
              <TouchableOpacity key={item.id} onPress={() => addToCart(item)}>
                <Card style={styles.itemCard}>
                  <View style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemStock}>
                        {item.quantity} {item.unit_type} available
                      </Text>
                    </View>
                    {inCart ? (
                      <View style={styles.inCartBadge}>
                        <Text style={styles.inCartText}>{inCart.quantity}</Text>
                      </View>
                    ) : (
                      <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    )}
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {cart.length > 0 && (
        <View style={styles.cartBar}>
          <Text style={styles.cartBarText}>
            {cart.length} item(s) · {cart.reduce((sum, c) => sum + c.quantity, 0)} total
          </Text>
          <Button title="Review Order" onPress={() => setStep('review')} size="sm" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: spacing.md },
  stepTitle: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  itemsList: { flex: 1 },
  itemCard: { marginBottom: spacing.sm },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  itemInfo: { flex: 1 },
  itemName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  itemStock: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  inCartBadge: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  inCartText: { color: colors.white, fontWeight: '700', fontSize: fontSize.sm },
  cartBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: spacing.md, backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  cartBarText: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  sectionLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.md },
  locScroll: { marginBottom: spacing.sm },
  locChip: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: borderRadius.full, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, marginRight: spacing.sm,
  },
  locChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  locChipText: { fontSize: fontSize.sm, color: colors.textSecondary },
  locChipTextActive: { color: colors.white },
  cartCard: { marginBottom: spacing.sm },
  cartRow: { flexDirection: 'row', alignItems: 'center' },
  cartInfo: { flex: 1 },
  cartItemName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  cartItemUnit: { fontSize: fontSize.xs, color: colors.textSecondary },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  qtyText: { fontSize: fontSize.md, fontWeight: '700', color: colors.text, minWidth: 24, textAlign: 'center' },
  btnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
});
