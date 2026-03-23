import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../../lib/theme';

export default function InventoryLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="[id]" options={{ title: 'Item Details' }} />
      <Stack.Screen name="add" options={{ title: 'Add Item' }} />
      <Stack.Screen name="alerts" options={{ title: 'Stock Alerts' }} />
    </Stack>
  );
}
