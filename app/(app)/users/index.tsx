import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  RefreshControl,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { getRoleLabel } from '../../../lib/helpers';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Profile, UserRole } from '../../../types/database';

const allRoles: UserRole[] = [
  'admin',
  'warehouse_manager',
  'warehouse_staff',
  'maintenance_manager',
  'maintenance_staff',
  'maintenance_trusted',
];

export default function UsersScreen() {
  const { user } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);

  const fetchUsers = async () => {
    const { data } = await supabase.from('profiles').select('*').order('full_name');
    setUsers(data || []);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const updateRole = async (userId: string, role: UserRole) => {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setShowRoleModal(false);
      setEditUser(null);
      fetchUsers();
    }
  };

  const toggleActive = async (profile: Profile) => {
    const action = profile.is_active ? 'deactivate' : 'activate';
    Alert.alert(
      `${action.charAt(0).toUpperCase() + action.slice(1)} User`,
      `${action} ${profile.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            await supabase
              .from('profiles')
              .update({ is_active: !profile.is_active })
              .eq('id', profile.id);
            fetchUsers();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={users}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await fetchUsers();
              setRefreshing(false);
            }}
          />
        }
        renderItem={({ item: profile }) => (
          <Card style={styles.userCard}>
            <View style={styles.userRow}>
              <View style={[styles.avatar, !profile.is_active && styles.avatarInactive]}>
                <Text style={styles.avatarText}>
                  {profile.full_name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{profile.full_name}</Text>
                <Text style={styles.userEmail}>{profile.email}</Text>
                <View style={styles.badgeRow}>
                  <Badge
                    text={getRoleLabel(profile.role)}
                    variant="info"
                  />
                  {!profile.is_active && <Badge text="Inactive" variant="danger" />}
                </View>
              </View>
            </View>
            {profile.id !== user?.id && (
              <View style={styles.actionRow}>
                <Button
                  title="Change Role"
                  onPress={() => {
                    setEditUser(profile);
                    setShowRoleModal(true);
                  }}
                  variant="outline"
                  size="sm"
                />
                <Button
                  title={profile.is_active ? 'Deactivate' : 'Activate'}
                  onPress={() => toggleActive(profile)}
                  variant={profile.is_active ? 'danger' : 'primary'}
                  size="sm"
                />
              </View>
            )}
          </Card>
        )}
        ListEmptyComponent={<EmptyState icon="people-outline" title="No users" />}
      />

      <Modal visible={showRoleModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Role</Text>
            <Text style={styles.modalSubtitle}>{editUser?.full_name}</Text>
            {allRoles.map((role) => (
              <TouchableOpacity
                key={role}
                style={[styles.roleOption, editUser?.role === role && styles.roleOptionActive]}
                onPress={() => editUser && updateRole(editUser.id, role)}
              >
                <Text
                  style={[styles.roleOptionText, editUser?.role === role && styles.roleOptionTextActive]}
                >
                  {getRoleLabel(role)}
                </Text>
                {editUser?.role === role && (
                  <Ionicons name="checkmark" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
            <Button
              title="Cancel"
              onPress={() => {
                setShowRoleModal(false);
                setEditUser(null);
              }}
              variant="outline"
              style={{ marginTop: spacing.md }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.md, flexGrow: 1 },
  userCard: { marginBottom: spacing.sm },
  userRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarInactive: { backgroundColor: colors.textLight },
  avatarText: { color: colors.white, fontWeight: '700', fontSize: fontSize.lg },
  userInfo: { flex: 1 },
  userName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  userEmail: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface, borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl, padding: spacing.lg,
  },
  modalTitle: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  modalSubtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: spacing.md },
  roleOption: {
    paddingVertical: spacing.md, paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
    marginBottom: spacing.xs,
  },
  roleOptionActive: { backgroundColor: colors.primaryLight + '15' },
  roleOptionText: { fontSize: fontSize.md, color: colors.text },
  roleOptionTextActive: { color: colors.primary, fontWeight: '600' },
});
