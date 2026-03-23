import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../../lib/theme';

export default function ReportsLayout() {
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.primary,
      headerTitleStyle: { fontWeight: '600' },
    }}>
      <Stack.Screen name="index" options={{ title: 'Reports' }} />
      <Stack.Screen name="activity" options={{ title: 'Activity Log' }} />
    </Stack>
  );
}
