import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { COLORS } from '../theme';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['•', '0', '×'],
];

interface KeypadProps {
  value: string;
  onChange: (next: string) => void;
}

export function NumericKeypad({ value, onChange }: KeypadProps) {
  const press = (key: string) => {
    if (key === '×') {
      onChange(value.slice(0, -1));
      return;
    }
    if (key === '•') {
      if (value.includes('.')) return;
      onChange(value ? value + '.' : '0.');
      return;
    }
    const [whole, dec] = value.split('.');
    if (dec !== undefined) {
      if (dec.length >= 2) return;
      onChange(value + key);
      return;
    }
    if (whole.length >= 7) return;
    if (value === '0') {
      onChange(key);
      return;
    }
    onChange(value + key);
  };

  return (
    <View style={styles.tray}>
      {ROWS.map((row, idx) => (
        <View key={idx} style={styles.row}>
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === '×' ? 'Delete' : key === '•' ? 'Decimal point' : key}
              onPress={() => press(key)}
              style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.65 }]}
            >
              <GlassSurface variant="keypadKey" radius={28} style={styles.key}>
                <Text style={[styles.keyText, key === '×' && styles.delText, key === '•' && styles.dotText]}>
                  {key}
                </Text>
              </GlassSurface>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    direction: 'ltr',
    backgroundColor: '#121318',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.11)',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 22,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  key: {
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 21,
    fontWeight: '300',
  },
  delText: {
    fontSize: 23,
    fontWeight: '300',
    color: 'rgba(255, 255, 255, 0.78)',
  },
  dotText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.78)',
  },
});
