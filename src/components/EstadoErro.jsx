import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Text } from 'react-native-paper';

export default function ErrorState({
  title = 'Erro de conexão',
  message = 'Não foi possível carregar os dados. Verifique sua conexão com a internet e tente novamente.',
  onRetry,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons name="wifi-off" size={38} color="#EF4444" />
      </View>

      <Text variant="titleMedium" style={styles.title}>
        {title}
      </Text>

      <Text variant="bodyMedium" style={styles.message}>
        {message}
      </Text>

      {onRetry ? (
        <Button
          mode="contained"
          icon="refresh"
          onPress={onRetry}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          Tentar novamente
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#0F172A',
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  button: {
    borderRadius: 12,
    backgroundColor: '#0D9488',
  },
  buttonContent: {
    paddingHorizontal: 12,
    height: 44,
  },
});
