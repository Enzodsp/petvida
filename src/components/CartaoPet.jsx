import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  differenceInDays,
  differenceInMonths,
  differenceInYears,
} from 'date-fns';
import { Image, StyleSheet, View } from 'react-native';
import { Surface, Text, TouchableRipple } from 'react-native-paper';
import { converterParaData } from '../utils/statusVacina';
import StatusBadge from './SeloStatus';

function calcularIdadePet(dataNascimento) {
  const nascimento = converterParaData(dataNascimento);
  if (!nascimento) return 'Idade nâo informada';

  const agora = new Date();
  if (nascimento > agora) return 'Recém-nascido';

  const anos = differenceInYears(agora, nascimento);
  const mesesTotais = differenceInMonths(agora, nascimento);
  const mesesRestantes = mesesTotais % 12;

  if (anos >= 1) {
    const labelAno = anos === 1 ? '1 ano' : `${anos} anos`;
    if (mesesRestantes > 0) {
      const labelMes =
        mesesRestantes === 1 ? '1 mês' : `${mesesRestantes} meses`;
      return `${labelAno} e ${labelMes}`;
    }
    return labelAno;
  }

  if (mesesTotais >= 1) {
    return mesesTotais === 1 ? '1 mês' : `${mesesTotais} meses`;
  }

  const dias = differenceInDays(agora, nascimento);
  if (dias <= 1) return 'Recém-nascido';
  return `${dias} dias`;
}

function obterIconeEspecie(especie) {
  const normalizado = (especie || '').toLowerCase();
  if (normalizado.includes('gato') || normalizado.includes('felin')) {
    return 'cat';
  }
  if (normalizado.includes('cachorro') || normalizado.includes('cão') || normalizado.includes('cao')) {
    return 'dog';
  }
  return 'paw';
}

export default function PetCard({ pet, statusVacinal = 'EM_DIA', onPress }) {
  const idadeTexto = calcularIdadePet(pet?.dataNascimento);
  const subtitulo = [pet?.especie, pet?.raca].filter(Boolean).join(' . ');

  return (
    <Surface style={styles.card} elevation={1}>
      <TouchableRipple
        onPress={onPress}
        borderless
        style={styles.ripple}
        rippleColor="rgba(13, 148, 136, 0.12)"
      >
        <View style={styles.content}>
          {pet?.fotoUrl ? (
            <Image source={{ uri: pet.fotoUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <MaterialCommunityIcons
                name={obterIconeEspecie(pet?.especie)}
                size={28}
                color="#0D9488"
              />
            </View>
          )}

          <View style={styles.info}>
            <View style={styles.topRow}>
              <Text
                variant="titleMedium"
                style={styles.name}
                numberOfLines={1}
              >
                {pet?.nome || 'Pet sem nome'}
              </Text>
              <StatusBadge status={statusVacinal} />
            </View>

            {subtitulo ? (
              <Text
                variant="bodySmall"
                style={styles.subtitle}
                numberOfLines={1}
              >
                {subtitulo}
              </Text>
            ) : null}

            <View style={styles.metaRow}>
              <MaterialCommunityIcons
                name="cake-variant-outline"
                size={14}
                color="#64748B"
              />
              <Text variant="bodySmall" style={styles.age}>
                {idadeTexto}
              </Text>
            </View>
          </View>

          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color="#94A3B8"
          />
        </View>
      </TouchableRipple>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  ripple: {
    borderRadius: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#E2E8F0',
  },
  avatarPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    color: '#0F172A',
    fontWeight: '700',
    flex: 1,
  },
  subtitle: {
    color: '#475569',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  age: {
    color: '#64748B',
  },
});
