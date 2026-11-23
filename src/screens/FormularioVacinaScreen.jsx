import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format, isAfter, startOfDay } from 'date-fns';
import * as ImagePicker from 'expo-image-picker';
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
  Dialog,
  Icon,
  IconButton,
  Portal,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingState from '../components/EstadoCarregamento';
import { useAuth } from '../contexts/AuthContext';
import { salvarImagemLocal } from '../services/armazenamentoService';
import { buscarPetPorId } from '../services/petService';
import {
  atualizarVacina,
  buscarVacinaPorId,
  criarVacina,
} from '../services/vacinaService';
import { converterParaData } from '../utils/statusVacina';

const SUGESTOES_VACINAS = [
  'V10 Múltipla',
  'Antirrábica',
  'Giardíase',
  'Gripe Canina',
];

export default function VaccineFormScreen() {
  const router = useRouter();
  const { petId: petIdParam, vaccineId: vaccineIdParam } =
    useLocalSearchParams();
  const petId = Array.isArray(petIdParam) ? petIdParam[0] : petIdParam;
  const vaccineId = Array.isArray(vaccineIdParam)
    ? vaccineIdParam[0]
    : vaccineIdParam;
  const modoEdicao = Boolean(vaccineId);
  const { user } = useAuth();

  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [pet, setPet] = useState(null);

  const [nome, setNome] = useState('');
  const [dataAplicacao, setDataAplicacao] = useState(new Date());
  const [mostrarPickerAplicacao, setMostrarPickerAplicacao] = useState(false);
  const [dataReforco, setDataReforco] = useState(null);
  const [mostrarPickerReforco, setMostrarPickerReforco] = useState(false);
  const [localVeterinario, setLocalVeterinario] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [comprovanteUri, setComprovanteUri] = useState(null);
  const [comprovanteFoiAlterado, setComprovanteFoiAlterado] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [avisoPermissao, setAvisoPermissao] = useState('');

  useEffect(() => {
    if (!user?.uid) return;

    let ativo = true;
    (async () => {
      try {
        const promessas = [];
        if (petId) {
          promessas.push(buscarPetPorId(petId, user.uid));
        } else {
          promessas.push(Promise.resolve(null));
        }

        if (modoEdicao && vaccineId) {
          promessas.push(buscarVacinaPorId(vaccineId, user.uid));
        } else {
          promessas.push(Promise.resolve(null));
        }

        const [petEncontrado, vacinaEncontrada] = await Promise.all(promessas);
        if (!ativo) return;

        if (petEncontrado) {
          setPet(petEncontrado);
        }

        if (vacinaEncontrada) {
          setNome(vacinaEncontrada.nome || '');
          setDataAplicacao(
            converterParaData(vacinaEncontrada.dataAplicacao) ?? new Date()
          );
          setDataReforco(converterParaData(vacinaEncontrada.dataReforco));
          setLocalVeterinario(vacinaEncontrada.localVeterinario || '');
          setObservacoes(vacinaEncontrada.observacoes || '');
          setComprovanteUri(vacinaEncontrada.comprovanteUrl || null);
          setComprovanteFoiAlterado(false);

          if (!petEncontrado && vacinaEncontrada.petId) {
            const petDaVacina = await buscarPetPorId(
              vacinaEncontrada.petId,
              user.uid
            );
            if (ativo && petDaVacina) {
              setPet(petDaVacina);
            }
          }
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error?.message || 'Nâo foi possí­vel carregar os dados da vacina.'
          );
        }
      } finally {
        if (ativo) setCarregandoInicial(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [petId, vaccineId, modoEdicao, user?.uid]);

  const selecionarComprovanteCamera = async () => {
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        setAvisoPermissao(
          'A permissao da camera foi negada. Para fotografar a carteirinha ou comprovante, habilite o acesso a camera nas configuracoes do aparelho.'
        );
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });

      if (!resultado.canceled && resultado.assets?.[0]?.uri) {
        setComprovanteUri(resultado.assets[0].uri);
        setComprovanteFoiAlterado(true);
      }
    } catch {
      setAvisoPermissao(
        'Não foi possí­vel abrir a camera neste dispositivo. Tente anexar uma imagem da galeria.'
      );
    }
  };

  const selecionarComprovanteGaleria = async () => {
    try {
      const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissao.granted) {
        setAvisoPermissao(
          'A permissão para acessar a galeria foi negada. Habilite o acesso nas configuracoes do aparelho para anexar o comprovante.'
        );
        return;
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });

      if (!resultado.canceled && resultado.assets?.[0]?.uri) {
        setComprovanteUri(resultado.assets[0].uri);
        setComprovanteFoiAlterado(true);
      }
    } catch {
      setAvisoPermissao(
        'Não foi possível abrir a galeria de imagens. Tente novamente.'
      );
    }
  };

  const handleAplicacaoChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setMostrarPickerAplicacao(false);
    }
    if (event?.type === 'dismissed') {
      setMostrarPickerAplicacao(false);
      return;
    }
    if (selectedDate) {
      setDataAplicacao(selectedDate);
      if (erro) setErro('');
    }
  };

  const handleReforcoChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setMostrarPickerReforco(false);
    }
    if (event?.type === 'dismissed') {
      setMostrarPickerReforco(false);
      return;
    }
    if (selectedDate) {
      setDataReforco(selectedDate);
      if (erro) setErro('');
    }
  };

  const handleSalvar = async () => {
    setErro('');

    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome da vacina.');
      return;
    }

    if (
      dataReforco &&
      !isAfter(startOfDay(dataReforco), startOfDay(dataAplicacao))
    ) {
      setErro(
        'A data de reforço deve ser posterior a data de aplicação da vacina.'
      );
      return;
    }

    const petIdFinal = petId || pet?.id;
    if (!modoEdicao && !petIdFinal) {
      setErro('Pet não identificado para esta vacina.');
      return;
    }

    setSalvando(true);
    try {
      let comprovanteFinal = comprovanteUri;
      if (comprovanteFoiAlterado && comprovanteUri) {
        comprovanteFinal = await salvarImagemLocal(
          comprovanteUri,
          'comprovantes'
        );
      }

      const payload = {
        nome: nomeLimpo,
        dataAplicacao,
        dataReforco: dataReforco ?? null,
        localVeterinario: localVeterinario.trim() || null,
        observacoes: observacoes.trim() || null,
        comprovanteUrl: comprovanteFinal ?? null,
      };

      if (modoEdicao && vaccineId) {
        await atualizarVacina(vaccineId, payload, user?.uid);
      } else {
        await criarVacina(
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
        error?.message || 'Não foi possí­vel salvar a vacina. Tente novamente.'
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
          {modoEdicao ? 'Editar Vacina' : 'Nova Vacina'}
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
                  Vacina para
                </Text>
                <Text variant="titleMedium" style={styles.petBannerName}>
                  {pet.nome}
                </Text>
              </View>
            </Surface>
          ) : null}

          <Surface style={styles.formCard} elevation={1}>
            <TextInput
              label="Nome da vacina *"
              value={nome}
              onChangeText={(texto) => {
                setNome(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              placeholder="Ex.: V10 Múltipla, Antirrábica..."
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelMedium" style={styles.suggestionsLabel}>
              Sugestões rápidas
            </Text>
            <View style={styles.chipsRow}>
              {SUGESTOES_VACINAS.map((sugestao) => {
                const selecionado = nome.trim() === sugestao;
                return (
                  <Chip
                    key={sugestao}
                    selected={selecionado}
                    onPress={() => {
                      setNome(sugestao);
                      if (erro) setErro('');
                    }}
                    style={[styles.chip, selecionado && styles.chipSelected]}
                    textStyle={selecionado ? styles.chipTextSelected : undefined}
                    selectedColor="#0D9488"
                  >
                    {sugestao}
                  </Chip>
                );
              })}
            </View>

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Data de aplicação *
            </Text>
            <TouchableOpacity
              onPress={() => setMostrarPickerAplicacao(true)}
              style={styles.dateButton}
              disabled={salvando}
            >
              <MaterialCommunityIcons
                name="calendar-check-outline"
                size={20}
                color="#0D9488"
              />
              <Text variant="bodyLarge" style={styles.dateButtonText}>
                {format(dataAplicacao, 'dd/MM/yyyy')}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>

            {mostrarPickerAplicacao ? (
              <View style={styles.datePickerWrapper}>
                <DateTimePicker
                  value={dataAplicacao}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleAplicacaoChange}
                />
                {Platform.OS === 'ios' ? (
                  <Button
                    mode="text"
                    onPress={() => setMostrarPickerAplicacao(false)}
                    textColor="#0D9488"
                  >
                    Confirmar data
                  </Button>
                ) : null}
              </View>
            ) : null}

            <View style={styles.reforcoHeader}>
              <Text variant="labelLarge" style={styles.fieldLabel}>
                Data de reforço (opcional)
              </Text>
              {dataReforco ? (
                <TouchableOpacity
                  onPress={() => setDataReforco(null)}
                  disabled={salvando}
                >
                  <Text variant="labelMedium" style={styles.clearDateText}>
                    Limpar
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={() => setMostrarPickerReforco(true)}
              style={styles.dateButton}
              disabled={salvando}
            >
              <MaterialCommunityIcons
                name="calendar-clock-outline"
                size={20}
                color="#0D9488"
              />
              <Text
                variant="bodyLarge"
                style={[
                  styles.dateButtonText,
                  !dataReforco && styles.datePlaceholder,
                ]}
              >
                {dataReforco
                  ? format(dataReforco, 'dd/MM/yyyy')
                  : 'Selecionar data do reforço'}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>

            {mostrarPickerReforco ? (
              <View style={styles.datePickerWrapper}>
                <DateTimePicker
                  value={dataReforco ?? new Date(dataAplicacao.getTime() + 86400000)}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleReforcoChange}
                />
                {Platform.OS === 'ios' ? (
                  <Button
                    mode="text"
                    onPress={() => setMostrarPickerReforco(false)}
                    textColor="#0D9488"
                  >
                    Confirmar data
                  </Button>
                ) : null}
              </View>
            ) : null}

            <TextInput
              label="Local / Veterinário"
              value={localVeterinario}
              onChangeText={setLocalVeterinario}
              mode="outlined"
              placeholder="Ex.: Clí­nica Vet Amigo - Dra. Ana"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <TextInput
              label="Observações"
              value={observacoes}
              onChangeText={setObservacoes}
              mode="outlined"
              multiline
              numberOfLines={3}
              placeholder="Lote, reações ou orientações do veterinário..."
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Comprovante ou Carteirinha
            </Text>

            <View style={styles.dashedBox}>
              {comprovanteUri ? (
                <View style={styles.previewWrapper}>
                  <Image
                    source={{ uri: comprovanteUri }}
                    style={styles.proofPreview}
                    resizeMode="cover"
                  />
                  <Button
                    mode="text"
                    compact
                    icon="trash-can-outline"
                    textColor="#EF4444"
                    onPress={() => {
                      setComprovanteUri(null);
                      setComprovanteFoiAlterado(true);
                    }}
                    disabled={salvando}
                  >
                    Remover comprovante
                  </Button>
                </View>
              ) : (
                <View style={styles.dashedPlaceholder}>
                  <MaterialCommunityIcons
                    name="file-image-plus-outline"
                    size={36}
                    color="#0D9488"
                  />
                  <Text variant="bodySmall" style={styles.dashedText}>
                    Anexe uma foto do selo ou da carteirinha de vacinação
                  </Text>
                </View>
              )}

              <View style={styles.photoButtons}>
                <Button
                  mode="outlined"
                  icon="camera-outline"
                  onPress={selecionarComprovanteCamera}
                  textColor="#0D9488"
                  style={styles.photoButton}
                  disabled={salvando}
                >
                  Câmera
                </Button>
                <Button
                  mode="outlined"
                  icon="image-outline"
                  onPress={selecionarComprovanteGaleria}
                  textColor="#0D9488"
                  style={styles.photoButton}
                  disabled={salvando}
                >
                  Galeria
                </Button>
              </View>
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
              {modoEdicao ? 'Salvar alterações' : 'Registrar vacina'}
            </Button>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={Boolean(avisoPermissao)}
          onDismiss={() => setAvisoPermissao('')}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Permissão necessária
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              {avisoPermissao}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              mode="contained"
              onPress={() => setAvisoPermissao('')}
              style={styles.dialogButton}
            >
              Entendi
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  input: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  suggestionsLabel: {
    color: '#64748B',
    marginBottom: 8,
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
  fieldLabel: {
    color: '#334155',
    marginBottom: 8,
    fontWeight: '600',
  },
  reforcoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearDateText: {
    color: '#EF4444',
    fontWeight: '600',
    marginBottom: 8,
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
  datePlaceholder: {
    color: '#94A3B8',
  },
  datePickerWrapper: {
    marginBottom: 14,
  },
  dashedBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#0D9488',
    borderRadius: 16,
    backgroundColor: '#F0FDFA',
    padding: 16,
    alignItems: 'center',
    marginBottom: 18,
  },
  dashedPlaceholder: {
    alignItems: 'center',
    marginBottom: 14,
  },
  dashedText: {
    color: '#115E59',
    textAlign: 'center',
    marginTop: 8,
  },
  previewWrapper: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  proofPreview: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    marginBottom: 6,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  photoButton: {
    borderColor: '#0D9488',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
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
  dialogButton: {
    borderRadius: 10,
  },
});
