import React from 'react';
import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="inventory" />
      <Stack.Screen name="orders" />
      <Stack.Screen name="locations" />
      <Stack.Screen name="users" />
      <Stack.Screen name="reports" />
    </Stack>
  );
}
