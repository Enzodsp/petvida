import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Chip,
  Icon,
  IconButton,
  Surface,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingState from '../components/EstadoCarregamento';
import { useAuth } from '../contexts/AuthContext';
import {
  atualizarCuidado,
  buscarCuidadoPorId,
  criarCuidado,
} from '../services/cuidadoService';
import { buscarPetPorId } from '../services/petService';
import { converterParaData } from '../utils/statusVacina';

const TIPOS_OPCOES = [
  { value: 'VERMIFUGO', label: 'Vermífugo', icon: 'pill' },
  { value: 'MEDICAMENTO', label: 'Medicamento', icon: 'medical-bag' },
  { value: 'BANHO', label: 'Banho', icon: 'shower' },
  { value: 'CONSULTA', label: 'Consulta', icon: 'stethoscope' },
];

export default function CareFormScreen() {
  const router = useRouter();
  const { petId: petIdParam, careId: careIdParam } = useLocalSearchParams();
  const petId = Array.isArray(petIdParam) ? petIdParam[0] : petIdParam;
  const careId = Array.isArray(careIdParam) ? careIdParam[0] : careIdParam;
  const modoEdicao = Boolean(careId);
  const { user } = useAuth();

  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [pet, setPet] = useState(null);

  const [tipo, setTipo] = useState('VERMIFUGO');
  const [titulo, setTitulo] = useState('');
  const [dataPrevista, setDataPrevista] = useState(new Date());
  const [mostrarDatePicker, setMostrarDatePicker] = useState(false);
  const [observacoes, setObservacoes] = useState('');
  const [concluido, setConcluido] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!user?.uid) return;

    let ativo = true;
    (async () => {
      try {
        const [petEncontrado, cuidadoEncontrado] = await Promise.all([
          petId ? buscarPetPorId(petId, user.uid) : Promise.resolve(null),
          modoEdicao && careId
            ? buscarCuidadoPorId(careId, user.uid)
            : Promise.resolve(null),
        ]);

        if (!ativo) return;

        if (petEncontrado) {
          setPet(petEncontrado);
        }

        if (cuidadoEncontrado) {
          setTipo(cuidadoEncontrado.tipo || 'CONSULTA');
          setTitulo(cuidadoEncontrado.titulo || '');
          setDataPrevista(
            converterParaData(cuidadoEncontrado.dataPrevista) ?? new Date()
          );
          setObservacoes(cuidadoEncontrado.observacoes || '');
          setConcluido(Boolean(cuidadoEncontrado.concluido));

          if (!petEncontrado && cuidadoEncontrado.petId) {
            const petDoCuidado = await buscarPetPorId(
              cuidadoEncontrado.petId,
              user.uid
            );
            if (ativo && petDoCuidado) {
              setPet(petDoCuidado);
            }
          }
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error?.message || 'Não foi possí­vel carregar os dados do cuidado.'
          );
        }
      } finally {
        if (ativo) setCarregandoInicial(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [petId, careId, modoEdicao, user?.uid]);

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setMostrarDatePicker(false);
    }
    if (event?.type === 'dismissed') {
      setMostrarDatePicker(false);
      return;
    }
    if (selectedDate) {
      setDataPrevista(selectedDate);
    }
  };

  const handleSalvar = async () => {
    setErro('');

    const tituloLimpo = titulo.trim();
    if (!tituloLimpo) {
      setErro('Informe o tí­tulo do cuidado.');
      return;
    }

    const petIdFinal = petId || pet?.id;
    if (!modoEdicao && !petIdFinal) {
      setErro('Pet não identificado para este cuidado.');
      return;
    }

    setSalvando(true);
    try {
      const payload = {
        tipo,
        titulo: tituloLimpo,
        dataPrevista,
        observacoes: observacoes.trim() || null,
        concluido,
      };

      if (modoEdicao && careId) {
        await atualizarCuidado(careId, payload, user?.uid);
      } else {
        await criarCuidado(
          {
            ...payload,
            petId: petIdFinal,
          },
          user?.uid
        );
      }

      router.back();
    } catch (error) {
      setErro(
        error?.message || 'Não foi possí­vel salvar o cuidado. Tente novamente.'
      );
    } finally {
      setSalvando(false);
    }
  };

  if (carregandoInicial) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingState message="Carregando formulário..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor="#0F172A"
          onPress={() => router.back()}
          disabled={salvando}
        />
        <Text variant="titleLarge" style={styles.topBarTitle}>
          {modoEdicao ? 'Editar Cuidado' : 'Novo Cuidado'}
        </Text>
        <View style={styles.topBarSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {pet ? (
            <Surface style={styles.petBanner} elevation={1}>
              {pet.fotoUrl ? (
                <Image source={{ uri: pet.fotoUrl }} style={styles.petAvatar} />
              ) : (
                <View style={styles.petAvatarPlaceholder}>
                  <MaterialCommunityIcons
                    name="paw"
                    size={22}
                    color="#0D9488"
                  />
                </View>
              )}
              <View style={styles.petBannerInfo}>
                <Text variant="labelSmall" style={styles.petBannerLabel}>
                  Cuidado para
                </Text>
                <Text variant="titleMedium" style={styles.petBannerName}>
                  {pet.nome}
                </Text>
              </View>
            </Surface>
          ) : null}

          <Surface style={styles.formCard} elevation={1}>
            <Text variant="labelLarge" style={styles.fieldLabel}>
              Tipo de cuidado *
            </Text>
            <View style={styles.chipsRow}>
              {TIPOS_OPCOES.map((opcao) => {
                const selecionado = tipo === opcao.value;
                return (
                  <Chip
                    key={opcao.value}
                    icon={opcao.icon}
                    selected={selecionado}
                    onPress={() => setTipo(opcao.value)}
                    style={[styles.chip, selecionado && styles.chipSelected]}
                    textStyle={selecionado ? styles.chipTextSelected : undefined}
                    selectedColor="#0D9488"
                  >
                    {opcao.label}
                  </Chip>
                );
              })}
            </View>

            <TextInput
              label="Título *"
              value={titulo}
              onChangeText={(texto) => {
                setTitulo(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              placeholder="Ex.: Vermí­fugo semestral, Banho e tosa..."
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Data prevista *
            </Text>
            <TouchableOpacity
              onPress={() => setMostrarDatePicker(true)}
              style={styles.dateButton}
              disabled={salvando}
            >
              <MaterialCommunityIcons
                name="calendar-outline"
                size={20}
                color="#0D9488"
              />
              <Text variant="bodyLarge" style={styles.dateButtonText}>
                {format(dataPrevista, 'dd/MM/yyyy')}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>

            {mostrarDatePicker ? (
              <View style={styles.datePickerWrapper}>
                <DateTimePicker
                  value={dataPrevista}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleDateChange}
                />
                {Platform.OS === 'ios' ? (
                  <Button
                    mode="text"
                    onPress={() => setMostrarDatePicker(false)}
                    textColor="#0D9488"
                  >
                    Confirmar data
                  </Button>
                ) : null}
              </View>
            ) : null}

            <TextInput
              label="Observações"
              value={observacoes}
              onChangeText={setObservacoes}
              mode="outlined"
              multiline
              numberOfLines={3}
              placeholder="Dosagem, clí­nica, recomendações..."
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <View style={styles.switchRow}>
              <View style={styles.switchTextContainer}>
                <Text variant="titleSmall" style={styles.switchTitle}>
                  Concluído
                </Text>
                <Text variant="bodySmall" style={styles.switchSubtitle}>
                  Marque caso este cuidado já¡ tenha sido realizado
                </Text>
              </View>
              <Switch
                value={concluido}
                onValueChange={setConcluido}
                color="#0D9488"
                disabled={salvando}
              />
            </View>

            {erro ? (
              <View style={styles.errorBox}>
                <Icon source="alert-circle-outline" size={18} color="#EF4444" />
                <Text variant="bodySmall" style={styles.errorText}>
                  {erro}
                </Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              onPress={handleSalvar}
              loading={salvando}
              disabled={salvando}
              style={styles.submitButton}
              contentStyle={styles.submitButtonContent}
              labelStyle={styles.submitButtonLabel}
            >
              {modoEdicao ? 'Salvar alterações' : 'Registrar cuidado'}
            </Button>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topBarTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  topBarSpacer: {
    width: 48,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  petBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  petAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E2E8F0',
  },
  petAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  petBannerInfo: {
    flex: 1,
  },
  petBannerLabel: {
    color: '#64748B',
  },
  petBannerName: {
    color: '#0F172A',
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  fieldLabel: {
    color: '#334155',
    marginBottom: 8,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
  },
  chipSelected: {
    backgroundColor: '#CCFBF1',
  },
  chipTextSelected: {
    color: '#0F766E',
    fontWeight: '700',
  },
  input: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  dateButtonText: {
    flex: 1,
    color: '#0F172A',
  },
  datePickerWrapper: {
    marginBottom: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  switchTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  switchTitle: {
    color: '#0F172A',
    fontWeight: '600',
  },
  switchSubtitle: {
    color: '#64748B',
    marginTop: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
  },
  submitButton: {
    borderRadius: 12,
    backgroundColor: '#0D9488',
  },
  submitButtonContent: {
    height: 50,
  },
  submitButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
