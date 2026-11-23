import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  differenceInDays,
  differenceInMonths,
  differenceInYears,
  format,
} from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Checkbox,
  Dialog,
  FAB,
  IconButton,
  Modal,
  Portal,
  SegmentedButtons,
  Surface,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingState from '../components/EstadoCarregamento';
import ErrorState from '../components/EstadoErro';
import EmptyState from '../components/EstadoVazio';
import StatusBadge from '../components/SeloStatus';
import { useAuth } from '../contexts/AuthContext';
import {
  alternarConcluido,
  excluirCuidado,
  listarCuidadosPorPet,
} from '../services/cuidadoService';
import { buscarPetPorId, excluirPet } from '../services/petService';
import {
  excluirVacina,
  listarVacinasPorPet,
} from '../services/vacinaService';
import {
  calcularStatusVacina,
  converterParaData,
} from '../utils/statusVacina';

const TIPOS_CUIDADO = {
  VERMIFUGO: { label: 'Vermífugo', icon: 'pill', color: '#0D9488' },
  MEDICAMENTO: { label: 'Medicamento', icon: 'medical-bag', color: '#0284C7' },
  BANHO: { label: 'Banho', icon: 'shower', color: '#7C3AED' },
  CONSULTA: { label: 'Consulta', icon: 'stethoscope', color: '#EA580C' },
};

function formatarData(valor) {
  const data = converterParaData(valor);
  if (!data) return '—';
  return format(data, 'dd/MM/yyyy');
}

function calcularIdadePet(dataNascimento) {
  const nascimento = converterParaData(dataNascimento);
  if (!nascimento) return 'Idade não informada';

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
  if (
    normalizado.includes('cachorro') ||
    normalizado.includes('cão') ||
    normalizado.includes('cao')
  ) {
    return 'dog';
  }
  return 'paw';
}

export default function PetDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const petId = Array.isArray(id) ? id[0] : id;
  const { user } = useAuth();

  const [pet, setPet] = useState(null);
  const [vacinas, setVacinas] = useState([]);
  const [cuidados, setCuidados] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('vacinas');
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  const [dialogExcluirPet, setDialogExcluirPet] = useState(false);
  const [excluindoPet, setExcluindoPet] = useState(false);

  const [itemParaExcluir, setItemParaExcluir] = useState(null);
  const [excluindoItem, setExcluindoItem] = useState(false);

  const [comprovanteModalUri, setComprovanteModalUri] = useState(null);

  const carregarDados = useCallback(
    async (silencioso = false) => {
      if (!petId || !user?.uid) {
        setCarregando(false);
        return;
      }

      if (!silencioso) {
        setCarregando(true);
      }
      setErro('');

      try {
        const [petData, listaVacinas, listaCuidados] = await Promise.all([
          buscarPetPorId(petId, user.uid),
          listarVacinasPorPet(petId, user.uid),
          listarCuidadosPorPet(petId, user.uid),
        ]);

        if (!petData) {
          setErro('Pet não encontrado.');
          setPet(null);
          return;
        }

        setPet(petData);
        setVacinas(listaVacinas);
        setCuidados(listaCuidados);
      } catch (error) {
        setErro(
          error?.message ||
          'Não foi possí­vel carregar os detalhes do pet. Verifique sua conexão.'
        );
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [petId, user?.uid]
  );

  useFocusEffect(
    useCallback(() => {
      carregarDados(Boolean(pet));
    }, [carregarDados, pet])
  );

  const handleRefresh = () => {
    setAtualizando(true);
    carregarDados(true);
  };

  const handleExcluirPet = async () => {
    if (!petId || !user?.uid) return;

    setExcluindoPet(true);
    try {
      await excluirPet(petId, user.uid);
      setDialogExcluirPet(false);
      router.replace('/(tabs)');
    } catch (error) {
      setErro(error?.message || 'Não foi possí­vel excluir o pet.');
      setDialogExcluirPet(false);
    } finally {
      setExcluindoPet(false);
    }
  };

  const handleConfirmarExclusaoItem = async () => {
    if (!itemParaExcluir || !user?.uid) return;

    setExcluindoItem(true);
    try {
      if (itemParaExcluir.tipo === 'vacina') {
        await excluirVacina(itemParaExcluir.id, user.uid);
        setVacinas((prev) =>
          prev.filter((item) => item.id !== itemParaExcluir.id)
        );
      } else {
        await excluirCuidado(itemParaExcluir.id, user.uid);
        setCuidados((prev) =>
          prev.filter((item) => item.id !== itemParaExcluir.id)
        );
      }
      setItemParaExcluir(null);
    } catch (error) {
      setErro(error?.message || 'Não foi possí­vel excluir o registro.');
      setItemParaExcluir(null);
    } finally {
      setExcluindoItem(false);
    }
  };

  const handleAlternarCuidado = async (cuidado) => {
    const novoEstado = !cuidado.concluido;

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignora em plataformas sem suporte tátil
    }

    setCuidados((prev) =>
      prev.map((item) =>
        item.id === cuidado.id ? { ...item, concluido: novoEstado } : item
      )
    );

    try {
      await alternarConcluido(cuidado.id, novoEstado, user?.uid);
    } catch {
      setCuidados((prev) =>
        prev.map((item) =>
          item.id === cuidado.id
            ? { ...item, concluido: cuidado.concluido }
            : item
        )
      );
    }
  };

  const handleAbrirNovoRegistro = () => {
    if (abaAtiva === 'vacinas') {
      router.push({
        pathname: '/pet/vaccine-form',
        params: { petId },
      });
    } else {
      router.push({
        pathname: '/pet/care-form',
        params: { petId },
      });
    }
  };

  const renderVacinaCard = ({ item }) => {
    const statusAtual = calcularStatusVacina(item.dataReforco);

    return (
      <Surface style={styles.itemCard} elevation={1}>
        <View style={styles.itemHeader}>
          <View style={styles.itemTitleRow}>
            <MaterialCommunityIcons name="needle" size={20} color="#0D9488" />
            <Text variant="titleMedium" style={styles.itemTitle}>
              {item.nome}
            </Text>
          </View>
          <StatusBadge status={statusAtual} />
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <MaterialCommunityIcons
              name="calendar-check-outline"
              size={15}
              color="#64748B"
            />
            <Text variant="bodySmall" style={styles.metaText}>
              Aplicação: {formatarData(item.dataAplicacao)}
            </Text>
          </View>

          <View style={styles.metaItem}>
            <MaterialCommunityIcons
              name="calendar-clock-outline"
              size={15}
              color="#64748B"
            />
            <Text variant="bodySmall" style={styles.metaText}>
              Reforço:{' '}
              {item.dataReforco ? formatarData(item.dataReforco) : 'Dose Única'}
            </Text>
          </View>
        </View>

        {item.localVeterinario ? (
          <View style={styles.metaItem}>
            <MaterialCommunityIcons
              name="hospital-building"
              size={15}
              color="#64748B"
            />
            <Text variant="bodySmall" style={styles.metaText}>
              {item.localVeterinario}
            </Text>
          </View>
        ) : null}

        {item.observacoes ? (
          <Text variant="bodySmall" style={styles.notesText}>
            {item.observacoes}
          </Text>
        ) : null}

        <View style={styles.cardFooter}>
          {item.comprovanteUrl ? (
            <Button
              mode="outlined"
              compact
              icon="file-image-outline"
              textColor="#0D9488"
              style={styles.proofButton}
              onPress={() => setComprovanteModalUri(item.comprovanteUrl)}
            >
              Ver comprovante
            </Button>
          ) : (
            <View />
          )}

          <View style={styles.actionIcons}>
            <IconButton
              icon="pencil-outline"
              size={20}
              iconColor="#475569"
              onPress={() =>
                router.push({
                  pathname: '/pet/vaccine-form',
                  params: { petId, vaccineId: item.id },
                })
              }
            />
            <IconButton
              icon="trash-can-outline"
              size={20}
              iconColor="#EF4444"
              onPress={() =>
                setItemParaExcluir({
                  id: item.id,
                  tipo: 'vacina',
                  nome: item.nome,
                })
              }
            />
          </View>
        </View>
      </Surface>
    );
  };

  const renderCuidadoCard = ({ item }) => {
    const tipoInfo = TIPOS_CUIDADO[item.tipo] || TIPOS_CUIDADO.CONSULTA;

    return (
      <Surface style={styles.itemCard} elevation={1}>
        <View style={styles.careRow}>
          <Checkbox
            status={item.concluido ? 'checked' : 'unchecked'}
            onPress={() => handleAlternarCuidado(item)}
            color="#0D9488"
          />

          <View style={styles.careInfo}>
            <View style={styles.careTopRow}>
              <View style={styles.careTypePill}>
                <MaterialCommunityIcons
                  name={tipoInfo.icon}
                  size={14}
                  color={tipoInfo.color}
                />
                <Text
                  variant="labelSmall"
                  style={[styles.careTypeText, { color: tipoInfo.color }]}
                >
                  {tipoInfo.label}
                </Text>
              </View>

              <Text variant="bodySmall" style={styles.careDate}>
                {formatarData(item.dataPrevista)}
              </Text>
            </View>

            <Text
              variant="titleMedium"
              style={[
                styles.careTitle,
                item.concluido && styles.careTitleCompleted,
              ]}
            >
              {item.titulo}
            </Text>

            {item.observacoes ? (
              <Text variant="bodySmall" style={styles.notesText}>
                {item.observacoes}
              </Text>
            ) : null}
          </View>

          <View style={styles.actionIcons}>
            <IconButton
              icon="pencil-outline"
              size={20}
              iconColor="#475569"
              onPress={() =>
                router.push({
                  pathname: '/pet/care-form',
                  params: { petId, careId: item.id },
                })
              }
            />
            <IconButton
              icon="trash-can-outline"
              size={20}
              iconColor="#EF4444"
              onPress={() =>
                setItemParaExcluir({
                  id: item.id,
                  tipo: 'cuidado',
                  nome: item.titulo,
                })
              }
            />
          </View>
        </View>
      </Surface>
    );
  };

  if (carregando && !atualizando) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingState message="Carregando detalhes do pet..." />
      </SafeAreaView>
    );
  }

  if (erro && !pet) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorTopBar}>
          <IconButton
            icon="arrow-left"
            iconColor="#0F172A"
            onPress={() => router.back()}
          />
        </View>
        <ErrorState message={erro} onRetry={() => carregarDados(false)} />
      </SafeAreaView>
    );
  }

  const subtituloPet = [pet?.especie, pet?.raca].filter(Boolean).join(' • ');
  const dadosLista = abaAtiva === 'vacinas' ? vacinas : cuidados;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerActions}>
          <IconButton
            icon="arrow-left"
            iconColor="#FFFFFF"
            size={24}
            onPress={() => router.back()}
          />

          <View style={styles.headerRightActions}>
            <IconButton
              icon="pencil-outline"
              iconColor="#FFFFFF"
              size={22}
              onPress={() =>
                router.push({
                  pathname: '/pet/form',
                  params: { petId },
                })
              }
            />
            <IconButton
              icon="trash-can-outline"
              iconColor="#FFFFFF"
              size={22}
              onPress={() => setDialogExcluirPet(true)}
            />
          </View>
        </View>

        <View style={styles.petProfile}>
          {pet?.fotoUrl ? (
            <Image source={{ uri: pet.fotoUrl }} style={styles.petAvatar} />
          ) : (
            <View style={styles.petAvatarPlaceholder}>
              <MaterialCommunityIcons
                name={obterIconeEspecie(pet?.especie)}
                size={42}
                color="#0D9488"
              />
            </View>
          )}

          <Text variant="headlineSmall" style={styles.petName}>
            {pet?.nome}
          </Text>

          {subtituloPet ? (
            <Text variant="bodyMedium" style={styles.petSubtitle}>
              {subtituloPet}
            </Text>
          ) : null}

          <View style={styles.petPills}>
            <View style={styles.petPill}>
              <MaterialCommunityIcons
                name="cake-variant-outline"
                size={14}
                color="#FFFFFF"
              />
              <Text variant="labelSmall" style={styles.petPillText}>
                {calcularIdadePet(pet?.dataNascimento)}
              </Text>
            </View>

            {pet?.peso > 0 ? (
              <View style={styles.petPill}>
                <MaterialCommunityIcons
                  name="weight-kilogram"
                  size={14}
                  color="#FFFFFF"
                />
                <Text variant="labelSmall" style={styles.petPillText}>
                  {String(pet.peso).replace('.', ',')} kg
                </Text>
              </View>
            ) : null}

            {pet?.sexo ? (
              <View style={styles.petPill}>
                <MaterialCommunityIcons
                  name="gender-male-female"
                  size={14}
                  color="#FFFFFF"
                />
                <Text variant="labelSmall" style={styles.petPillText}>
                  {pet.sexo}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.tabsContainer}>
        <SegmentedButtons
          value={abaAtiva}
          onValueChange={setAbaAtiva}
          buttons={[
            {
              value: 'vacinas',
              label: `Vacinas (${vacinas.length})`,
              icon: 'needle',
            },
            {
              value: 'cuidados',
              label: `Cuidados (${cuidados.length})`,
              icon: 'heart-pulse',
            },
          ]}
        />
      </View>

      {erro ? (
        <ErrorState message={erro} onRetry={() => carregarDados(false)} />
      ) : (
        <FlatList
          data={dadosLista}
          keyExtractor={(item) => item.id}
          renderItem={
            abaAtiva === 'vacinas' ? renderVacinaCard : renderCuidadoCard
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
          ListEmptyComponent={
            abaAtiva === 'vacinas' ? (
              <EmptyState
                icon="needle"
                title="Nenhuma vacina registrada"
                description="Registre as vacinas aplicadas para acompanhar datas de reforço e anexar comprovantes."
                actionLabel="Registrar vacina"
                onAction={handleAbrirNovoRegistro}
              />
            ) : (
              <EmptyState
                icon="heart-pulse"
                title="Nenhum cuidado registrado"
                description="Adicione vermí­fugos, medicamentos, banhos e consultas para manter a rotina em dia."
                actionLabel="Registrar cuidado"
                onAction={handleAbrirNovoRegistro}
              />
            )
          }
        />
      )}

      <FAB
        icon="plus"
        label="Novo registro"
        color="#FFFFFF"
        style={styles.fab}
        onPress={handleAbrirNovoRegistro}
      />

      <Portal>
        <Dialog
          visible={dialogExcluirPet}
          onDismiss={() => !excluindoPet && setDialogExcluirPet(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Excluir pet?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              Tem certeza que deseja excluir <Text style={styles.bold}>{pet?.nome}</Text>?
              Todas as vacinas, cuidados e imagens vinculados a este pet também
              serão removidos permanentemente.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setDialogExcluirPet(false)}
              disabled={excluindoPet}
              textColor="#64748B"
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              buttonColor="#EF4444"
              onPress={handleExcluirPet}
              loading={excluindoPet}
              disabled={excluindoPet}
            >
              Excluir
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={Boolean(itemParaExcluir)}
          onDismiss={() => !excluindoItem && setItemParaExcluir(null)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Excluir {itemParaExcluir?.tipo === 'vacina' ? 'vacina' : 'cuidado'}?
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              Deseja remover permanentemente{' '}
              <Text style={styles.bold}>{itemParaExcluir?.nome}</Text>?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setItemParaExcluir(null)}
              disabled={excluindoItem}
              textColor="#64748B"
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              buttonColor="#EF4444"
              onPress={handleConfirmarExclusaoItem}
              loading={excluindoItem}
              disabled={excluindoItem}
            >
              Excluir
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Modal
          visible={Boolean(comprovanteModalUri)}
          onDismiss={() => setComprovanteModalUri(null)}
          contentContainerStyle={styles.proofModal}
        >
          <View style={styles.proofModalHeader}>
            <Text variant="titleMedium" style={styles.proofModalTitle}>
              Comprovante da Vacina
            </Text>
            <IconButton
              icon="close"
              size={22}
              onPress={() => setComprovanteModalUri(null)}
            />
          </View>
          {comprovanteModalUri ? (
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setComprovanteModalUri(null)}
            >
              <Image
                source={{ uri: comprovanteModalUri }}
                style={styles.proofModalImage}
                resizeMode="contain"
              />
            </TouchableOpacity>
          ) : null}
        </Modal>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  errorTopBar: {
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  header: {
    backgroundColor: '#0D9488',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingBottom: 22,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  petProfile: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  petAvatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#CCFBF1',
    marginBottom: 10,
  },
  petAvatarPlaceholder: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  petName: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  petSubtitle: {
    color: '#CCFBF1',
    marginTop: 2,
  },
  petPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  petPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  petPillText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  tabsContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 96,
    flexGrow: 1,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  itemTitle: {
    color: '#0F172A',
    fontWeight: '700',
    flex: 1,
  },
  metaGrid: {
    gap: 6,
    marginBottom: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  metaText: {
    color: '#475569',
  },
  notesText: {
    color: '#64748B',
    marginTop: 4,
    fontStyle: 'italic',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  proofButton: {
    borderColor: '#0D9488',
    borderRadius: 10,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  careRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  careInfo: {
    flex: 1,
    paddingHorizontal: 6,
  },
  careTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  careTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  careTypeText: {
    fontWeight: '700',
  },
  careDate: {
    color: '#64748B',
  },
  careTitle: {
    color: '#0F172A',
    fontWeight: '600',
  },
  careTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    backgroundColor: '#0D9488',
    borderRadius: 16,
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  dialogTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  dialogText: {
    color: '#475569',
    lineHeight: 21,
  },
  bold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  proofModal: {
    backgroundColor: '#FFFFFF',
    margin: 20,
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
  },
  proofModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  proofModalTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  proofModalImage: {
    width: '100%',
    height: 380,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
});
