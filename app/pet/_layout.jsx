import React from 'react';
import { Stack } from 'expo-router';

export default function PetStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        gestureEnabled: true,
        contentStyle: { backgroundColor: '#F8FAFC' },
      }}
    />
  );
}
