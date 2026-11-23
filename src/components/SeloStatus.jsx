import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

const STATUS_CONFIG = {
  EM_DIA: {
    label: 'Em dia',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    dotColor: '#10B981',
    textColor: '#047857',
  },
  PROXIMA: {
    label: 'Próxima',
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    dotColor: '#F59E0B',
    textColor: '#B45309',
  },
  ATRASADA: {
    label: 'Atrasada',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    dotColor: '#EF4444',
    textColor: '#B91C1C',
  },
};

export default function StatusBadge({ status = 'EM_DIA', style }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.EM_DIA;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.backgroundColor,
          borderColor: config.borderColor,
        },
        style,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: config.dotColor }]} />
      <Text
        variant="labelSmall"
        style={[styles.label, { color: config.textColor }]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontWeight: '700',
  },
});
