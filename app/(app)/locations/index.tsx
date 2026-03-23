import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { canManageLocations, formatDate } from '../../../lib/helpers';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { EmptyState } from '../../../components/ui/EmptyState';
import { colors, fontSize, spacing } from '../../../lib/theme';
import { Location } from '../../../types/database';

export default function LocationsScreen() {
  const { user } = useAuth();
  const [locations, setLocations] = useState<Location[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const isManager = canManageLocations(user?.role || 'maintenance_staff');

  const fetchLocations = async () => {
    const { data } = await supabase.from('locations').select('*').order('name');
    setLocations(data || []);
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const handleAdd = async () => {
    if (!newName.trim()) {
      Alert.alert('Error', 'Please enter a location name');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('locations').insert({
      name: newName.trim(),
      description: newDesc.trim() || null,
      created_by: user!.id,
    });
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setNewName('');
      setNewDesc('');
      setShowAdd(false);
      fetchLocations();
    }
    setSaving(false);
  };

  const handleDelete = (loc: Location) => {
    Alert.alert('Delete Location', `Delete "${loc.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('locations').delete().eq('id', loc.id);
          fetchLocations();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {isManager && (
        <View style={styles.addSection}>
          {showAdd ? (
            <Card style={styles.addCard}>
              <Input label="Name *" value={newName} onChangeText={setNewName} placeholder="Location name" />
              <Input label="Description" value={newDesc} onChangeText={setNewDesc} placeholder="Optional description" />
              <View style={styles.addBtns}>
                <Button title="Cancel" onPress={() => setShowAdd(false)} variant="outline" size="sm" />
                <Button title="Add" onPress={handleAdd} loading={saving} size="sm" />
              </View>
            </Card>
          ) : (
            <Button
              title="Add Location"
              onPress={() => setShowAdd(true)}
              size="sm"
              icon={<Ionicons name="add" size={18} color={colors.white} />}
            />
          )}
        </View>
      )}

      <FlatList
        data={locations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={async () => {
            setRefreshing(true);
            await fetchLocations();
            setRefreshing(false);
          }} />
        }
        renderItem={({ item: loc }) => (
          <Card style={styles.locCard}>
            <View style={styles.locRow}>
              <Ionicons name="location" size={20} color={colors.primary} />
              <View style={styles.locInfo}>
                <Text style={styles.locName}>{loc.name}</Text>
                {loc.description && <Text style={styles.locDesc}>{loc.description}</Text>}
              </View>
              {isManager && (
                <Button
                  title=""
                  onPress={() => handleDelete(loc)}
                  variant="ghost"
                  size="sm"
                  icon={<Ionicons name="trash-outline" size={18} color={colors.danger} />}
                />
              )}
            </View>
          </Card>
        )}
        ListEmptyComponent={<EmptyState icon="location-outline" title="No locations" message="Add locations where materials will be used" />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  addSection: { padding: spacing.md, alignItems: 'flex-end' },
  addCard: { width: '100%' },
  addBtns: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  listContent: { padding: spacing.md, flexGrow: 1 },
  locCard: { marginBottom: spacing.sm },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  locInfo: { flex: 1 },
  locName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  locDesc: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
});
