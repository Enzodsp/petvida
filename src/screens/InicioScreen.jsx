import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { FAB, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import PetCard from '../components/CartaoPet';
import LoadingState from '../components/EstadoCarregamento';
import ErrorState from '../components/EstadoErro';
import EmptyState from '../components/EstadoVazio';
import { useAuth } from '../contexts/AuthContext';
import { listarPets } from '../services/petService';
import { listarVacinasDoUsuario } from '../services/vacinaService';
import { calcularStatusVacina } from '../utils/statusVacina';

function obterPrimeiroNome(nomeCompleto) {
  if (!nomeCompleto || !nomeCompleto.trim()) return 'Tutor';
  return nomeCompleto.trim().split(/\s+/)[0];
}

function obterIniciais(nomeCompleto) {
  if (!nomeCompleto || !nomeCompleto.trim()) return 'PV';
  const partes = nomeCompleto.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, usuarioDados } = useAuth();

  const [pets, setPets] = useState([]);
  const [vacinas, setVacinas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  const nomeTutor = usuarioDados?.nome || user?.displayName || 'Tutor';
  const fotoTutor = usuarioDados?.fotoUrl || user?.photoURL || null;

  const carregarDados = useCallback(
    async (silencioso = false) => {
      if (!user?.uid) {
        setCarregando(false);
        return;
      }

      if (!silencioso) {
        setCarregando(true);
      }
      setErro('');

      try {
        const [listaPets, listaVacinas] = await Promise.all([
          listarPets(user.uid),
          listarVacinasDoUsuario(user.uid),
        ]);
        setPets(listaPets);
        setVacinas(listaVacinas);
      } catch (error) {
        setErro(
          error?.message ||
          'Não foi possível carregar seus pets e vacinas. Verifique sua conexão.'
        );
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [user?.uid]
  );

  useFocusEffect(
    useCallback(() => {
      carregarDados(pets.length > 0);
    }, [carregarDados, pets.length])
  );

  const handleRefresh = () => {
    setAtualizando(true);
    carregarDados(true);
  };

  const { resumoVacinas, statusPorPet } = useMemo(() => {
    const resumo = {
      atrasadas: 0,
      proximas: 0,
      emDia: 0,
    };
    const mapaStatus = {};

    vacinas.forEach((vacina) => {
      const statusAtual = calcularStatusVacina(vacina.dataReforco);

      if (statusAtual === 'ATRASADA') {
        resumo.atrasadas += 1;
      } else if (statusAtual === 'PROXIMA') {
        resumo.proximas += 1;
      } else {
        resumo.emDia += 1;
      }

      const atualPet = mapaStatus[vacina.petId];
      if (statusAtual === 'ATRASADA') {
        mapaStatus[vacina.petId] = 'ATRASADA';
      } else if (statusAtual === 'PROXIMA' && atualPet !== 'ATRASADA') {
        mapaStatus[vacina.petId] = 'PROXIMA';
      } else if (!atualPet) {
        mapaStatus[vacina.petId] = 'EM_DIA';
      }
    });

    return { resumoVacinas: resumo, statusPorPet: mapaStatus };
  }, [vacinas]);

  const renderHeader = () => (
    <View>
      <View style={styles.greetingRow}>
        <View style={styles.greetingTextContainer}>
          <Text variant="headlineSmall" style={styles.greetingTitle}>
            Olá, {obterPrimeiroNome(nomeTutor)}
          </Text>
          <Text variant="bodyMedium" style={styles.greetingSubtitle}>
            Acompanhe a saúde dos seus pets
          </Text>
        </View>

        {fotoTutor ? (
          <Image source={{ uri: fotoTutor }} style={styles.tutorAvatarImage} />
        ) : (
          <View style={styles.tutorAvatarPlaceholder}>
            <Text variant="titleMedium" style={styles.tutorAvatarInitials}>
              {obterIniciais(nomeTutor)}
            </Text>
          </View>
        )}
      </View>

      <Surface style={styles.summaryCard} elevation={1}>
        <View style={styles.summaryHeader}>
          <MaterialCommunityIcons name="needle" size={20} color="#0D9488" />
          <Text variant="titleMedium" style={styles.summaryTitle}>
            Resumo de Vacinas
          </Text>
        </View>

        <View style={styles.countersRow}>
          <View style={[styles.counterBox, styles.counterRed]}>
            <Text
              variant="headlineSmall"
              style={[styles.counterNumber, { color: '#EF4444' }]}
            >
              {resumoVacinas.atrasadas}
            </Text>
            <Text
              variant="labelSmall"
              style={[styles.counterLabel, { color: '#B91C1C' }]}
            >
              Atrasadas
            </Text>
          </View>

          <View style={[styles.counterBox, styles.counterAmber]}>
            <Text
              variant="headlineSmall"
              style={[styles.counterNumber, { color: '#F59E0B' }]}
            >
              {resumoVacinas.proximas}
            </Text>
            <Text
              variant="labelSmall"
              style={[styles.counterLabel, { color: '#B45309' }]}
            >
              Próximas
            </Text>
          </View>

          <View style={[styles.counterBox, styles.counterGreen]}>
            <Text
              variant="headlineSmall"
              style={[styles.counterNumber, { color: '#10B981' }]}
            >
              {resumoVacinas.emDia}
            </Text>
            <Text
              variant="labelSmall"
              style={[styles.counterLabel, { color: '#047857' }]}
            >
              Em dia
            </Text>
          </View>
        </View>
      </Surface>

      <View style={styles.sectionHeader}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Meus Pets
        </Text>
        <Text variant="labelMedium" style={styles.sectionCount}>
          {pets.length === 1 ? '1 pet' : `${pets.length} pets`}
        </Text>
      </View>
    </View>
  );

  if (carregando && !atualizando) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <LoadingState message="Carregando seus pets..." />
      </SafeAreaView>
    );
  }

  if (erro && pets.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ErrorState
          message={erro}
          onRetry={() => carregarDados(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={pets}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        renderItem={({ item }) => (
          <PetCard
            pet={item}
            statusVacinal={statusPorPet[item.id] || 'EM_DIA'}
            onPress={() => router.push(`/pet/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="paw"
            title="Nenhum pet cadastrado ainda"
            description="Cadastre seu primeiro pet para gerenciar vacinas, vermí­fugos e consultas em um só lugar."
            actionLabel="Cadastrar pet"
            onAction={() => router.push('/pet/form')}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={handleRefresh}
            colors={['#0D9488']}
            tintColor="#0D9488"
          />
        }
      />

      <FAB
        icon="plus"
        color="#FFFFFF"
        style={styles.fab}
        onPress={() => router.push('/pet/form')}
        accessibilityLabel="Cadastrar novo pet"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 96,
    flexGrow: 1,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  greetingTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  greetingTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  greetingSubtitle: {
    color: '#64748B',
    marginTop: 2,
  },
  tutorAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E2E8F0',
  },
  tutorAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tutorAvatarInitials: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  summaryTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  countersRow: {
    flexDirection: 'row',
    gap: 10,
  },
  counterBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  counterRed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  counterAmber: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  counterGreen: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  counterNumber: {
    fontWeight: '800',
  },
  counterLabel: {
    marginTop: 4,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  sectionCount: {
    color: '#64748B',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    backgroundColor: '#0D9488',
    borderRadius: 16,
  },
});
